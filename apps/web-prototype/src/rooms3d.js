'use strict';
// Finished rooms. Such a room is made ahead of time (tools/room/): its shapes are modelled once, a
// path tracer works out the light on every surface, and what its metal and glass reflect is a picture
// of the room itself. All of it travels in one pack, meshes/room-<id>.bin, fetched the first time the
// room is shown. Until it arrives, or if it cannot, world3d.js's own room stands in its place.
//
//   const R = ChacklateRooms(THREE, renderer);
//   R.has('salon')                 a finished version exists and this browser can show it
//   const kit = await R.load('salon')   fetches and unpacks it, for this caller alone; null if it cannot be had
//   R.make(kit, W.ROOMS.salon)     the same kind of object world3d.js's room() gives; null for a kit already made
//   R.ahead('salon')               fetches the pack and no more, so that load() is quick later
//   await R.card('salon')          a picture of the room (meshes/room-<id>.webp) for menus, as a Blob
//
// The pack: the bytes CRM1, a u32 header length, a JSON header, and the blobs it points at (offsets
// count from the header's end). `geo` is one gzipped blob with every vertex and index stream; `pics`
// are WebP pictures, pressed into the graphics card's own format as they arrive (press.js).
function ChacklateRooms(THREE, renderer, o) {
  o = o || {};
  const LIST = o.list || (typeof CHACKLATE_ROOMS !== 'undefined' ? CHACKLATE_ROOMS : {});
  const able = typeof DecompressionStream !== 'undefined' && typeof fetch !== 'undefined' && typeof createImageBitmap !== 'undefined';
  const address = (f) => (typeof ChackmateRouter !== 'undefined' && typeof window !== 'undefined' ? ChackmateRouter.asset(window, f) : f);
  let press = null;
  try { press = o.press === false ? null : ChacklatePress(renderer.getContext(), o.only); } catch (e) { press = null; }

  // ------------------------------------------------------------------ fetching and unpacking
  const FILES = new Map();     // id -> promise of the pack's bytes; the last two are kept
  const FAILED = new Set();
  const has = (id) => able && !!LIST[id] && !FAILED.has(id);

  function file(id) {
    if (FILES.has(id)) { const f = FILES.get(id); FILES.delete(id); FILES.set(id, f); return f; }
    const f = fetch(address('meshes/' + LIST[id] + '.wasm')).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))));
    FILES.set(id, f);
    for (const old of FILES.keys()) { if (FILES.size <= 2) break; FILES.delete(old); }
    return f;
  }
  const ahead = (id) => { if (has(id)) file(id).catch(() => FILES.delete(id)); };
  // (a host may answer a missing file with its own page)
  const card = (id) => fetch(address('meshes/' + LIST[id] + '.webp')).then((r) => (r.ok && !/html/.test(r.headers.get('content-type') || '') ? r.blob() : Promise.reject(new Error(r.status))));
  // `skip` leaves out that many of the largest sizes of every picture (small or weak devices)
  function load(id, skip) {
    if (!has(id)) return Promise.resolve(null);
    return file(id).then((ab) => unpack(ab, skip || 0)).catch((e) => {
      if (typeof console !== 'undefined') console.warn('rooms:', id, 'not loaded', e && e.message);
      FILES.delete(id); FAILED.add(id);
      return null;
    });
  }

  const gunzip = async (bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  async function unpack(ab, skip) {
    const u = new Uint8Array(ab);
    if (u.length < 8 || u[0] !== 67 || u[1] !== 82 || u[2] !== 77 || u[3] !== 49) throw new Error('not a room');
    const base = 8 + new DataView(ab).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(u.subarray(8, base)));
    const cut = (r) => u.subarray(base + r[0], base + r[0] + r[1]);
    const geo = gunzip(cut(head.geo)), pics = {}, names = Object.keys(head.pics);
    // two at a time: a decoded picture takes 16 MB until it has been pressed
    const next = async () => { for (let n; (n = names.shift());) pics[n] = await picture(cut(head.pics[n].at), head.pics[n], skip); };
    await Promise.all([next(), next()]);
    return { head, geo: await geo, pics };
  }

  // a picture as the graphics card will hold it: { levels, two, srgb, kind } from the press, or a plain
  // bitmap at half size where there is no press
  async function picture(bytes, d, skip) {
    const blob = new Blob([bytes], { type: 'image/webp' }), as = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
    const bmp = await createImageBitmap(blob, as).catch(() => createImageBitmap(blob));
    const cutBy = Math.max(0, skip - (d.keep || 0)), out = { d };
    if (d.kind === 'raw') out.rgba = fourBands(bmp);
    else if (press) out.p = await press.run(bmp, { srgb: d.kind === 'colour', bands: { one: 1, two: 2 }[d.kind], levels: d.levels, skip: d.levels === 1 ? 0 : cutBy });
    else out.plain = plain(bmp, d, d.levels === 1 ? 0 : cutBy + 1);
    if (bmp.close) bmp.close();
    return out;
  }
  const canvasOf = (w, h) => (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }));
  const pixels = (src, w, h) => { const g = canvasOf(w, h).getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
  // four numbers a pixel travel as four grey bands, one under another: colour coding would blur them
  function fourBands(bmp) {
    const w = bmp.width, h = bmp.height / 4, s = pixels(bmp, w, h * 4), n = w * h, data = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) data[i * 4 + k] = s[(k * n + i) * 4];
    return { data, width: w, height: h };
  }
  function plain(bmp, d, half) {
    const w = Math.max(4, bmp.width >> half), h = Math.max(4, bmp.height >> half), s = pixels(bmp, w, h);
    if (d.kind !== 'two') return { data: new Uint8Array(s.buffer), width: w, height: h };
    const n = w * (h / 2), data = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { data[i * 4] = s[i * 4]; data[i * 4 + 1] = s[(n + i) * 4]; data[i * 4 + 3] = 255; }
    return { data, width: w, height: h / 2 };
  }

  // Vertex and index streams: differences from one value to the next, folded so small ones stay small
  // whatever their sign, and laid out a byte plane at a time, which is what lets gzip shrink them.
  const fold = (z) => (z >>> 1) ^ -(z & 1);
  function words(u, at, n, k, stride) {
    const out = new Uint16Array(n * stride);
    for (let c = 0; c < k; c++) for (let i = 0, j = c, v = 0, lo = at + c * 2 * n, hi = lo + n; i < n; i++, j += stride) out[j] = v = (v + fold(u[lo + i] | (u[hi + i] << 8))) & 65535;
    return out;
  }
  function bytes(u, at, n, k) {
    const out = new Uint8Array(n * k);
    for (let c = 0; c < k; c++) for (let i = 0, j = c, v = 0, b = at + c * n; i < n; i++, j += k) out[j] = v = (v + fold(u[b + i])) & 255;
    return out;
  }
  // indices count back from the newest vertex so far; 0 is a vertex not used before
  function indices(u, at, n, wide) {
    const out = wide ? new Uint32Array(n) : new Uint16Array(n);
    for (let i = 0, top = 0; i < n; i++) { const c = u[at + i] | (u[at + n + i] << 8) | (wide ? u[at + 2 * n + i] << 16 : 0); out[i] = top - c; if (!c) top++; }
    return out;
  }

  // ------------------------------------------------------------------ textures
  const dropData = (t) => () => { if (t.mipmaps) t.mipmaps.forEach((m) => { m.data = null; }); t.onUpdate = null; };
  const formatOf = (p) => (p.kind === 'bc' ? (p.two ? THREE.RED_GREEN_RGTC2_Format : THREE.RGBA_BPTC_Format) : THREE.RGBA_ASTC_4x4_Format);
  // (keep: what is taken off the graphics card and shown again later, or on two of them, holds on to its data)
  function texture(pic, keep) {
    const d = pic.d; let t;
    if (pic.p) { t = new THREE.CompressedTexture(pic.p.levels, pic.p.width, pic.p.height, formatOf(pic.p)); if (!keep) t.onUpdate = dropData(t); }
    else { const s = pic.rgba || pic.plain; t = new THREE.DataTexture(s.data, s.width, s.height); t.generateMipmaps = !pic.rgba && d.levels !== 1; }
    const mips = pic.p ? pic.p.levels.length > 1 : t.generateMipmaps;
    t.magFilter = THREE.LinearFilter; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    t.wrapS = t.wrapT = d.tile ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.anisotropy = mips ? d.sharp || 4 : 1;
    if (d.kind === 'colour') t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  }
  // A reflection cube lies in one picture: each size a row of six faces, the largest on top, every
  // smaller one blurred further (what a rougher surface sees).
  function cube(pic) {
    const d = pic.d, faces = [0, 1, 2, 3, 4, 5].map(() => ({ mipmaps: [], width: 0, height: 0 }));
    let y = 0;
    for (let s = d.face, l = 0; l < d.sizes; l++, s >>= 1) {
      for (let f = 0; f < 6; f++) {
        let data;
        if (pic.p) {
          const src = pic.p.levels[0], row = (src.width >> 2) * 16, n = s >> 2; data = new Uint8Array(n * n * 16);
          for (let j = 0; j < n; j++) { const a = ((y >> 2) + j) * row + f * n * 16; data.set(src.data.subarray(a, a + n * 16), j * n * 16); }
        } else {
          const src = pic.plain; data = new Uint8Array(s * s * 4);
          for (let j = 0; j < s; j++) { const a = ((y + j) * src.width + f * s) * 4; data.set(src.data.subarray(a, a + s * 4), j * s * 4); }
        }
        faces[f].mipmaps.push({ data, width: s, height: s });
      }
      y += s;
    }
    faces.forEach((f) => { f.width = f.height = d.face; });
    const t = new THREE.CompressedCubeTexture(faces, pic.p ? formatOf(pic.p) : THREE.RGBAFormat);
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    t.onUpdate = () => { faces.forEach((f) => f.mipmaps.forEach((m) => { m.data = null; })); t.onUpdate = null; };
    return t;
  }

  // ------------------------------------------------------------------ shaders
  // Light is kept as sqrt(x / (1 + x)): eight bits then hold a candle's glow and a dark corner alike.
  const OPENED = 'vec3 opened(vec3 q, float k) { q *= q; return k * q / (1.004 - q); }';
  const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
  const NOISE = `float h1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }`;
  // (centroid: at the rim of a thin triangle a pixel's middle can lie far outside it, and light carried on
  // to there came out a thousand times too bright)
  const VERT = `attribute vec2 aN; attribute vec4 aT;
    uniform vec3 uB0, uB1; uniform vec4 uUv; uniform float uTk, uTime, uSway, uWater;
    varying vec2 vUv; varying vec3 vN, vW; centroid varying vec4 vT;
    #ifdef LMAP
      attribute vec2 aL; varying vec2 vL;
    #else
      attribute vec4 aE, aD; centroid varying vec3 vE; centroid varying vec4 vD;
    #endif
    void main() {
      vec4 w = modelMatrix * vec4(uB0 + position * uB1, 1.0);
      vec3 n = vec3(aN, 1.0 - abs(aN.x) - abs(aN.y)); float t = max(-n.z, 0.0); n.x += n.x >= 0.0 ? -t : t; n.y += n.y >= 0.0 ? -t : t;
      vN = mat3(modelMatrix) * normalize(n); vW = w.xyz; vUv = uv * uUv.xy + uUv.zw; vT = vec4(aT.rgb * aT.rgb * uTk, aT.a);
      #ifdef LMAP
        vL = aL;
      #else
        vE = aE.rgb * exp2(aE.a * 255.0 - 128.0); vD = aD;
      #endif
      #ifdef SWAY
        // moved by the air: a leaf from its tip (uSway > 0), a hanging cloth from its hem (uSway < 0)
        float k = uSway > 0.0 ? 1.0 - vUv.y : vUv.y; k *= k * abs(uSway);
        w.xyz += k * vec3(sin(uTime * 1.1 + w.x * 0.35 + w.z * 0.21), 0.35 * sin(uTime * 1.7 + w.z * 0.5), 0.8 * cos(uTime * 0.9 + w.z * 0.3 + w.y * 0.2));
      #endif
      gl_Position = projectionMatrix * viewMatrix * w;
      #ifdef MIRRORED
        // seen in the water: upside down below it, as deep as the spot of the water it is seen in
        vec3 m = vec3(w.x, 2.0 * uWater - w.y, w.z); vW = m; gl_Position = projectionMatrix * viewMatrix * vec4(m, 1.0);
        vec4 q = projectionMatrix * viewMatrix * vec4(mix(cameraPosition, m, (cameraPosition.y - uWater) / max(cameraPosition.y - m.y, 1e-3)), 1.0);
        gl_Position.z = (q.z / q.w - 2e-6) * gl_Position.w;
      #endif
    }`;
  // what every surface of the room is drawn with
  const FRAG = `uniform sampler2D tC, tN, tR, tL, tD; uniform samplerCube tE;
    uniform vec3 uBMin, uBMax, uProbe, uSheen, uGlow; uniform float uMetal, uRough, uNk, uGloss, uHl, uCoat, uThin, uOpen, uLk, uEk, uLods, uFlick, uTime, uEnvOn, uHaze, uWater;
    varying vec2 vUv; varying vec3 vN, vW; centroid varying vec4 vT;
    #ifdef LMAP
      varying vec2 vL;
    #else
      centroid varying vec3 vE; centroid varying vec4 vD;
    #endif
    #ifdef ASTC
      #define TWO(t) (t).ra
    #else
      #define TWO(t) (t).rg
    #endif
    ${OPENED}
    float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
    #ifdef TOP
      // What the game stands on the table (its trays, the clock) was not there when the light was worked
      // out: this much of it is left at p. Each thing hides some of the sky close to its foot and throws a
      // shadow away from l, where the share a of the light comes from. In uOn: its middle and half sizes,
      // then the cosine and sine of its turn, and its height.
      uniform vec4 uOn[8]; uniform float uTop;
      float besides(vec3 p, vec3 l, float a) {
        float k = 1.0;
        for (int i = 0; i < 8; i += 2) {
          vec4 A = uOn[i], B = uOn[i + 1]; if (B.z <= 0.0) continue;
          vec2 q = p.xz - A.xy, s = l.xz * B.z / max(l.y, 0.2), h = A.zw;
          q = vec2(q.x * B.x - q.y * B.y, q.x * B.y + q.y * B.x); s = vec2(s.x * B.x - s.y * B.y, s.x * B.y + s.y * B.x);
          vec2 o = abs(q) - h; k *= 1.0 - 0.6 * exp(-length(max(o, 0.0)) / (0.7 * B.z));
          // the nearest that the way to the light comes to it before it is over its top
          q *= step(0.0, s) * 2.0 - 1.0; s = abs(s) + 1e-4;
          vec2 t = -q / s; float m = (t.x < t.y ? h.x - h.y : h.y - h.x) - q.x - q.y;
          m = clamp(clamp(m / (s.x + s.y), min(t.x, t.y), max(t.x, t.y)), 0.0, 1.0);
          o = abs(q + s * m) - h; float w = 0.012 + (0.05 + 0.5 * (1.0 - a)) * m * B.z;
          k *= 1.0 - a * a * smoothstep(w, -w, max(o.x, o.y));
        }
        return k;
      }
    #endif
    // what lies in direction d: indoors the picture is stretched over the room's walls, so a
    // reflection sits where the thing it shows really is
    vec3 envAt(vec3 d, float lod) {
      #ifdef INDOOR
        vec3 k = (mix(uBMin, uBMax, step(vec3(0.0), d)) - vW) / (d + vec3(1e-5));
        d = vW + d * max(0.0, min(k.x, min(k.y, k.z))) - uProbe;
      #endif
      return opened(textureLod(tE, d, lod).rgb, uEk);
    }
    void main() {
      vec3 toEye = cameraPosition - vW; float far = length(toEye); vec3 V = toEye / far, N = normalize(vN);
      #ifdef THIN
        if (!gl_FrontFacing) N = -N;
      #endif
      float r = uRough, m = uMetal, shade = vT.a, cut = 1.0;
      #ifdef RMAP
        vec2 rm = TWO(texture2D(tR, vUv)); r *= rm.x;
        #ifdef CUT
          cut = clamp((rm.y - 0.45) / max(fwidth(rm.y), 1e-3) + 0.5, 0.0, 1.0); if (cut < 0.02) discard;
        #elif defined(SHADE)
          shade *= rm.y;
        #else
          m = max(m, rm.y);
        #endif
      #endif
      vec3 c = vT.rgb;
      #ifdef CMAP
        c *= texture2D(tC, vUv).rgb;
      #endif
      vec3 n = N;
      #ifdef NMAP
        vec2 nx = (TWO(texture2D(tN, vUv)) * 2.0 - 1.0) * vec2(uNk, -uNk);
        vec3 q0 = dFdx(vW), q1 = dFdy(vW); vec2 s0 = dFdx(vUv), s1 = dFdy(vUv);
        vec3 p1 = cross(q1, N), p0 = cross(N, q0), T = p1 * s0.x + p0 * s1.x, B = p1 * s0.y + p0 * s1.y;
        float det = max(dot(T, T), dot(B, B)), sc = det == 0.0 ? 0.0 : inversesqrt(det);
        n = normalize(T * (nx.x * sc) + B * (nx.y * sc) + N * sqrt(max(0.05, 1.0 - dot(nx, nx))));
      #endif
      // a surface that turns quickly from one pixel to the next is drawn a little rougher, or it sparkles
      vec3 nX = dFdx(n), nY = dFdy(n); float a2 = r * r; a2 = a2 * a2 + min(0.18, 0.5 * (dot(nX, nX) + dot(nY, nY)));
      r = clamp(sqrt(sqrt(a2)), 0.03, 1.0);
      float nv = clamp(dot(n, V), 0.0, 1.0);
      // the light that was worked out for this spot, the direction most of it comes from and how much
      // of it is the fire's
      #ifdef LMAP
        vec3 E = opened(texture2D(tL, vL).rgb, uLk); vec4 D = texture2D(tD, vL); D.xyz = D.xyz * 2.0 - 1.0;
      #else
        vec3 E = vE; vec4 D = vD;
      #endif
      E *= (1.0 + D.w * (uFlick - 1.0)) * shade;
      float a = clamp(length(D.xyz), 0.0, 1.0); vec3 d = a > 1e-3 ? D.xyz / a : N;
      #ifdef TOP
        if (abs(vW.y - uTop) < 0.05) E *= besides(vW, d, a);
      #endif
      float lit = mix(1.0, clamp(dot(n, d) / max(dot(N, d), 0.12), 0.0, 2.2), a);
      #ifdef THIN
        lit = mix(lit, 1.0, uThin);
      #endif
      vec3 col = c * (1.0 - m) * E * lit * 0.31831;
      // reflections: how much of the room's picture this surface gives back, less where little light reaches
      vec3 F0 = mix(vec3(0.04 * uGloss), c, m);
      vec4 k = r * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
      float b = min(k.x * k.x, exp2(-9.28 * nv)) * k.x + k.y; vec3 kS = F0 * (-1.04 * b + k.z) + (1.04 * b + k.w);
      float open = 1.0;
      if (uEnvOn > 0.5) {
        open = mix(clamp(lum(E) * 0.31831 / max(lum(opened(textureLod(tE, N, uLods).rgb, uEk)), 1e-3), 0.0, 1.35), 1.0, uOpen);
        col += envAt(reflect(-V, n), r * uLods) * kS * open;
      }
      // the bright point most of the light comes from, kept as a highlight
      vec3 h = normalize(V + d); float r2 = max(r, 0.18); r2 *= r2; r2 *= r2; float nh = max(dot(n, h), 0.0), q = nh * nh * (r2 - 1.0) + 1.0;
      col += E * a * min(r2 / (3.1416 * q * q), 24.0) * 0.12 * uHl * kS * max(dot(n, d), 0.0);
      #ifdef SHEEN
        col += uSheen * pow(1.0 - nv, 2.5) * E * 0.31831;
      #endif
      #ifdef COAT
        // polish: a clear smooth layer over the grain
        float f = uCoat * (0.04 + 0.96 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0));
        col = mix(col, uEnvOn > 0.5 ? envAt(reflect(-V, N), 0.6) * open : vec3(0.0), f);
      #endif
      #ifdef GLOW
        // embers: the cracks of charred wood, hotter here and cooler there
        float hot = 0.5 + 0.5 * sin(vW.x * 6.0 + sin(vW.y * 9.0 + vW.z * 7.0) * 1.7) * sin(vW.y * 13.0 + vW.x * 4.0 + vW.z * 5.0);
        col += uGlow * (0.06 + smoothstep(0.050, 0.016, lum(texture2D(tC, vUv).rgb))) * smoothstep(0.30, 0.95, hot) * uFlick;
      #endif
      #ifdef HAZE
        // air between here and there: the colour of the sky low in that direction
        float hz = 1.0 - exp(-max(far - 60.0, 0.0) * uHaze * mix(1.0, 0.45, clamp((vW.y + 8.0) / 140.0, 0.0, 1.0)));
        col = mix(col, opened(textureLod(tE, vec3(-V.x, 0.05, -V.z), 3.0).rgb, uEk) * 0.85, hz);
      #endif
      #ifdef MIRRORED
        float w = 0.5 + 0.5 * sin(vW.y * 5.0 + sin(vW.x * 0.9 + uTime * 0.7) * 1.4 + uTime * 1.3) * sin(vW.y * 11.0 - uTime * 0.9 + vW.x * 0.4);
        cut = (0.10 + 0.75 * pow(1.0 - abs(V.y), 4.0)) * mix(0.55, 1.0, w) * smoothstep(15.0, 2.0, uWater - vW.y);
      #endif
      gl_FragColor = vec4(col, cut);${END}
    }`;
  const FRAG_CRYSTAL = `uniform samplerCube tE; uniform float uEk, uEnvOn; varying vec3 vN, vW, vE; ${OPENED}
    void main() {
      vec3 V = normalize(cameraPosition - vW), n = normalize(vN); if (dot(n, V) < 0.0) n = -n;
      // what it lets through is split a little into its colours, as cut glass does
      vec3 a = opened(textureLod(tE, reflect(-V, n), 0.0).rgb, uEk), b = vec3(opened(textureLod(tE, refract(-V, n, 0.70), 0.0).rgb, uEk).r, opened(textureLod(tE, refract(-V, n, 0.66), 0.0).rgb, uEk).g, opened(textureLod(tE, refract(-V, n, 0.62), 0.0).rgb, uEk).b);
      float f = 0.08 + 0.92 * pow(1.0 - max(dot(n, V), 0.0), 4.0);
      vec3 c = mix(b * 0.80, a * 1.5, f) + min(vE, vec3(9.0)) * 0.022;
      vec3 h = normalize(V + normalize(vec3(0.3, 0.8, 0.52))); c += vec3(1.0, 0.86, 0.66) * pow(max(0.0, dot(n, h)), 60.0) * 3.5;
      gl_FragColor = vec4(c, 1.0);${END}
    }`;
  // window glass: only what it mirrors, laid over the view
  const FRAG_PANE = `uniform samplerCube tE; uniform vec3 uBMin, uBMax, uProbe, uGlow; uniform float uEk; varying vec3 vN, vW; ${OPENED}
    void main() {
      vec3 V = normalize(cameraPosition - vW), n = normalize(vN), d = reflect(-V, n), k = (mix(uBMin, uBMax, step(vec3(0.0), d)) - vW) / (d + vec3(1e-5));
      float f = 0.06 + 0.94 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
      gl_FragColor = vec4(opened(textureLod(tE, vW + d * max(0.0, min(k.x, min(k.y, k.z))) - uProbe, 1.0).rgb, uEk) * f * uGlow, 1.0);${END}
    }`;
  // a view hung outside a window: its own light, nothing falls on it
  const FRAG_VIEW = `uniform sampler2D tC; uniform vec3 uGlow; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(tC, vUv).rgb * uGlow, 1.0);${END} }`;
  // The open air. The sky is one picture all round (its foot a little below the horizon); what stands far
  // off lies on two sheets in front of it, each a picture as wide as uF.x degrees either way and from
  // uF.y to uF.z degrees high as seen from uEye, where they were painted from. tA says where each
  // covers what is behind it: the near bank first, the land behind it second.
  const FAR = `uniform sampler2D tS, tF0, tF1, tA; uniform vec3 uEye, uSun, uF0, uF1; uniform vec4 uSky;
    vec2 bearing(vec3 d) { return vec2(atan(d.x, -d.z), atan(d.y, length(d.xz))) * 57.29578; }
    vec2 onSheet(vec2 a, vec3 f) { return vec2((a.x + f.x) / (2.0 * f.x), (f.z - a.y) / (f.z - f.y)); }
    vec3 skyAt(vec3 d) { vec2 a = bearing(d); return textureLod(tS, vec2(a.x / 360.0 + 0.5, 1.0 - pow(clamp((a.y - uSky.x) / (90.0 - uSky.x), 0.0, 1.0), 1.0 / uSky.y)), 0.0).rgb * uSky.w; }
    #ifdef ASTC
      #define TWO(t) (t).ra
    #else
      #define TWO(t) (t).rg
    #endif`;
  const SKY_V = 'varying vec3 vD; void main() { vec4 h = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0); vD = transpose(mat3(viewMatrix)) * (h.xyz / h.w); gl_Position = vec4(position.xy, 0.999999, 1.0); }';
  const SKY_F = `varying vec3 vD; ${FAR}
    void main() {
      vec3 d = normalize(vD), c = skyAt(d); float s = max(dot(d, uSun), 0.0);
      gl_FragColor = vec4(c + vec3(1.0, 0.72, 0.38) * (smoothstep(0.99987, 0.99993, s) * 9.0 + pow(s, 4000.0) * 5.0 + pow(s, 500.0) * 1.1 + pow(s, 40.0) * 0.20) * uSky.w * 0.4, 1.0);${END}
    }`;
  const PLAIN_V = 'varying vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
  const SHEET_F = `varying vec3 vW; ${FAR}
    void main() {
      vec2 a = bearing(vW - uEye), k = TWO(texture2D(tA, onSheet(a, uF0)));
      #ifdef BEHIND
        float cover = k.y; vec3 c = texture2D(tF1, onSheet(a, uF1)).rgb;
      #else
        float cover = k.x; vec3 c = texture2D(tF0, onSheet(a, uF0)).rgb;
      #endif
      if (cover < 0.004) discard;
      gl_FragColor = vec4(c * uSky.w, cover);${END}
    }`;
  // the river: it mirrors sky and far bank through its ripples, and shows its own green-brown depth where
  // one looks down into it
  const WATER_F = `varying vec3 vW; uniform sampler2D tN; uniform float uTime, uShore; uniform vec3 uDeep, uGlitter; ${FAR}
    vec3 mirrored(vec3 d) {
      vec3 c = skyAt(d); float t = 600.0; vec2 a = bearing(vW + d * t - uEye), u = onSheet(a, uF1);
      float k = TWO(textureLod(tA, onSheet(a, uF0), 1.0)).y; c = mix(c, textureLod(tF1, u, 1.0).rgb * uSky.w, k);
      a = bearing(vW + d * max((uShore - vW.z) / min(d.z, -0.02), 0.0) - uEye); u = onSheet(a, uF0);
      k = TWO(textureLod(tA, u, 1.0)).x * step(d.z, -0.02); return mix(c, textureLod(tF0, u, 1.0).rgb * uSky.w, k);
    }
    void main() {
      vec3 toEye = cameraPosition - vW; float far = length(toEye); vec3 V = toEye / far; vec2 p = vW.xz; float t = uTime;
      vec2 s = (TWO(texture2D(tN, p * vec2(0.021, 0.034) + t * vec2(0.0040, 0.0065))) - 0.5) * 1.1 + (TWO(texture2D(tN, p.yx * vec2(0.071, 0.052) + t * vec2(-0.011, 0.0060))) - 0.5) * 0.8 + (TWO(texture2D(tN, p * 0.19 + t * vec2(0.021, -0.017))) - 0.5) * 0.5;
      vec3 n = normalize(vec3(s.x * 0.11, 1.0, s.y * 0.17)), r = reflect(-V, n); r.y = abs(r.y) + 0.004;
      float f = 0.02 + 0.98 * pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 3.6), spread = 0.05 + 0.5 * clamp(V.y, 0.0, 1.0);
      // too small to be drawn, the ripples of the far water still pull what it mirrors up and down
      vec3 c = mirrored(normalize(r)) * 0.44 + mirrored(normalize(r + vec3(0.0, spread * 0.45 * r.y + 0.012, 0.0))) * 0.33 + mirrored(normalize(r + vec3(0.0, spread * 1.6 * r.y + 0.035, 0.0))) * 0.23;
      c = mix(uDeep * (1.0 + 0.6 * s.y), c * vec3(0.93, 0.95, 0.94), clamp(f, 0.0, 0.92));
      c += uGlitter * (pow(max(dot(normalize(r), uSun), 0.0), 420.0) * 3.0 + pow(max(dot(normalize(r), uSun), 0.0), 40.0) * 0.05);
      gl_FragColor = vec4(c, 1.0);${END}
    }`;
  // a few white birds crossing far over the water
  const BIRD_V = `attribute vec4 at; uniform float uTime; uniform vec3 uFrom, uGo; uniform float uSpan; varying float vL;
    void main() {
      float t = uTime + at.w * 3.0, flap = sin(t * 6.2) * (0.55 + 0.45 * smoothstep(-0.3, 0.5, sin(t * 0.7 + at.w * 5.0))), away = mod(uTime * length(uGo) + at.w * 4.0, uSpan);
      vec3 ahead = normalize(uGo), side = normalize(vec3(-ahead.z, 0.0, ahead.x)), c = uFrom + ahead * away + side * at.z + vec3(0.0, at.y + sin(t * 0.5) * 0.6, 0.0) - ahead * at.x;
      float out_ = abs(position.x); vec3 w = c + side * position.x * (1.0 - 0.12 * abs(flap)) + ahead * position.z + vec3(0.0, flap * (out_ * 0.55 + max(out_ - 0.8, 0.0) * 0.5) + position.y, 0.0);
      vL = 0.55 + 0.45 * smoothstep(-0.6, 0.6, flap) * step(0.05, out_); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    }`;
  const BIRD_F = `uniform vec3 uTint; varying float vL; void main() { gl_FragColor = vec4(uTint * vL, 1.0);${END} }`;
  // candle flames: one square each, always facing the eye
  const FLAME_V = `attribute vec4 at; uniform vec2 uSize; varying vec2 u; varying float s;
    void main() { u = position.xy * 2.0; s = at.w; vec4 c = viewMatrix * vec4(at.xyz, 1.0); c.xy += position.xy * uSize; gl_Position = projectionMatrix * c; }`;
  const FLAME_F = `uniform float uTime, uCap; varying vec2 u; varying float s;
    void main() {
      vec2 p = u * vec2(0.75, 0.95); float y = p.y + 0.14, x = p.x + (sin(uTime * 9.0 + s * 40.0) * 0.012 + sin(uTime * 2.3 + s * 17.0) * 0.010) * smoothstep(0.0, 0.4, y);
      float h = clamp(y / (0.43 + 0.02 * sin(uTime * 6.1 + s * 23.0)), 0.0, 1.0), wide = 0.075 * sqrt(max(0.0, 1.0 - h)) * (0.55 + 1.92 * h * (1.0 - h)) * step(0.0, y);
      float e = (1.0 - smoothstep(wide * 0.35, wide + 0.008, abs(x))) * smoothstep(0.97, 0.72, h);
      vec3 c = mix(vec3(1.0, 0.30, 0.04), vec3(1.0, 0.66, 0.26), smoothstep(0.0, 1.0, e)) * e * mix(0.25, 1.7, smoothstep(0.02, 0.24, h));
      float g = (exp(-dot(p, p) * 9.0) * 0.030 + exp(-dot(p, p) * 60.0) * 0.12) * smoothstep(1.0, 0.4, length(u));
      gl_FragColor = vec4((c + vec3(1.0, 0.45, 0.14) * g) * uCap, 1.0);${END}
    }`;
  // a wood fire: curtains of flame one behind another
  const FIRE_V = 'attribute float seed; varying vec2 u; varying float s; void main() { u = uv; s = seed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const FIRE_F = `uniform float uTime, uCap; varying vec2 u; varying float s; ${NOISE}
    float fb(vec2 p) { return ns(p) * 0.5 + ns(p * 2.03 + 7.1) * 0.27 + ns(p * 4.1 + 3.3) * 0.15 + ns(p * 8.3) * 0.08; }
    void main() {
      float t = uTime * 1.15, x = (u.x - 0.5) * 2.0, y = u.y;
      vec2 w = vec2(fb(vec2(x * 1.4 + s * 17.0, y * 1.7 - t)), fb(vec2(x * 1.4 + s * 23.0 + 5.2, y * 1.7 - t + 3.7))) - 0.5; x += w.x * (0.22 + 1.1 * y); y += w.y * 0.25 * y;
      float tall = 0.34 + 0.80 * ns(vec2(x * 3.4 + s * 31.0, t * 0.6)), n = fb(vec2(x * 3.8 + s * 9.0, y * 2.5 - t * 1.6)), e = (1.0 - x * x * 1.25) * tall - y + (n - 0.5) * 0.62;
      float f = smoothstep(0.0, 0.26, e) * smoothstep(0.0, 0.06, u.y) * smoothstep(1.0, 0.80, abs(u.x - 0.5) * 2.0) * smoothstep(1.0, 0.86, u.y), core = smoothstep(0.16, 0.62, e) * (1.0 - 0.55 * u.y);
      vec3 c = mix(vec3(0.80, 0.085, 0.004), vec3(1.25, 0.36, 0.035), smoothstep(0.05, 0.8, f)); c = mix(c, vec3(1.45, 0.80, 0.28), core);
      gl_FragColor = vec4(c * f * uCap, f * 0.42);${END}
    }`;

  // steam over a hot cup: one card that turns to the eye about its own upright
  const STEAM_V = `uniform vec2 uSize; varying vec2 u;
    void main() { u = uv; vec4 o = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec2 d = normalize(cameraPosition.xz - o.xz); gl_Position = projectionMatrix * viewMatrix * vec4(o.xyz + vec3(d.y, 0.0, -d.x) * position.x * uSize.x + vec3(0.0, (position.y + 0.5) * uSize.y, 0.0), 1.0); }`;
  const STEAM_F = `uniform float uTime; varying vec2 u; ${NOISE}
    void main() {
      float t = uTime * 0.16, y = u.y, x = (u.x - 0.5) * 2.0;
      x += (ns(vec2(y * 2.2 - t * 2.1, 3.7)) - 0.5) * 1.5 * y + (ns(vec2(y * 5.0 - t * 4.0, 9.1)) - 0.5) * 0.5 * y;
      float wide = 0.16 + 0.36 * y, body = exp(-x * x / (wide * wide)), wisp = ns(vec2(x * 2.6 + 4.0, y * 3.2 - t * 5.0)) * 0.6 + ns(vec2(x * 6.0, y * 6.5 - t * 9.0)) * 0.4;
      float a = body * smoothstep(0.28, 0.78, wisp) * smoothstep(0.0, 0.10, y) * smoothstep(1.0, 0.35, y) * smoothstep(1.0, 0.8, abs(u.x - 0.5) * 2.0);
      gl_FragColor = vec4(vec3(1.0, 0.90, 0.78) * a * 0.17, a * 0.12);${END}
    }`;

  // ------------------------------------------------------------------ the room
  function make(d, def) {
    if (!d || d.made) return null;
    d.made = true;
    const H = d.head, L = H.look, grp = new THREE.Group(), parts = {}, own = [], reflect = [];
    const partOf = (n) => { if (!n) return grp; if (!parts[n]) { parts[n] = new THREE.Group(); grp.add(parts[n]); } return parts[n]; };
    const tex = {}; for (const n of Object.keys(d.pics)) { const p = d.pics[n]; tex[n] = p.d.face ? cube(p) : texture(p); own.push(tex[n]); delete d.pics[n]; }
    const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
    // what all surfaces share: one change here reaches every one of them
    const U = {
      tL: { value: tex.light || null }, tD: { value: tex.lightdir || null }, tE: { value: tex.env || null }, uLk: { value: H.light.k }, uEk: { value: H.env ? H.env.k : 1 }, uLods: { value: H.env ? H.pics.env.sizes - 1 : 0 },
      uBMin: { value: V3(L.box[0]) }, uBMax: { value: V3(L.box[1]) }, uProbe: { value: V3(L.probe) }, uFlick: { value: 1 }, uTime: { value: 3.2 }, uCap: { value: 1 }, uEnvOn: { value: tex.env ? 1 : 0 }, uHaze: { value: L.haze || 0 },
      uTop: { value: L.tableY }, uOn: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
    };
    const sidesOf = [], sight = new THREE.Frustum(), across = new THREE.Matrix4(), TABLE = 9;   // half the table, and a little
    const add = (mesh, part, order) => { mesh.renderOrder = order || 0; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); partOf(part).add(mesh); return mesh; };

    // the open air: sky, far bank and river, drawn after all that stands before them
    function outside(F) {
      const V4 = (a) => new THREE.Vector4(...a), u = Object.assign({
        tS: { value: tex['sky-c'] }, tF0: { value: tex['bank-c'] }, tF1: { value: tex['sand-c'] }, tA: { value: tex['far-r'] }, uEye: { value: V3(F.eye) }, uSun: { value: V3(F.sun) }, uF0: { value: V3(F.bank) }, uF1: { value: V3(F.sand) }, uSky: { value: V4([F.low, F.bend, 0, F.glow]) },
      }, U), D = press && press.kind === 'astc' ? { ASTC: 1 } : {};
      const far = (ge, v, f, order, o) => { const mt = new THREE.ShaderMaterial(Object.assign({ uniforms: u, defines: D, vertexShader: v, fragmentShader: f }, o)), me = new THREE.Mesh(ge, mt); me.frustumCulled = false; add(me, '', order); own.push(ge, mt); return me; };
      // blended, and still drawn with the solid things: sparks and smoke in front of them come later
      const over = { side: THREE.DoubleSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
      const patch = (nx, ny, at) => { const ge = new THREE.PlaneGeometry(1, 1, nx, ny), P = ge.attributes.position; for (let i = 0; i < P.count; i++) P.setXYZ(i, ...at(P.getX(i) + 0.5, P.getY(i) + 0.5)); return ge; };
      const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
      far(tri, SKY_V, SKY_F, 3, { depthWrite: false });
      const R = 620, [w1, a1, b1] = F.sand, tan = (x) => Math.tan(x * Math.PI / 180);
      far(patch(40, 1, (x, y) => { const a = (x * 2 - 1) * w1 * Math.PI / 180; return [F.eye[0] + Math.sin(a) * R, F.eye[1] + R * tan(a1 + (b1 - a1) * y), F.eye[2] - Math.cos(a) * R]; }), PLAIN_V, SHEET_F, 3.2, Object.assign({ defines: Object.assign({ BEHIND: 1 }, D) }, over));
      far(patch(32, 1, (x, y) => { const X = (x * 2 - 1) * 640, l = Math.hypot(X - F.eye[0], F.shore - F.eye[2]); return [X, y ? F.eye[1] + l * tan(F.bank[2]) : F.water - 1, F.shore]; }), PLAIN_V, SHEET_F, 3.4, over);
      Object.assign(u, { tN: { value: tex['ripple-n'] }, uShore: { value: F.shore }, uDeep: { value: V3(F.deep) }, uGlitter: { value: V3(F.glitter) } });
      far(patch(1, 1, (x, y) => [(x * 2 - 1) * 900, F.water, F.quay + (F.shore - 300 - F.quay) * y]), PLAIN_V, WATER_F, 2.5, { side: THREE.DoubleSide });
      for (const b of H.birds || []) {
        const ge = new THREE.InstancedBufferGeometry(), wing = [0, 0, 0.30, 0, 0, -0.22, 0.85, 0, 0.02, 0.85, 0, -0.30, 1.75, 0, -0.42], P = [], ix = [];
        for (const q of [-1, 1]) { const at = P.length / 3; for (let i = 0; i < 15; i += 3) P.push(wing[i] * q, 0.02, wing[i + 2]); ix.push(at, at + 1, at + 3, at, at + 3, at + 2, at + 2, at + 3, at + 4); }
        const at = P.length / 3; P.push(0, 0.02, 0.95, 0.10, 0, 0.1, -0.10, 0, 0.1, 0, 0, -0.75, 0, -0.10, 0.1); ix.push(at, at + 1, at + 2, at + 1, at + 3, at + 2, at, at + 4, at + 1, at, at + 2, at + 4, at + 4, at + 3, at + 1, at + 4, at + 2, at + 3);
        ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P.map((x) => x * b.size)), 3)); ge.setIndex(ix);
        const list = []; for (let i = 0; i < b.n; i++) { const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1); list.push(Math.abs(k) * 3.0 * b.size + (i * 0.71 % 1) * 1.4, (i * 0.37 % 1) * 1.6, k * 2.7 * b.size + (i * 0.53 % 1) * 1.2, i * 0.137 % 1 * 0.2); }
        ge.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(list), 4));
        const me = far(ge, BIRD_V, BIRD_F, 3.6, { side: THREE.DoubleSide }); me.material.uniforms = Object.assign({ uFrom: { value: V3(b.from) }, uGo: { value: V3(b.go) }, uSpan: { value: b.span }, uTint: { value: V3(b.tint) } }, U);
      }
    }
    // things that travel: boats on the river. { part, from, to, time (s, there), at (0..1, where they start), rock, mirror (height of the water that mirrors them) }
    const moving = {}; for (const w of H.moves || []) moving[w.part] = w;
    if (H.far) U.uWater = { value: H.far.water };

    for (const g of H.groups) {
      const a = d.geo, q = g.at, m = H.mats[g.mat] || {}, ge = new THREE.BufferGeometry();
      const put = (name, data, size, norm) => { const at = new THREE.BufferAttribute(data, size, norm); at.onUpload(function () { this.array = null; }); ge.setAttribute(name, at); };
      put('position', words(a, q.p, g.n, 3, 4), 4, true);
      put('aN', new Int16Array(words(a, q.n, g.n, 2, 2).buffer), 2, true);
      put('uv', words(a, q.u, g.n, 2, 2), 2, true);
      put('aT', bytes(a, q.t, g.n, 4), 4, true);
      if (g.map) put('aL', words(a, q.l, g.n, 2, 2), 2, true);
      else { put('aE', bytes(a, q.e, g.n, 4), 4, true); put('aD', new Int8Array(bytes(a, q.d, g.n, 4).buffer), 4, true); }
      const ix = new THREE.BufferAttribute(indices(a, q.i, g.ni, g.n > 65535), 1); ix.onUpload(function () { this.array = null; }); ge.setIndex(ix);
      ge.boundingSphere = new THREE.Sphere(V3(g.ball), g.ball[3]);
      ge.boundingBox = new THREE.Box3(V3(g.span), V3(g.span.slice(3)));
      const me = new THREE.Mesh(ge, material(m, g, tex, U)); me.name = g.mat;
      add(me, g.part, m.kind === 'view' ? 3 : 2);   // after the board and pieces, which hide some of it
      if (!g.part && !g.pivot) sidesOf.push(me);
      if (g.pivot && !moving[g.part]) { me.position.set(...g.pivot); me.matrixAutoUpdate = true; }
      own.push(ge, me.material);
      if ((moving[g.part] || {}).mirror) { const im = new THREE.Mesh(ge, material(m, g, tex, U, true)); im.frustumCulled = false; add(im, g.part, 2.6); own.push(im.material); }
    }
    d.geo = null;
    if (H.far) outside(H.far);

    // candles: [x, y, z, the part they stand on]
    const byPart = {}; for (const f of H.flames || []) (byPart[f[3] || ''] = byPart[f[3] || ''] || []).push(f);
    const flameM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uCap: U.uCap, uSize: { value: new THREE.Vector2(1.2, 1.45) } }, vertexShader: FLAME_V, fragmentShader: FLAME_F });
    const card = new THREE.PlaneGeometry(1, 1); own.push(flameM, card);
    for (const p of Object.keys(byPart)) {
      const ge = new THREE.InstancedBufferGeometry(); ge.index = card.index; ge.setAttribute('position', card.attributes.position);
      ge.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(byPart[p].flatMap((f, i) => [f[0], f[1], f[2], (i * 0.37) % 1])), 4));
      const me = new THREE.Mesh(ge, flameM); me.frustumCulled = false; add(me, p, 5); reflect.push(me); own.push(ge);
    }
    // fires: { at, w, h, n sheets of flame, deep: one behind another over this depth, or round: crossed }
    const fireM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: U.uTime, uCap: U.uCap }, vertexShader: FIRE_V, fragmentShader: FIRE_F }); own.push(fireM);
    for (const f of H.fires || []) for (let i = 0; i < f.n; i++) {
      const s = 1 - 0.08 * ((i * 2) % 3), ge = new THREE.PlaneGeometry(f.w * s, f.h * s); ge.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(4).fill((f.at[0] * 0.13 + i * 0.29 + 1) % 1), 1));
      const me = new THREE.Mesh(ge, fireM);
      if (f.round) { me.position.set(f.at[0], f.at[1] + f.h * s / 2, f.at[2]); me.rotation.y = i * Math.PI / f.n + 0.2; } else me.position.set(f.at[0], f.at[1] + f.h * s / 2, f.at[2] - i * f.deep / Math.max(1, f.n - 1));
      add(me, f.part, 4 + i * 0.01); reflect.push(me); own.push(ge);
    }

    if ((H.steam || []).length) {
      const g0 = new THREE.PlaneGeometry(1, 1); own.push(g0);
      for (const f of H.steam) {
        const mt = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: U.uTime, uSize: { value: new THREE.Vector2(f.w, f.h) } }, vertexShader: STEAM_V, fragmentShader: STEAM_F });
        const me = new THREE.Mesh(g0, mt); me.position.set(...f.at); me.frustumCulled = false; add(me, f.part, 5.5); own.push(mt);
      }
    }

    // What the pieces and the board reflect: the room seen from the table, made into three.js's own
    // kind of blurred map.
    let env = null;
    function environment(R) {
      if (env || !tex.envtable) return env && env.texture;
      const pm = new THREE.PMREMGenerator(R), s = new THREE.Scene(), box = new THREE.BoxGeometry(10, 10, 10);
      const mt = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: tex.envtable }, k: { value: H.env.k } },
        vertexShader: 'varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform samplerCube t; uniform float k; varying vec3 v; ${OPENED} void main() { gl_FragColor = vec4(opened(textureLod(t, normalize(v), 0.0).rgb, k), 1.0); }` });
      s.add(new THREE.Mesh(box, mt));
      env = pm.fromScene(s, 0, 0.1, 100);
      pm.dispose(); box.dispose(); mt.dispose(); tex.envtable.dispose();
      return env.texture;
    }
    const hands = ['hour', 'minute'].map((n) => parts[n] && parts[n].children[0]);
    function clock() {
      if (!hands[0] || !hands[1]) return;
      const now = typeof window !== 'undefined' && window.__SHOT ? 10 * 60 + 9 : ((t) => t.getHours() * 60 + t.getMinutes() + t.getSeconds() / 60)(new Date());
      hands[0].rotation.z = -now / 720 * Math.PI * 2; hands[1].rotation.z = -now / 60 * Math.PI * 2;
    }
    clock();
    function travel(t) {
      for (const w of H.moves || []) {
        const p = parts[w.part]; if (!p) continue;
        const k = (t / w.time + w.at) % 1; p.position.set(...w.from.map((x, i) => x + (w.to[i] - x) * k)); p.position.y += Math.sin(t * 0.8 + w.at * 20) * (w.bob || 0); p.rotation.set(Math.sin(t * 0.62 + w.at * 9) * (w.rock || 0), 0, Math.sin(t * 0.47 + w.at * 13) * (w.rock || 0) * 0.5);
      }
    }
    travel(U.uTime.value);
    return {
      group: grp, parts, finished: true, uniforms: U, textures: Object.keys(tex).filter((n) => n !== 'envtable').map((n) => tex[n]), def, flames: [], reflect, environment, live: true,
      floorY: L.floorY, tableY: L.tableY, chandelier: parts.chand || null, chandelierY: L.chandelierY || 7.8, vista: !!L.vista, outdoor: !!L.outdoor, bounds: L.bounds, card: L.card || null,
      fog: L.fog, fogDensity: L.fogDensity || 0, hemi: L.hemi, lights: L.lights, key: L.key || null, glow: L.glow, env: def.env, chandelierLight: new THREE.Vector3(0, 7.2, 0),
      // Leaves out the sides of the room the eye does not look at. (three.js tests round balls, and a
      // whole wall's ball always reaches into the view.) In the open air an upright phone's Home stands
      // far outside: whatever lies wholly between it and the table steps aside. With no camera
      // everything is shown again.
      cull(camera) {
        if (camera) sight.setFromProjectionMatrix(across.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
        const c = camera && camera.position, between = (eye, lo, hi) => (lo > TABLE ? eye > lo : hi < -TABLE && eye < hi);
        for (const me of sidesOf) {
          const b = me.geometry.boundingBox;
          me.visible = !camera || (sight.intersectsBox(b) && !(L.outdoor && (between(c.x, b.min.x, b.max.x) || between(c.z, b.min.z, b.max.z))));
        }
      },
      // what the game stands on the table: { x, z, w, d, h, turn }, four at the most
      standing(list) {
        for (let i = 0; i < 4; i++) {
          const o = list[i], A = U.uOn.value[i * 2], B = U.uOn.value[i * 2 + 1];
          if (o) { A.set(o.x, o.z, o.w / 2, o.d / 2); B.set(Math.cos(o.turn), Math.sin(o.turn), o.h, 0); } else B.set(1, 0, 0, 0);
        }
      },
      update(t) {
        U.uTime.value = t; travel(t);
        U.uFlick.value = 1 + 0.09 * Math.sin(t * 7.1) * Math.sin(t * 3.1 + 1) + 0.06 * Math.sin(t * 13.7 + 2) * Math.sin(t * 1.7) + 0.04 * Math.sin(t * 23.0);
        clock();
      },
      dispose() { own.forEach((x) => x.dispose()); if (env) env.dispose(); env = null; },
    };
  }

  function material(m, g, tex, U, mirrored) {
    const u = Object.assign({ uB0: { value: new THREE.Vector3(g.box[0], g.box[1], g.box[2]) }, uB1: { value: new THREE.Vector3(g.box[3], g.box[4], g.box[5]) }, uUv: { value: new THREE.Vector4(g.uv[2], g.uv[3], g.uv[0], g.uv[1]) }, uTk: { value: g.tk } }, U);
    const D = g.map ? { LMAP: 1 } : {};
    if (m.kind === 'pane') u.uGlow = { value: new THREE.Vector3(...(m.glow || [1, 1, 1])) };
    if (m.kind === 'crystal' || m.kind === 'pane') {
      return new THREE.ShaderMaterial(Object.assign({ uniforms: u, defines: D, vertexShader: VERT, fragmentShader: m.kind === 'pane' ? FRAG_PANE : FRAG_CRYSTAL }, m.kind === 'pane' ? { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } : {}));
    }
    const three = (v, k) => new THREE.Vector3(...(v || [0, 0, 0])).multiplyScalar(k === undefined ? 1 : k);
    Object.assign(u, { tC: { value: tex[m.c] || null }, uGlow: { value: three(m.glow) } });
    if (m.kind === 'view') return new THREE.ShaderMaterial({ uniforms: u, defines: D, vertexShader: VERT, fragmentShader: FRAG_VIEW });
    Object.assign(u, {
      tN: { value: tex[m.n] || null }, tR: { value: tex[m.r] || null }, uMetal: { value: m.metal || 0 }, uRough: { value: m.rough === undefined ? (m.r ? 1 : 0.5) : m.rough }, uNk: { value: m.bump === undefined ? 1 : m.bump },
      uGloss: { value: m.gloss === undefined ? 1 : m.gloss }, uHl: { value: m.point === undefined ? 1 : m.point }, uCoat: { value: m.coat || 0 }, uThin: { value: m.thin || 0 }, uOpen: { value: m.open === undefined ? 0.1 : m.open }, uSheen: { value: three(m.sheen) },
    });
    if (press && press.kind === 'astc') D.ASTC = 1;
    if (m.c) D.CMAP = 1; if (m.n) D.NMAP = 1; if (m.r) D.RMAP = 1; if (m.rk === 'shade') D.SHADE = 1; if (m.rk === 'cut') D.CUT = 1;
    if (m.sheen) D.SHEEN = 1; if (m.coat) D.COAT = 1; if (m.glow) D.GLOW = 1; if (m.thin !== undefined) D.THIN = 1; if (m.top) D.TOP = 1;
    if (U.uHaze.value) D.HAZE = 1; else D.INDOOR = 1;
    if (m.sway) { D.SWAY = 1; u.uSway = { value: m.sway }; }
    const o = { uniforms: u, defines: D, vertexShader: VERT, fragmentShader: FRAG, side: m.thin !== undefined ? THREE.DoubleSide : THREE.FrontSide };
    if (m.rk === 'cut') o.alphaToCoverage = true;
    if (mirrored) { D.MIRRORED = 1; Object.assign(o, { side: m.thin !== undefined ? THREE.DoubleSide : THREE.BackSide, depthWrite: false, alphaToCoverage: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); }
    return new THREE.ShaderMaterial(o);
  }
  return { has, load, make, ahead, card, press, kit: { able, address, unpack, texture, words, bytes, indices } };
}
if (typeof module !== 'undefined') module.exports = ChacklateRooms;
