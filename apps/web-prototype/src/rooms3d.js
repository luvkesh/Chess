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
    else if (press) out.p = await press.run(bmp, { srgb: d.kind === 'colour', bands: d.kind === 'two', levels: d.levels, skip: d.levels === 1 ? 0 : cutBy });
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
  function texture(pic) {
    const d = pic.d; let t;
    if (pic.p) { t = new THREE.CompressedTexture(pic.p.levels, pic.p.width, pic.p.height, formatOf(pic.p)); t.onUpdate = dropData(t); }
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
  // how clearly the water shows a thing again: least from above, broken into lines by its ripples, fading with the depth
  const WET = `float wet(vec3 V) {
      float w = 0.5 + 0.5 * sin(vW.y * 5.0 + sin(vW.x * 0.9 + uTime * 0.7) * 1.4 + uTime * 1.3) * sin(vW.y * 11.0 - uTime * 0.9 + vW.x * 0.4);
      return (0.10 + 0.75 * pow(1.0 - abs(V.y), uShine + 0.4)) * mix(0.55, 1.0, w) * smoothstep(uReach, 2.0, uWater - vW.y);
    }`;
  const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
  const NOISE = `float h1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }`;
  // Light and colour come from the corners as `centroid`: at a sliver's edge the middle of the pixel lies outside
  // it, and a value carried on that far can grow to a thousandfold, which the bloom makes into a flash.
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
    uniform vec3 uBMin, uBMax, uProbe, uSheen, uGlow; uniform float uReach, uShine, uMetal, uRough, uNk, uGloss, uHl, uCoat, uThin, uOpen, uLk, uEk, uLods, uFlick, uTime, uEnvOn, uHaze, uWater; uniform vec4 uFlash; uniform vec3 uFlashC;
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
    #ifdef MIRRORED
      ${WET}
    #endif
    #ifdef CAUSTIC
      // Sunlight that the pool's ripples gather into a net: under the water it lies on all the light reaches, above
      // it the water throws it back onto walls and ceilings. uSunk: how soon clear water swallows red, green and
      // blue, uDeep: its own colour, uBack: the light it throws back, uPool: where it lies.
      uniform sampler2D tK, tW; uniform vec4 uPool; uniform vec3 uSunK, uSunk, uDeep, uBack;
      float net(vec2 p, float t) { return min(TWO(texture2D(tK, p * 0.052 + t * vec2(0.0125, 0.0072))).x, TWO(texture2D(tK, p.yx * 0.063 - t * vec2(0.0084, 0.0106))).y); }
    #endif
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
      vec2 uv = vUv;
      #ifdef CAUSTIC
        // what lies in the water is seen where its ripples put it
        float down = uWater - vW.y; vec2 way = uSunK.xz / uSunK.y;
        if (down > 0.0) uv += (TWO(texture2D(tW, (vW.xz + V.xz / max(V.y, 0.2) * down) * 0.055 + uTime * vec2(0.013, 0.017))) - 0.5) * 0.055 * min(1.0, down * 0.4);
      #endif
      float r = uRough, m = uMetal, shade = vT.a, cut = 1.0;
      #ifdef RMAP
        vec2 rm = TWO(texture2D(tR, uv)); r *= rm.x;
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
        c *= texture2D(tC, uv).rgb;
      #endif
      vec3 n = N;
      #ifdef NMAP
        vec2 nx = (TWO(texture2D(tN, uv)) * 2.0 - 1.0) * vec2(uNk, -uNk);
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
      #ifdef CAUSTIC
        if (down > 0.0) E *= mix(1.0, 0.45 + 2.9 * net(vW.xz + way * min(down, 12.0) * 0.45, uTime), smoothstep(0.0, 1.5, down));
        else {
          vec2 q = vW.xz - way * down, o = min(q - uPool.xz, uPool.yw - q); float k = net(q * 0.62, uTime * 1.3);
          E += uBack * smoothstep(0.0, 4.0, min(o.x, o.y)) * max(dot(N, vec3(uSunK.x, -uSunK.y, uSunK.z)), 0.0) * (0.25 + 17.0 * k * k);
        }
      #endif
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
      // a flash on the table (lightning, a ball of fire) lights the room for as long as it lasts
      if (uFlashC.x + uFlashC.y + uFlashC.z > 0.0) {
        vec3 fl = uFlash.xyz - vW; float fq = dot(fl, fl); fl *= inversesqrt(fq + 0.01); float fx = 2.0 / max(r2, 0.006), fh = pow(max(dot(n, normalize(V + fl)), 0.0), fx) * (fx + 2.0) * 0.04;
        col += uFlashC / (1.0 + uFlash.w * fq) * (c * (1.0 - m) * (0.25 + 0.75 * max(dot(n, fl), 0.0)) * shade * 0.31831 + kS * min(fh, 6.0) * smoothstep(0.08, 0.3, r) * max(dot(n, fl), 0.0));   // a mirror shows a flash as itself, not as a haze of light
      }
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
      #ifdef CAUSTIC
        if (down > 0.0) col = mix(uDeep, c * E * lit * 0.31831, exp(-uSunk * (down + down / sqrt(1.0 - 0.565 * (1.0 - V.y * V.y)))));
      #endif
      #ifdef MIRRORED
        cut = wet(V);
      #endif
      gl_FragColor = vec4(col, cut);${END}
    }`;
  // (`stain`: glass of the colours its corners have, as from Murano)
  const FRAG_CRYSTAL = `uniform samplerCube tE; uniform float uEk, uEnvOn, uSplit; varying vec3 vN, vW; centroid varying vec3 vE; centroid varying vec4 vT; ${OPENED}
    void main() {
      vec3 V = normalize(cameraPosition - vW), n = normalize(vN); if (dot(n, V) < 0.0) n = -n;
      // what it lets through is split a little into its colours, as cut glass does
      vec3 a = opened(textureLod(tE, reflect(-V, n), 0.0).rgb, uEk), b = vec3(opened(textureLod(tE, refract(-V, n, 0.66 + uSplit), 0.0).rgb, uEk).r, opened(textureLod(tE, refract(-V, n, 0.66), 0.0).rgb, uEk).g, opened(textureLod(tE, refract(-V, n, 0.66 - uSplit), 0.0).rgb, uEk).b);
      float f = 0.08 + 0.92 * pow(1.0 - max(dot(n, V), 0.0), 4.0);
      #ifdef STAIN
        vec3 c = mix(b * vT.rgb, a * 1.5, f) + min(vE, vec3(9.0)) * vT.rgb * 0.075;
      #else
        vec3 c = mix(b * 0.80, a * 1.5, f) + min(vE, vec3(9.0)) * 0.022;
      #endif
      vec3 h = normalize(V + normalize(vec3(0.3, 0.8, 0.52)));
      #ifdef STAIN
        c += vec3(1.0, 0.86, 0.66) * pow(max(0.0, dot(n, h)), 220.0) * 2.6;
      #else
        c += vec3(1.0, 0.86, 0.66) * pow(max(0.0, dot(n, h)), 60.0) * 3.5;
      #endif
      gl_FragColor = vec4(c, 1.0);${END}
    }`;
  // window glass: only what it mirrors, laid over the view. Coloured glass (`stained`) also shines with its picture `c`, and
  // the red of its picture `r` says how much of what is behind it comes through
  const FRAG_PANE = `
    #ifdef ASTC
      #define TWO(t) (t).ra
    #else
      #define TWO(t) (t).rg
    #endif
    uniform samplerCube tE; uniform sampler2D tC, tR; uniform vec3 uBMin, uBMax, uProbe, uGlow, uFrost; uniform float uEk; varying vec2 vUv; varying vec3 vN, vW; ${OPENED}
    void main() {
      vec3 V = normalize(cameraPosition - vW), n = normalize(vN), d = reflect(-V, n), k = (mix(uBMin, uBMax, step(vec3(0.0), d)) - vW) / (d + vec3(1e-5));
      float f = 0.06 + 0.94 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
      gl_FragColor = vec4(opened(textureLod(tE, vW + d * max(0.0, min(k.x, min(k.y, k.z))) - uProbe, 1.0).rgb, uEk) * f * uGlow, 1.0);
      #ifdef FROST
        gl_FragColor.rgb += texture2D(tC, vUv).rgb * uFrost;
      #endif
      ${END}
      #ifdef STAINED
        gl_FragColor.a = TWO(texture2D(tR, vUv)).x;
      #endif
    }`;
  // a view hung outside a window, the paper of a lamp: its own light, nothing falls on it
  const FRAG_VIEW = `uniform sampler2D tC; uniform vec3 uGlow; varying vec2 vUv;
    #ifdef MIRRORED
      uniform float uTime, uWater, uReach, uShine; varying vec3 vW; ${WET}
    #endif
    void main() {
      float a = 1.0;
      #ifdef MIRRORED
        a = wet(normalize(cameraPosition - vW));
      #endif
      gl_FragColor = vec4(texture2D(tC, vUv).rgb * uGlow, a);${END}
    }`;
  // mist, smoke, a shaft of light: a sheet of its own colour (tint times glow), as dense as the red of its picture and the
  // shade of its corners say. uThick 1 hides what is behind it, 0 only adds light. It gives way before the eye
  const FRAG_VEIL = `uniform sampler2D tR; uniform vec3 uGlow; uniform float uThick; varying vec2 vUv; varying vec3 vW; centroid varying vec4 vT;
    void main() {
      gl_FragColor = vec4(vT.rgb * uGlow, 1.0);${END}
      float m = texture2D(tR, vUv).r * vT.a * smoothstep(1.5, 9.0, distance(cameraPosition, vW));
      #ifdef LIT
        #ifdef ASTC
          gl_FragColor.rgb *= 0.62 + 0.38 * texture2D(tR, vUv).a;
        #else
          gl_FragColor.rgb *= 0.62 + 0.38 * texture2D(tR, vUv).g;
        #endif
      #endif
      gl_FragColor = vec4(gl_FragColor.rgb * m, 1.0 - m * uThick);
    }`;
  // The open air. The sky is one picture all round (its foot a little below the horizon). What stands far
  // off lies on sheets in front of it, each a picture of what is seen from uEye between two bearings and two
  // heights, in degrees: uF. A picture may be finer in its middle than at its sides: `bent`, by its uWarp.
  // tA says where a sheet covers what is behind it, in one of its two colours (uPick).
  const FAR = `uniform sampler2D tS; uniform vec3 uEye, uSun; uniform vec4 uSky;
    vec2 bearing(vec3 d) { return vec2(atan(d.x, -d.z), atan(d.y, length(d.xz))) * 57.29578; }
    float bent(float u, float k) { return k > 0.0 ? asinh(u * sinh(k)) / k : u; }
    vec2 onSheet(vec2 a, vec4 f, float k) { return vec2(bent((2.0 * a.x - f.x - f.y) / (f.y - f.x), k) * 0.5 + 0.5, (f.w - a.y) / (f.w - f.z)); }
    vec2 onSky(vec3 d) { vec2 a = bearing(d); return vec2(bent(a.x / 180.0, uSky.z) * 0.5 + 0.5, 1.0 - pow(clamp((a.y - uSky.x) / (90.0 - uSky.x), 0.0, 1.0), 1.0 / uSky.y)); }
    vec3 skyAt(vec3 d) { return textureLod(tS, onSky(d), 0.0).rgb * uSky.w; }
    #ifdef ASTC
      #define TWO(t) (t).ra
    #else
      #define TWO(t) (t).rg
    #endif`;
  const SKY_V = 'varying vec3 vD; void main() { vec4 h = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0); vD = transpose(mat3(viewMatrix)) * (h.xyz / h.w); gl_Position = vec4(position.xy, 0.999999, 1.0); }';
  // one dot of the sky's picture covers several of the screen: rounded between its dots, no grid shows in the clouds
  const SKY_F = `varying vec3 vD; uniform vec3 uHalo; ${FAR}
    vec3 rounded(vec2 at) {
      vec2 z = vec2(textureSize(tS, 0)), p = at * z - 0.5, f = fract(p), e = 1.0 - f, w0 = e * e * e / 6.0, w1 = 2.0 / 3.0 - f * f * (1.0 - f * 0.5), w3 = f * f * f / 6.0, g = w0 + w1, h = 1.0 - g; p -= f;
      vec2 a = (p - 0.5 + w1 / g) / z, b = (p + 1.5 + w3 / h) / z;
      return mix(mix(textureLod(tS, b, 0.0).rgb, textureLod(tS, vec2(a.x, b.y), 0.0).rgb, g.x), mix(textureLod(tS, vec2(b.x, a.y), 0.0).rgb, textureLod(tS, a, 0.0).rgb, g.x), g.y);
    }
    void main() {
      vec3 d = normalize(vD), c = rounded(onSky(d)) * uSky.w; float s = max(dot(d, uSun), 0.0);
      gl_FragColor = vec4(c + uHalo * (smoothstep(0.99987, 0.99993, s) * 9.0 + pow(s, 4000.0) * 5.0 + pow(s, 500.0) * 1.1 + pow(s, 40.0) * 0.20) * uSky.w * 0.4, 1.0);${END}
    }`;
  // The night. The moon with its seas: a card on the sky, `size` degrees from its middle to its rim. Stars: points that
  // twinkle, fewer near the horizon and none where the sky is bright with cloud or moon.
  const MOON_V = 'uniform vec3 uMoon; uniform float uSize; varying vec2 u; void main() { u = position.xy * 10.0; vec3 s = normalize(vec3(-uMoon.z, 0.0, uMoon.x)), t = cross(s, uMoon); vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * (uMoon + (s * u.x + t * u.y) * uSize), 1.0); gl_Position = vec4(p.xy, p.w * 0.999998, p.w); }';
  const MOON_F = `uniform vec3 uLight, uPhase; varying vec2 u; ${NOISE}
    float sea(vec2 p, float x, float y, float a, float b) { vec2 d = (p - vec2(x, y)) / vec2(a, b); return smoothstep(1.25, 0.55, length(d)); }
    void main() {
      float r = length(u); vec2 p = u + (vec2(ns(u * 7.0), ns(u * 7.0 + 9.0)) - 0.5) * 0.16;
      float s = 1.0 - (1.0 - sea(p, -0.27, 0.50, 0.31, 0.27)) * (1.0 - sea(p, 0.26, 0.42, 0.20, 0.18)) * (1.0 - sea(p, 0.42, 0.13, 0.25, 0.19)) * (1.0 - sea(p, 0.77, 0.28, 0.08, 0.13)) * (1.0 - sea(p, 0.64, -0.12, 0.13, 0.19)) * (1.0 - sea(p, 0.50, -0.27, 0.10, 0.10)) * (1.0 - sea(p, -0.62, 0.20, 0.26, 0.42)) * (1.0 - sea(p, -0.56, -0.38, 0.12, 0.13)) * (1.0 - sea(p, -0.22, -0.36, 0.24, 0.17)) * (1.0 - 0.6 * sea(p, 0.02, 0.80, 0.42, 0.07));
      float a = atan(u.y + 0.68, u.x + 0.12), d = length(u - vec2(-0.12, -0.68)), rays = smoothstep(0.62, 0.05, d) * (0.5 + 0.5 * sin(a * 9.0 + 2.0 * sin(a * 4.0))) + smoothstep(0.09, 0.04, d) * 0.6;
      float face = (0.86 + 0.20 * ns(u * 13.0) - 0.40 * s * (0.8 + 0.4 * ns(u * 9.0 + 4.0)) + 0.16 * rays * (1.0 - s)) * mix(0.80, 1.0, sqrt(max(0.0, 1.0 - r * r)));
      float lit = 1.0, glow = (0.30 * exp(-(r - 1.0) * 1.5) + 0.075 * exp(-(r - 1.0) * 0.42)) * smoothstep(10.0, 5.0, r);
      #ifdef PHASE
        lit = smoothstep(-0.02, 0.16, dot(vec3(u, sqrt(max(0.0, 1.0 - r * r))), uPhase)); glow *= 0.30; face = mix(0.11, face * 1.25, lit);
      #endif
      gl_FragColor = vec4(uLight * mix(face, glow, smoothstep(0.985, 1.015, r)), smoothstep(1.015, 0.985, r) * lit);${END}
    }`;
  const STARS_V = `attribute vec4 at; uniform float uTime, uDot, uCheer; uniform vec3 uMoon; varying vec3 vC; ${FAR}
    void main() {
      float m = at.w, b = (0.10 + 1.5 * pow(fract(m * 7.31), 7.0)) * (1.0 + 1.3 * uCheer), veil = dot(skyAt(at.xyz), vec3(0.3, 0.5, 0.2));
      vC = mix(vec3(0.72, 0.84, 1.15), vec3(1.15, 0.92, 0.70), fract(m * 37.7)) * b * (0.80 + 0.20 * sin(uTime * (1.2 + 2.2 * fract(m * 91.7)) + m * 400.0)) * (1.0 - smoothstep(0.05, 0.17, veil)) * smoothstep(0.03, 0.30, at.y) * smoothstep(0.995, 0.93, dot(at.xyz, uMoon));
      vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * at.xyz, 1.0); gl_Position = vec4(p.xy, p.w * 0.999998, p.w); gl_PointSize = uDot * (1.5 + 1.5 * smoothstep(0.2, 1.2, b));
    }`;
  const STARS_F = `varying vec3 vC; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; gl_FragColor = vec4(vC * exp(-dot(q, q) * 3.2), 1.0);${END} }`;
  // Searchlights, each a long triangle turned to the eye: it starts at `from`, looks along `aim` (bearing, height, radians a
  // second, where in its swing it starts) and swings by `sway` (bearing, height, speed), brightest when it comes our way.
  const BEAM_V = `attribute vec3 from, sway, shape, light; attribute vec4 aim; uniform float uTime; centroid varying vec2 u; varying vec3 vC;
    void main() {
      u = vec2(position.x * 2.0, position.y); float a = aim.x + uTime * aim.z + sway.x * sin(uTime * sway.z + aim.w), e = aim.y + sway.y * sin(uTime * sway.z * 0.73 + aim.w * 2.0);
      vec3 D = vec3(sin(a) * cos(e), sin(e), -cos(a) * cos(e)), P = from + D * shape.x * u.y, W = cross(D, P - cameraPosition);
      vC = light * (0.7 + 1.3 * smoothstep(0.3, 1.0, dot(D, normalize(cameraPosition - from))));
      vec4 p = projectionMatrix * viewMatrix * vec4(P + W / max(length(W), 1e-2) * position.x * mix(shape.y, shape.z, u.y), 1.0); gl_Position = vec4(p.xy, p.w * 0.999998, p.w);
    }`;
  const BEAM_F = `centroid varying vec2 u; varying vec3 vC; void main() { float f = 1.0 - u.x * u.x; gl_FragColor = vec4(vC * f * f * pow(1.0 - u.y, 1.6) * (0.55 + 0.45 * exp(-u.y * 9.0)), 1.0);${END} }`;
  // Fountains lit from below, their colours changing slowly: ribbons along the way of the water, from `from` over `rise` to `to`
  const JET_V = `attribute vec3 from, to; attribute vec4 way; centroid varying vec2 u; varying vec2 vS;
    void main() {
      u = vec2(position.x * 2.0, position.y); vS = way.zw; float t = u.y; vec3 P = mix(from, to, t); P.y += 4.0 * way.x * t * (1.0 - t);
      vec3 D = to - from; D.y += 4.0 * way.x * (1.0 - 2.0 * t); vec3 W = cross(D, P - cameraPosition); P += W / max(length(W), 1e-3) * position.x * way.y * (0.45 + 0.55 * t);
      vec4 p = projectionMatrix * viewMatrix * vec4(P, 1.0); gl_Position = p;
    }`;
  const JET_F = `uniform float uTime; uniform vec3 uHue[4]; centroid varying vec2 u; varying vec2 vS; ${NOISE}
    void main() {
      float k = fract(uTime / 44.0 + vS.y) * 4.0, f = smoothstep(0.70, 1.0, fract(k)); vec3 c = k < 1.0 ? mix(uHue[0], uHue[1], f) : k < 2.0 ? mix(uHue[1], uHue[2], f) : k < 3.0 ? mix(uHue[2], uHue[3], f) : mix(uHue[3], uHue[0], f);
      float w = 0.35 + 0.65 * ns(vec2(u.x * 2.6 + vS.x * 31.0, u.y * 9.0 - uTime * 2.3 + vS.x * 17.0)) * (0.6 + 0.8 * ns(vec2(u.x * 7.0 + vS.x * 11.0, u.y * 26.0 - uTime * 6.1))), a = 1.0 - u.x * u.x;
      gl_FragColor = vec4(mix(vec3(1.0), c, 0.45 + 0.55 * smoothstep(0.0, 0.5, u.y)) * c * w * a * smoothstep(0.0, 0.05, u.y) * smoothstep(1.0, 0.72, u.y) * 0.9, 1.0);${END}
    }`;
  const PLAIN_V = 'varying vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
  const SHEET_F = `varying vec3 vW; uniform sampler2D tF, tA; uniform vec4 uF, uA, uPick; uniform float uWarp; ${FAR}
    void main() {
      vec2 a = bearing(vW - uEye); a.x -= 360.0 * floor((a.x - (uF.x + uF.y) * 0.5) / 360.0 + 0.5); if (a.y > uA.w) discard; float cover = dot(vec4(TWO(texture2D(tA, onSheet(a, uA, uWarp))), 0.0, 1.0), uPick); if (cover < 0.004) discard;
      gl_FragColor = vec4(texture2D(tF, onSheet(a, uF, uWarp)).rgb * uSky.w, cover);${END}
    }`;
  // the river: it mirrors sky and far bank through its ripples, and shows its own green-brown depth where
  // one looks down into it
  const WATER_F = `varying vec3 vW; uniform sampler2D tN, tF0, tF1, tA0, tA1; uniform vec4 uF0, uF1, uA0, uA1, uPick0, uPick1; uniform float uTime, uShore, uWarp0, uWarp1, uAway, uCalm, uGrain, uLevel, uEnd, uShine; uniform vec3 uDeep, uGlitter, uWalls; vec3 at; float open; ${FAR}
    vec3 mirrored(vec3 d) {
      #ifdef WALLS
        float away = min(abs((d.x > 0.0 ? uWalls.y : uWalls.x) - at.x) / max(abs(d.x), 1e-4), d.z < -1e-4 ? max(at.z - uWalls.z, 0.0) / -d.z : 1e5);
      #else
        float away = uAway;
      #endif
      vec3 c = skyAt(d); vec2 a; float k;
      #ifdef BEYOND
        // under the bridge that closes it one sees what stands at its very end
        a = bearing(at + d * max(at.z - uEnd, 0.0) / max(-d.z, 0.02) - uEye); k = dot(vec4(TWO(textureLod(tA1, onSheet(a, uA1, uWarp1), 1.0)), 0.0, 1.0), uPick1); k *= step(d.z, -0.02); c = mix(c, textureLod(tF1, onSheet(a, uF1, uWarp1), 1.0).rgb * uSky.w, k); open = 1.0 - k;
        if (at.z < uWalls.z) return c;
      #endif
      a = bearing(at + d * away - uEye);
      k = dot(vec4(TWO(textureLod(tA1, onSheet(a, uA1, uWarp1), 1.0)), 0.0, 1.0), uPick1); c = mix(c, textureLod(tF1, onSheet(a, uF1, uWarp1), 1.0).rgb * uSky.w, k);
      #ifdef BEYOND
        open *= 1.0 - k;
      #endif
      #ifdef ONE
        return c;
      #endif
      a = bearing(at + d * max((uShore - at.z) / min(d.z, -0.02), 0.0) - uEye);
      k = dot(vec4(TWO(textureLod(tA0, onSheet(a, uA0, uWarp0), 1.0)), 0.0, 1.0), uPick0) * step(d.z, -0.02); return mix(c, textureLod(tF0, onSheet(a, uF0, uWarp0), 1.0).rgb * uSky.w, k);
    }
    void main() {
      at = vW; open = 1.0;
      #ifdef BEYOND
        // the strip that stands at the water's far end shows the rest of it, out to the horizon
        if (cameraPosition.y - vW.y < 0.6) discard; at = cameraPosition + (vW - cameraPosition) * (cameraPosition.y - uLevel) / (cameraPosition.y - vW.y);
      #endif
      vec3 toEye = cameraPosition - at; float far = length(toEye); vec3 V = toEye / far; vec2 p = at.xz * uGrain; float t = uTime;
      vec2 s = (TWO(texture2D(tN, p * vec2(0.021, 0.034) + t * vec2(0.0040, 0.0065))) - 0.5) * 1.1 + (TWO(texture2D(tN, p.yx * vec2(0.071, 0.052) + t * vec2(-0.011, 0.0060))) - 0.5) * 0.8 + (TWO(texture2D(tN, p * 0.19 + t * vec2(0.021, -0.017))) - 0.5) * 0.5;
      #ifdef BEYOND
        s += (TWO(texture2D(tN, at.xz * vec2(0.0065, 0.0021) + t * vec2(0.0021, 0.0013))) - 0.5) * 1.5 * smoothstep(220.0, 620.0, far);
      #endif
      s *= uCalm; vec3 n = normalize(vec3(s.x * 0.11, 1.0, s.y * 0.17)), r = reflect(-V, n); r.y = abs(r.y) + 0.004;
      float f = 0.02 + 0.98 * pow(1.0 - clamp(dot(n, V), 0.0, 1.0), uShine), spread = (0.05 + 0.5 * clamp(V.y, 0.0, 1.0)) * uCalm;
      // too small to be drawn, the ripples of the far water still pull what it mirrors up and down
      vec3 c = mirrored(normalize(r)) * 0.44; float sun = 0.10 + 0.90 * open; c += mirrored(normalize(r + vec3(0.0, spread * 0.45 * r.y + 0.012 * uCalm, 0.0))) * 0.33 + mirrored(normalize(r + vec3(0.0, spread * 1.6 * r.y + 0.035 * uCalm, 0.0))) * 0.23;
      vec3 spark = uGlitter * sun * (pow(max(dot(normalize(r), uSun), 0.0), 420.0) * 3.0 + pow(max(dot(normalize(r), uSun), 0.0), 40.0) * 0.05); f = clamp(f, 0.0, 0.92);
      #ifdef CLEAR
        // what lies in it is drawn already, in the water's colour (FRAG, CAUSTIC); this only mirrors
        gl_FragColor = vec4(c * vec3(0.93, 0.95, 0.94) + spark / max(f, 0.04), f);
      #else
        gl_FragColor = vec4(mix(uDeep * (1.0 + 0.6 * s.y), c * vec3(0.93, 0.95, 0.94), f) + spark, 1.0);
      #endif${END}
    }`;
  // Neon and lamps on a far view's signs: a second picture says how far on in its round each spot is (red) and which round
  // it is (green): none; bulbs that chase one another; tubes written on one after another, then dark for a moment; two
  // pictures in turn. A strip with news rolls past, lamp by lamp. Nothing goes on and off more than twice a second.
  const NEON_V = 'attribute vec3 at; varying vec3 vT; void main() { vT = at; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
  const NEON_F = `uniform sampler2D tC, tM; uniform float uTime, uGlow, uCap; varying vec3 vT;
    #ifdef ASTC
      #define TWO(t) (t).ra
    #else
      #define TWO(t) (t).rg
    #endif
    void main() {
      float t = uTime, on = 1.0, roll = abs(vT.z) > 0.0 ? floor(t * 12.0) * vT.z : 0.0; vec2 q = vec2(vT.z == 0.0 ? vT.x : fract(vT.x + roll), vT.y), m = TWO(textureLod(tM, q, 0.0));
      if (m.y > 0.83) on = 1.0 - step(0.5, fract(t / 3.2 - m.x + 0.001)) * 0.96;
      else if (m.y > 0.5) { float k = fract((t + 3.0) / 9.0); on = 0.05 + 0.95 * smoothstep(m.x - 0.015, m.x + 0.015, k * 2.1 - 0.04) * (1.0 - smoothstep(0.94, 0.97, k)); }
      else if (m.y > 0.17) { float k = fract(t * 1.25 - m.x); on = 0.16 + 0.84 * smoothstep(0.0, 0.10, k) * (1.0 - smoothstep(0.60, 0.72, k)); }
      gl_FragColor = vec4(textureGrad(tC, q, dFdx(vT.xy), dFdy(vT.xy)).rgb * uGlow * on * uCap, 1.0);${END}
    }`;
  // small pictures that move in a far view, their colours already times their cover (red of the second picture): an airship
  // that crosses the sky, and cars in the lanes of a street
  const SHIP_V = `attribute vec4 way, gait, cell; uniform vec3 uEye; uniform float uTime; varying vec2 vT;
    void main() {
      float q = fract(uTime / gait.z + gait.w), h = gait.x * gait.y; vec2 a = mix(way.xy, way.zw, q) + vec2(position.x * gait.x, (position.y - 0.5) * h + sin(uTime * 0.31 + gait.w * 20.0) * 0.12), r = radians(a);
      vT = cell.xy + vec2((way.z < way.x ? -position.x : position.x) + 0.5, 1.0 - position.y) * cell.zw; gl_Position = projectionMatrix * viewMatrix * vec4(uEye + vec3(sin(r.x) * cos(r.y), sin(r.y), -cos(r.x) * cos(r.y)) * 575.0, 1.0);
    }`;
  const CAR_V = `attribute vec4 lane, cell; attribute vec3 gait; uniform vec3 uEye; uniform vec4 uRoad; uniform float uTime; varying vec2 vT; varying float vK; varying vec2 vR;
    void main() {
      float q = fract(uTime / gait.x + gait.y), z = mix(lane.z, lane.w, q); vec3 r = vec3(mix(lane.x, lane.y, smoothstep(uRoad.x, uRoad.y, z)), uRoad.z, z) - uEye; float k = min(1.0, (uRoad.w - uEye.z) / r.z), s = gait.z * k; r *= k;
      vec2 d = normalize(r.xz); vK = smoothstep(0.0, 0.03, q) * smoothstep(1.0, 0.98, q); vR = r.xz; vT = cell.xy + vec2(position.x + 0.5, 1.0 - position.y) * cell.zw;
      gl_Position = projectionMatrix * viewMatrix * vec4(uEye + r + vec3(-d.y * position.x * s, (position.y - 0.34) * s, d.x * position.x * s), 1.0);
    }`;
  const SMALL_F = `uniform sampler2D tC, tM; uniform float uGlow; varying vec2 vT;
    #ifdef ASTC
      #define TWO(t) (t).ra
    #else
      #define TWO(t) (t).rg
    #endif
    #ifdef ROAD
      uniform float uGate; varying float vK; varying vec2 vR;
    #endif
    void main() {
      float k = 1.0;
      #ifdef ROAD
        if (abs(vR.x) < -vR.y * uGate) discard; k = vK;      // behind the tower the street runs round
      #endif
      gl_FragColor = vec4(texture2D(tC, vT).rgb * uGlow, TWO(texture2D(tM, vT)).x) * k;${END}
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
  // halos round lamps: [x, y, z, how far they reach, r, g, b]
  const HALO_V = 'attribute vec4 at; attribute vec3 tint; varying vec2 u; varying vec3 vC; void main() { u = position.xy * 2.0; vC = tint; vec4 c = viewMatrix * vec4(at.xyz, 1.0); c.xy += u * at.w; gl_Position = projectionMatrix * c; }';
  const HALO_F = `uniform float uCap; varying vec2 u; varying vec3 vC; void main() { float f = max(0.0, 1.0 - length(u)); gl_FragColor = vec4(vC * f * f * f * uCap, 1.0);${END} }`;
  // snow that falls in a box outside the windows: { box: [x0, x1, y0, y1, z0, z1], n, size, fall (units a second), wind: [x, z], light };
  // `petals`: a cherry's petals, each turning over as it comes down
  const SNOW_V = `attribute vec4 at; uniform vec3 uLo, uSpan, uWind; uniform float uTime, uSize; varying vec2 u; varying float vK, vS;
    void main() {
      vS = 1.0; u = position.xy * 2.0; vec3 q = fract(at.xyz + (uWind * uTime * vec3(1.0, 0.65 + 0.7 * at.w, 1.0) + vec3(sin(uTime * (0.5 + at.w) + at.w * 40.0), 0.0, cos(uTime * (0.4 + at.w) + at.w * 70.0)) * 0.7) / uSpan), e = min(q, 1.0 - q);
      vK = smoothstep(0.0, 0.08, min(e.x, min(e.y, e.z))) * (0.45 + 0.55 * at.w);
      #ifdef PETALS
        float a = uTime * (0.9 + 1.7 * at.w) + at.w * 91.0, b = uTime * (0.6 + 1.3 * at.x) + at.y * 77.0; vec3 r = normalize(vec3(cos(a) * cos(b), 0.75 * sin(b), sin(a) * cos(b))), n = normalize(vec3(sin(b) * 0.6, cos(a) + 0.35, cos(b))), f = normalize(cross(r, n));
        vec3 w = uLo + q * uSpan; float far = distance(w, cameraPosition); w += (r * position.x + f * position.y) * uSize * (0.75 + 0.5 * at.w) * max(1.0, far / 34.0); vS = 0.55 + 0.45 * abs(n.y); vK = smoothstep(0.0, 0.03, min(e.x, min(e.y, e.z))) * smoothstep(3.0, 7.0, far); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      #else
        vec4 c = viewMatrix * vec4(uLo + q * uSpan, 1.0); vK *= smoothstep(8.0, 16.0, -c.z); c.xy += position.xy * uSize * (0.6 + 0.8 * at.w) * max(1.0, -c.z / 60.0); gl_Position = projectionMatrix * c;      // none so near that it lies on the board as a white dot
      #endif
    }`;
  const SNOW_F = `uniform vec3 uLight; varying vec2 u; varying float vK, vS;
    void main() {
      #ifdef PETALS
        float w = 0.66 * sqrt(max(0.0, 1.0 - u.y * u.y)) * (0.86 + 0.34 * u.y), f = smoothstep(w, w - 0.16, abs(u.x)) * smoothstep(0.80 + 0.55 * abs(u.x), 0.70 + 0.55 * abs(u.x), u.y); if (f < 0.02) discard;
        gl_FragColor = vec4(uLight * mix(vec3(0.94, 0.56, 0.66), vec3(1.0), smoothstep(-1.0, 0.1, u.y)) * vS * f, f) * vK;${END}
      #else
        float f = max(0.0, 1.0 - dot(u, u)); f *= vK; gl_FragColor = vec4(uLight * f, f * 0.8);${END}
      #endif
    }`;
  // candle flames: one square each, always facing the eye
  // (MIRRORED: upside down in the water below, put where the look at it meets the water, so that the shore hides it rightly)
  const FLAME_V = `attribute vec4 at; attribute float big; uniform vec2 uSize; varying vec2 u; varying float s;
    #ifdef MIRRORED
      uniform float uWater, uTime; varying vec3 vQ;
      void main() {
        u = position.xy * vec2(2.0, -2.0); s = at.w; vec4 c = viewMatrix * vec4(at.x + 0.10 * sin(uTime * 1.7 + s * 30.0), 2.0 * uWater - at.y, at.z, 1.0); c.xy += position.xy * uSize * big * vec2(1.0, 1.7);
        vec3 m = transpose(mat3(viewMatrix)) * (c.xyz - viewMatrix[3].xyz); vQ = mix(cameraPosition, m, (cameraPosition.y - uWater) / max(cameraPosition.y - m.y, 1e-3));
        gl_Position = projectionMatrix * viewMatrix * vec4(vQ, 1.0); gl_Position.z -= 2e-4 * gl_Position.w;
      }
    #else
      void main() { u = position.xy * 2.0; s = at.w; vec4 c = viewMatrix * vec4(at.xyz, 1.0); c.xy += position.xy * uSize * big; gl_Position = projectionMatrix * c; }
    #endif`;
  const FLAME_F = `uniform float uTime, uCap, uCheer; varying vec2 u; varying float s;
    #ifdef MIRRORED
      varying vec3 vQ; uniform vec4 uPool;
    #endif
    void main() {
      vec2 p = u * vec2(0.75, 0.95); float y = p.y + 0.14, x = p.x + (sin(uTime * 9.0 + s * 40.0) * 0.012 + sin(uTime * 2.3 + s * 17.0) * 0.010) * smoothstep(0.0, 0.4, y);
      float h = clamp(y / ((0.43 + 0.02 * sin(uTime * 6.1 + s * 23.0)) * (1.0 + 0.5 * uCheer)), 0.0, 1.0), wide = 0.075 * sqrt(max(0.0, 1.0 - h)) * (0.55 + 1.92 * h * (1.0 - h)) * step(0.0, y);
      float e = (1.0 - smoothstep(wide * 0.35, wide + 0.008, abs(x))) * smoothstep(0.97, 0.72, h) * smoothstep(-0.012, 0.004, y);
      vec3 c = mix(vec3(1.0, 0.30, 0.04), vec3(1.0, 0.66, 0.26), smoothstep(0.0, 1.0, e)) * e * mix(0.25, 1.7, smoothstep(0.02, 0.24, h));
      float g = (exp(-dot(p, p) * 9.0) * 0.030 + exp(-dot(p, p) * 60.0) * 0.12) * smoothstep(1.0, 0.4, length(u));
      c = (c + vec3(1.0, 0.45, 0.14) * g * (1.0 + uCheer)) * uCap * (1.0 + 0.35 * uCheer);
      #ifdef MIRRORED
        c *= step(uPool.x, vQ.x) * step(vQ.x, uPool.y) * step(uPool.z, vQ.z) * step(vQ.z, uPool.w) * (0.45 + 0.25 * sin(vQ.z * 3.0 + uTime * 2.0 + vQ.x * 2.0));
      #endif
      gl_FragColor = vec4(c, 1.0);${END}
    }`;
  // a wood fire: curtains of flame one behind another
  const FIRE_V = 'attribute float seed; varying vec2 u; varying float s; void main() { u = uv; s = seed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const FIRE_F = `uniform float uTime, uCap, uCheer; varying vec2 u; varying float s; ${NOISE}
    float fb(vec2 p) { return ns(p) * 0.5 + ns(p * 2.03 + 7.1) * 0.27 + ns(p * 4.1 + 3.3) * 0.15 + ns(p * 8.3) * 0.08; }
    void main() {
      float t = uTime * 1.15, x = (u.x - 0.5) * 2.0, y = u.y;
      vec2 w = vec2(fb(vec2(x * 1.4 + s * 17.0, y * 1.7 - t)), fb(vec2(x * 1.4 + s * 23.0 + 5.2, y * 1.7 - t + 3.7))) - 0.5; x += w.x * (0.22 + 1.1 * y); y += w.y * 0.25 * y;
      float tall = (0.34 + 0.80 * ns(vec2(x * 3.4 + s * 31.0, t * 0.6))) * (1.0 + 0.55 * uCheer), n = fb(vec2(x * 3.8 + s * 9.0, y * 2.5 - t * 1.6)), e = (1.0 - x * x * 1.25) * tall - y + (n - 0.5) * 0.62;
      float f = smoothstep(0.0, 0.26, e) * smoothstep(0.0, 0.06, u.y) * smoothstep(1.0, 0.80, abs(u.x - 0.5) * 2.0) * smoothstep(1.0, 0.86, u.y), core = smoothstep(0.16, 0.62, e) * (1.0 - 0.55 * u.y);
      vec3 c = mix(vec3(0.80, 0.085, 0.004), vec3(1.25, 0.36, 0.035), smoothstep(0.05, 0.8, f)); c = mix(c, vec3(1.45, 0.80, 0.28), core);
      gl_FragColor = vec4(c * f * uCap * (1.0 + 0.4 * uCheer), f * 0.42);${END}
    }`;

  // steam over a hot cup, smoke over a fire: one card that turns to the eye about its own upright; it thins out before an eye that stands in it
  const STEAM_V = `uniform vec2 uSize; varying vec2 u; varying float off;
    void main() { u = uv; vec4 o = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec2 d = cameraPosition.xz - o.xz; off = smoothstep(0.7, 1.7, length(d) / uSize.x); d = normalize(d); gl_Position = projectionMatrix * viewMatrix * vec4(o.xyz + vec3(d.y, 0.0, -d.x) * position.x * uSize.x + vec3(0.0, (position.y + 0.5) * uSize.y, 0.0), 1.0); }`;
  const STEAM_F = `uniform float uTime, uPace; uniform vec4 uInk; varying vec2 u; varying float off; ${NOISE}
    void main() {
      float t = uTime * uPace, y = u.y, x = (u.x - 0.5) * 2.0;
      x += (ns(vec2(y * 2.2 - t * 2.1, 3.7)) - 0.5) * 1.5 * y + (ns(vec2(y * 5.0 - t * 4.0, 9.1)) - 0.5) * 0.5 * y;
      float wide = 0.16 + 0.36 * y, body = exp(-x * x / (wide * wide)), wisp = ns(vec2(x * 2.6 + 4.0, y * 3.2 - t * 5.0)) * 0.6 + ns(vec2(x * 6.0, y * 6.5 - t * 9.0)) * 0.4;
      float a = body * smoothstep(0.28, 0.78, wisp) * smoothstep(0.0, 0.10, y) * smoothstep(1.0, 0.35, y) * smoothstep(1.0, 0.8, abs(u.x - 0.5) * 2.0) * off;
      gl_FragColor = vec4(uInk.rgb * a, uInk.a * a);${END}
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
      uFlash: { value: new THREE.Vector4(0, 0, 0, 1) }, uFlashC: { value: new THREE.Vector3() }, uCheer: { value: 0 },
      uTop: { value: L.tableY }, uOn: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
    };
    const sidesOf = [], underOf = [], ball = new THREE.Sphere(), spot = new THREE.Vector3(), sight = new THREE.Frustum(), across = new THREE.Matrix4(), TABLE = 9;   // half the table, and a little
    const add = (mesh, part, order) => { mesh.renderOrder = order || 0; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); partOf(part).add(mesh); return mesh; };

    // the open air: sky, far bank and river, drawn after all that stands before them
    function outside(F) {
      const V4 = (a) => new THREE.Vector4(...a), u = Object.assign({ tS: { value: tex['sky-c'] }, uEye: { value: V3(F.eye) }, uSun: { value: V3(F.sun) }, uSky: { value: V4([F.low, F.bend, F.warp || 0, F.glow]) }, uHalo: { value: V3(F.halo || [1, 0.72, 0.38]) } }, U);
      const D = press && press.kind === 'astc' ? { ASTC: 1 } : {}, tan = (x) => Math.tan(x * Math.PI / 180);
      const far = (ge, v, f, order, o, more) => { const mt = new THREE.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, u, more), defines: D, vertexShader: v, fragmentShader: f }, o)), me = new THREE.Mesh(ge, mt); me.frustumCulled = false; add(me, '', order); own.push(ge, mt); return me; };
      // blended, and still drawn with the solid things: sparks and smoke in front of them come later
      const over = { side: THREE.DoubleSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
      const patch = (nx, ny, at) => { const ge = new THREE.PlaneGeometry(1, 1, nx, ny), P = ge.attributes.position; for (let i = 0; i < P.count; i++) P.setXYZ(i, ...at(P.getX(i) + 0.5, P.getY(i) + 0.5)); return ge; };
      const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
      far(tri, SKY_V, SKY_F, 3, { depthWrite: false });
      // the night: moon: { az, el, size, light, phase: where its light comes from (right, up, toward us); left out, it is full }, stars: how many
      const compass = (az, el) => { const [a, e] = [az, el].map((x) => x * Math.PI / 180); return V3([Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]); }, moon = { value: F.moon ? compass(F.moon.az, F.moon.el) : V3([0, -1, 0]) };
      if (F.moon) far(new THREE.PlaneGeometry(2, 2), MOON_V, MOON_F, 3.02, { defines: Object.assign({}, D, F.moon.phase ? { PHASE: 1 } : {}), depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, { uMoon: moon, uSize: { value: tan(F.moon.size) }, uLight: { value: V3(F.moon.light) }, uPhase: { value: V3(F.moon.phase || [0, 0, 1]).normalize() } });
      if (F.stars) {
        const ge = new THREE.BufferGeometry(), at = []; let k = 7; const r = () => (k = (k * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < F.stars; i++) { const y = 0.03 + 0.97 * r(), q = r() * Math.PI * 2, c = Math.sqrt(1 - y * y); at.push(Math.sin(q) * c, y, -Math.cos(q) * c, r()); }
        ge.setAttribute('at', new THREE.BufferAttribute(new Float32Array(at), 4)); ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(F.stars * 3), 3));
        const mt = new THREE.ShaderMaterial({ uniforms: Object.assign({}, u, { uMoon: moon, uCheer: U.uCheer, uDot: { value: Math.min(2, window.devicePixelRatio || 1) } }), defines: D, vertexShader: STARS_V, fragmentShader: STARS_F, depthWrite: false, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }), me = new THREE.Points(ge, mt);
        me.frustumCulled = false; add(me, '', 3.04); own.push(ge, mt);
      }
      // many alike, drawn at once: `list` of them, `parts` naming what stands in each
      const many = (nx, ny, list, parts, v, f, order, more, under) => {
        const g0 = patch(nx, ny, (x, y) => [x - 0.5, y, 0]), ge = new THREE.InstancedBufferGeometry(); ge.index = g0.index; ge.setAttribute('position', g0.attributes.position); let k = 0;
        for (const [n, size] of parts) { const at = k; ge.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((b) => b.slice(at, at + size))), size)); k += size; }
        far(ge, v, f, order, { side: THREE.DoubleSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: under || THREE.OneFactor }, Object.assign({ uTime: U.uTime }, more));
      };
      // beams: [from x, y, z, bearing, height, radians a second, phase, swing in bearing, in height, its speed, length, width at the lamp, at the end, r, g, b]
      if (F.beams) many(1, 12, F.beams, [['from', 3], ['aim', 4], ['sway', 3], ['shape', 3], ['light', 3]], BEAM_V, BEAM_F, 3.05);
      // jets: { hues: four colours, list: [from x, y, z, to x, y, z, rise, width, seed, how far along the round of colours] }
      if (F.jets) many(1, 12, F.jets.list, [['from', 3], ['to', 3], ['way', 4]], JET_V, JET_F, 3.55, { uHue: { value: F.jets.hues.map(V3) } });
      // Sheets, the farthest first: { c, a: its pictures, k: which colour of `a` (left out: it hides all behind it),
      // f: [bearing from, to, height from, to] (a pair turned round shows the picture mirrored), af: the same for `a`
      // where it differs, warp, on: [[distance, height], ...] a wall that goes round the eye, or z: a flat one that stands
      // on `foot`; oval: [x, z, half as wide, half as deep], beyond which the rows [distance, height, 1] of `on` are measured;
      // walls: [x left, x right, z at the end], the same with the two sides of a street and what closes it; canal: [x left,
      // x right, z at the end], a trench down its middle, from whose edges rows with a 2 are measured. A fourth number is a
      // part of the way there: [0, height, 2, 0.4] lies four tenths of the way to the trench's edge }.
      // (Giza's pack names its two in an older way.)
      const sheets = F.sheets || [['sand', 1], ['bank', 0]].map(([n, k]) => { const f = ([w, lo, hi]) => [-w, w, lo, hi], [, lo, hi] = F[n]; return Object.assign({ c: n + '-c', a: 'far-r', k, f: f(F[n]), af: f(F.bank) }, k ? { on: [[620, F.eye[1] + 620 * tan(lo)], [620, F.eye[1] + 620 * tan(hi)]] } : { z: F.shore, foot: F.water - 1 }); });
      const worn = (s, n) => ({ ['tF' + n]: { value: tex[s.c] }, ['tA' + n]: { value: tex[s.a || s.c] }, ['uF' + n]: { value: V4(s.f) }, ['uA' + n]: { value: V4(s.af || s.f) }, ['uWarp' + n]: { value: s.warp || 0 }, ['uPick' + n]: { value: V4(s.k === undefined ? [0, 0, 0, 1] : s.k ? [0, 1, 0, 0] : [1, 0, 0, 0]) } });
      const rims = [];
      sheets.forEach((s, i) => {
        const [l, r, , hi] = s.f, n = s.on ? s.on.length - 1 : 1;
        const wall = ([l, r, z]) => (a) => { const dx = Math.sin(a), dz = -Math.cos(a); return Math.min(Math.abs((dx > 0 ? r - F.eye[0] : l - F.eye[0]) / (dx || 1e-4)), dz < -1e-4 ? (z - F.eye[2]) / dz : 1e5); }, bank = s.canal && wall(s.canal);
        const rim = s.walls ? wall(s.walls) : (a) => { const [x, z, w, d] = s.oval, ex = (F.eye[0] - x) / w, ez = (F.eye[2] - z) / d, dx = Math.sin(a) / w, dz = -Math.cos(a) / d, k = dx * dx + dz * dz, b = ex * dx + ez * dz; return (Math.sqrt(b * b - k * (ex * ex + ez * ez - 1)) - b) / k; };
        rims.push(rim);
        const ge = s.on
          ? patch(s.walls ? 96 : 40, n, (x, y) => { const a = (l + (r - l) * x) * Math.PI / 180, p = s.on[Math.round(y * n)], off = p[0] + (p[2] ? (p[2] > 1 ? bank : rim)(a) * (p[3] === undefined ? 1 : p[3]) : 0), d = Math.min(off, 580); return [F.eye[0] + Math.sin(a) * d, F.eye[1] + (p[1] - F.eye[1]) * d / off, F.eye[2] - Math.cos(a) * d]; })   // no farther than the camera sees (640)
          : patch(32, 1, (x, y) => { const X = F.eye[0] + (x * 2 - 1) * (s.wide || 640), d = Math.hypot(X - F.eye[0], s.z - F.eye[2]); return [X, y ? F.eye[1] + d * tan(hi) : s.foot, s.z]; });
        far(ge, PLAIN_V, SHEET_F, 3.1 + 0.4 * i / sheets.length, over, worn(s, ''));
      });
      // neon: { c, m: the sheet of signs, and when each of its spots is lit (NEON_F), glow, on: which of `sheets` they hang
      // on, list: [x, y, z of a sign's middle, width, height, its place on the sheet of signs u, v, wide, high, how much of
      // the sheet it rolls by at each step] }, all of them turned to +z, the farthest first
      const under = THREE.OneMinusSrcAlphaFactor, signs = (n, more) => Object.assign({ tC: { value: tex[n.c] }, tM: { value: tex[n.m] }, uGlow: { value: n.glow }, uCap: U.uCap }, more);
      if (F.neon) {
        const N = F.neon, P = [], T = [], ix = [], nx = 8, ny = 4, rim = rims[N.on || 0], ge = new THREE.BufferGeometry();
        for (const [x, y, z, w, h, a, b, da, db, roll] of N.list) {
          const at = P.length / 3; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const X = x + (i / nx - 0.5) * w - F.eye[0], Y = y + (0.5 - j / ny) * h - F.eye[1], Z = z - F.eye[2], k = Math.min(rim(Math.atan2(X, -Z)), 580) / Math.hypot(X, Z); P.push(F.eye[0] + X * k, F.eye[1] + Y * k, F.eye[2] + Z * k); T.push(a + i / nx * da, b + j / ny * db, roll || 0); }
          for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = at + j * (nx + 1) + i; ix.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); }
        }
        ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); ge.setAttribute('at', new THREE.BufferAttribute(new Float32Array(T), 3)); ge.setIndex(ix);
        far(ge, NEON_V, NEON_F, 3.58, { side: THREE.DoubleSide, depthWrite: false }, signs(N));
      }
      // ships: { c, m, glow, list: [from bearing, height, to bearing, height (they pass behind the sheets), how many degrees
      // long, height to length, seconds, where it starts 0..1, u, v, wide, high] }
      if (F.ships) many(4, 1, F.ships.list, [['way', 4], ['gait', 4], ['cell', 4]], SHIP_V, SMALL_F, 3.07, signs(F.ships), under);
      // traffic: { c, m, glow, road: [z where the lanes begin to swing out, z where they have, the street's height, z beyond
      // which they are painted on the sheet that closes it], gate: what stands at its end, half as wide as it is far off,
      // list: [x beyond the swing, x before it, z from, z to, seconds, where it starts 0..1, size, u, v, wide, high] }
      if (F.traffic) many(1, 1, F.traffic.list, [['lane', 4], ['gait', 3], ['cell', 4]], CAR_V, '#define ROAD\n' + SMALL_F, 3.57, signs(F.traffic, { uRoad: { value: V4(F.traffic.road) }, uGate: { value: F.traffic.gate || 0 } }), under);
      // water, which mirrors the sky and two of the sheets: the last, standing at `shore`, and the one behind it, `away` units
      // off. Or a pool: [x from, to, z from, to]; it mirrors only sheet `mirrors`. calm: how much of the river's waves it has,
      // grain: how much finer they are, beyond: how high a strip stands at its far end for the water that lies farther off than
      // the camera sees, up to `end`
      if (F.deep) {
        const [near, back] = F.pool ? [sheets[F.mirrors || 0], sheets[F.mirrors || 0]] : [sheets[sheets.length - 1], sheets[Math.max(0, sheets.length - 2)]], [x0, x1, z0, z1] = F.pool || [-900, 900, F.shore - 300, F.quay];
        far(patch(1, F.beyond ? 2 : 1, F.beyond ? (x, y) => [x0 + (x1 - x0) * x, F.water + (y > 0.6 ? F.beyond : 0), y < 0.4 ? z1 : z0] : (x, y) => [x0 + (x1 - x0) * x, F.water, z1 + (z0 - z1) * y]), PLAIN_V, (F.pool ? '#define ONE\n' : '') + (F.clear ? '#define CLEAR\n' : '') + (near.walls ? '#define WALLS\n' : '') + (F.beyond ? '#define BEYOND\n' : '') + WATER_F, 2.5, F.clear ? Object.assign({}, over, { depthWrite: true }) : { side: THREE.DoubleSide }, Object.assign({ uLevel: { value: F.water }, uShine: { value: F.shine || 3.6 }, uEnd: { value: F.end || 0 }, uAway: { value: F.away || 600 }, uWalls: { value: V3(near.walls || [0, 0, 0]) }, uCalm: { value: F.calm || 1 }, uGrain: { value: F.grain || 1 }, tN: { value: tex['ripple-n'] }, uShore: { value: F.shore || 0 }, uDeep: { value: V3(F.deep) }, uGlitter: { value: V3(F.glitter) } }, worn(near, '0'), worn(back, '1')));
      }
      for (const b of H.birds || []) {
        const ge = new THREE.InstancedBufferGeometry(), wing = [0, 0, 0.30, 0, 0, -0.22, 0.85, 0, 0.02, 0.85, 0, -0.30, 1.75, 0, -0.42], P = [], ix = [];
        for (const q of [-1, 1]) { const at = P.length / 3; for (let i = 0; i < 15; i += 3) P.push(wing[i] * q, 0.02, wing[i + 2]); ix.push(at, at + 1, at + 3, at, at + 3, at + 2, at + 2, at + 3, at + 4); }
        const at = P.length / 3; P.push(0, 0.02, 0.95, 0.10, 0, 0.1, -0.10, 0, 0.1, 0, 0, -0.75, 0, -0.10, 0.1); ix.push(at, at + 1, at + 2, at + 1, at + 3, at + 2, at, at + 4, at + 1, at, at + 2, at + 4, at + 4, at + 3, at + 1, at + 4, at + 2, at + 3);
        ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P.map((x) => x * b.size)), 3)); ge.setIndex(ix);
        const list = []; for (let i = 0; i < b.n; i++) { const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1); list.push(Math.abs(k) * 3.0 * b.size + (i * 0.71 % 1) * 1.4, (i * 0.37 % 1) * 1.6, k * 2.7 * b.size + (i * 0.53 % 1) * 1.2, i * 0.137 % 1 * 0.2); }
        ge.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(list), 4));
        far(ge, BIRD_V, BIRD_F, 3.6, { side: THREE.DoubleSide }, { uFrom: { value: V3(b.from) }, uGo: { value: V3(b.go) }, uSpan: { value: b.span }, uTint: { value: V3(b.tint) } });
      }
    }
    // things that travel: boats on the river. { part, from, to, time (s, there), at (0..1, where they start), rock, mirror (height of the water that mirrors them), back: to and fro; ring: round a middle, see travel(); swell: the share of the way in which it grows out of nothing and, at the end, goes again; over: it moves in the far picture: nothing painted there hides it }
    const rolls = [], moving = {}; for (const w of H.moves || []) moving[w.part] = w;
    // (`mirrored`: parts that stand still by the water and are seen in it, 'house', or only some of its
    // materials, 'house:brick,plaster', to spare the card; `reach`: how deep down they are)
    const again = (g) => (H.mirrored || []).some((s) => { const [p, m] = s.split(':'); return p === g.part && (!m || m.split(',').includes(g.mat)); });
    if (H.far) { U.uWater = { value: H.far.water }; U.uReach = { value: H.far.reach || 15 }; U.uShine = { value: H.far.shine || 3.6 }; }
    // clear water, and the light it plays with: see `caustic` in material()
    const wetted = H.far && H.far.clear ? { tK: { value: tex['caustic-r'] }, tW: { value: tex['ripple-n'] }, uPool: { value: new THREE.Vector4(...H.far.pool) }, uSunK: { value: V3(H.far.sun) }, uSunk: { value: V3(H.far.clear) }, uDeep: { value: V3(H.far.deep) } } : null;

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
      const me = new THREE.Mesh(ge, material(m, g, tex, m.caustic ? Object.assign({}, U, wetted) : U)); me.name = g.mat;
      add(me, g.part, (moving[g.part] || {}).over ? 3.55 : m.kind === 'veil' ? 3.8 : m.kind === 'view' ? 3 : 2);   // after the board and pieces, which hide some of it
      if (!g.part && !g.pivot) sidesOf.push(me); if (g.part === 'under') underOf.push(me);
      if (g.pivot && !moving[g.part]) { me.position.set(...g.pivot); me.matrixAutoUpdate = true; }
      own.push(ge, me.material); if (m.roll) rolls.push([me.material.uniforms.uUv.value, g.uv[0], m.roll]);      // roll: how many times a second its picture, one turn wide, goes round it
      if ((moving[g.part] || {}).mirror || again(g)) {
        const im = new THREE.Mesh(ge, material(m, g, tex, U, true)), { center: c, radius } = ge.boundingSphere, at = moving[g.part] ? moving[g.part].from : g.pivot || [0, 0, 0];
        im.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, 2 * (H.far.water - at[1]) - c.y, c.z), radius * 1.05);   // where the water shows it, and a little for its bobbing
        add(im, g.part, 2.6); own.push(im.material); if (g.pivot && !moving[g.part]) { im.position.set(...g.pivot); im.matrixAutoUpdate = true; }
      }
    }
    d.geo = null;
    if (H.far) outside(H.far);

    // candles: [x, y, z, the part they stand on, 1 if the pool shows them again, how many times as big as a candle's flame]
    const byPart = {}; for (const f of H.flames || []) (byPart[f[3] || ''] = byPart[f[3] || ''] || []).push(f);
    const flameM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uCap: U.uCap, uCheer: U.uCheer, uSize: { value: new THREE.Vector2(1.2, 1.45) } }, vertexShader: FLAME_V, fragmentShader: FLAME_F });
    const card = new THREE.PlaneGeometry(1, 1); own.push(flameM, card);
    for (const p of Object.keys(byPart)) {
      const ge = new THREE.InstancedBufferGeometry(); ge.index = card.index; ge.setAttribute('position', card.attributes.position);
      const lit = (g3, list) => { g3.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((f, i) => [f[0], f[1] + 0.107 * ((f[5] || 1) - 1), f[2], (i * 0.37) % 1])), 4)); g3.setAttribute('big', new THREE.InstancedBufferAttribute(new Float32Array(list.map((f) => f[5] || 1)), 1)); };
      lit(ge, byPart[p]);
      const me = new THREE.Mesh(ge, flameM); me.frustumCulled = false; add(me, p, 5); reflect.push(me); own.push(ge);
      const wet = H.far && H.far.pool ? byPart[p].filter((f) => f[4]) : []; if (!wet.length) continue;
      const g2 = new THREE.InstancedBufferGeometry(); g2.index = card.index; g2.setAttribute('position', card.attributes.position); lit(g2, wet);
      const mm = flameM.clone(); mm.defines = { MIRRORED: 1 }; Object.assign(mm.uniforms, { uTime: U.uTime, uCheer: U.uCheer, uCap: U.uCap, uWater: U.uWater, uPool: { value: new THREE.Vector4(...H.far.pool) } });
      const im = new THREE.Mesh(g2, mm); im.frustumCulled = false; add(im, p, 2.7); own.push(g2, mm);
    }
    // halos: [x, y, z, reach, r, g, b, the part they belong to]
    const glows = {}; for (const h of H.halos || []) (glows[h[7] || ''] = glows[h[7] || ''] || []).push(h);
    const haloM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uCap: U.uCap }, vertexShader: HALO_V, fragmentShader: HALO_F }); own.push(haloM);
    for (const p of Object.keys(glows)) {
      const ge = new THREE.InstancedBufferGeometry(), l = glows[p];
      ge.index = card.index; ge.setAttribute('position', card.attributes.position); ge.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(l.flatMap((h) => h.slice(0, 4))), 4)); ge.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(l.flatMap((h) => h.slice(4, 7))), 3));
      const me = new THREE.Mesh(ge, haloM); me.frustumCulled = false; add(me, p, 5.2); own.push(ge);
    }
    if (H.snow) {
      const f = H.snow, [x0, x1, y0, y1, z0, z1] = f.box, ge = new THREE.InstancedBufferGeometry(), at = new Float32Array(f.n * 4); for (let i = 0; i < f.n; i++) at.set([i * 0.8191725134 % 1, i * 0.6710436067 % 1, i * 0.5497004779 % 1, i * 0.6180339887 % 1], i * 4);
      ge.index = card.index; ge.setAttribute('position', card.attributes.position); ge.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4));
      const mt = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, defines: f.petals ? { PETALS: 1 } : {}, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: SNOW_V, fragmentShader: SNOW_F, uniforms: { uTime: U.uTime, uLo: { value: V3([x0, y0, z0]) }, uSpan: { value: V3([x1 - x0, y1 - y0, z1 - z0]) }, uWind: { value: V3([f.wind[0], -f.fall, f.wind[1]]) }, uSize: { value: f.size }, uLight: { value: V3(f.light) } } });
      const me = new THREE.Mesh(ge, mt); me.name = 'snow'; me.frustumCulled = false; add(me, '', 3.7); own.push(ge, mt);
    }
    // fires: { at, w, h, n sheets of flame, deep: one behind another over this depth, or round: crossed; a single sheet faces the table, part }.
    // All that stand on one part are one mesh: a great many cost no more than one.
    const fireM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: U.uTime, uCap: U.uCap, uCheer: U.uCheer }, vertexShader: FIRE_V, fragmentShader: FIRE_F }); own.push(fireM);
    const burning = {}; for (const f of H.fires || []) for (let i = 0; i < f.n; i++) (burning[f.part || ''] = burning[f.part || ''] || []).push([f, i]);
    for (const p of Object.keys(burning)) {
      const P = [], T = [], S = [], ix = [];
      burning[p].sort((a, b) => a[1] - b[1]).forEach(([f, i], k) => {
        const [x, y, z] = f.at, s = 1 - 0.08 * ((i * 2) % 3), w = f.w * s / 2, turn = f.round ? i * Math.PI / f.n + 0.2 : f.n === 1 ? Math.atan2(-x, -z) : 0, c = Math.cos(turn) * w, d = -Math.sin(turn) * w, back = f.round || f.n === 1 ? 0 : -i * f.deep / (f.n - 1);
        for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(x + a * c, y + b * f.h * s, z + a * d + back); T.push((a + 1) / 2, b); S.push((x * 0.13 + i * 0.29 + 1) % 1); }
        ix.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
      });
      const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); ge.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(T), 2)); ge.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(S), 1)); ge.setIndex(ix); ge.computeBoundingSphere();
      const me = new THREE.Mesh(ge, fireM); add(me, p, 4); reflect.push(me); own.push(ge);
    }

    // steam: { at, w, h, part, ink: [its light, r, g, b, and how much it hides], pace: how fast it rises }
    if ((H.steam || []).length) {
      const g0 = new THREE.PlaneGeometry(1, 1); own.push(g0);
      for (const f of H.steam) {
        const mt = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: U.uTime, uSize: { value: new THREE.Vector2(f.w, f.h) }, uPace: { value: f.pace || 0.16 }, uInk: { value: new THREE.Vector4(...(f.ink || [0.17, 0.153, 0.133, 0.12])) } }, vertexShader: STEAM_V, fragmentShader: STEAM_F });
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
      for (const [at, u0, k] of rolls) at.z = u0 - t * k % 1;
      for (const w of H.moves || []) {
        const p = parts[w.part]; if (!p) continue;
        if (w.spin || w.swing) {      // round an axis, `time` seconds a turn: spin: { at, axis }; or to and fro: swing: { at, axis, by (radians) }
          const h = w.spin || w.swing, a = (t / w.time + (w.at || 0)) * Math.PI * 2; p.position.set(...h.at); p.quaternion.setFromAxisAngle(spot.set(...h.axis), h.by ? Math.sin(a) * h.by : a); continue;
        }
        if (w.breathe) { const b = w.breathe, q = 0.5 - 0.5 * Math.cos((t / w.time + (w.at || 0)) * Math.PI * 2); p.position.set(...b.at); p.scale.set(...b.by.map((v) => 1 + v * q)); continue; }      // asleep: { at: where it lies, by: [how much wider, higher, deeper] }, `time` seconds a breath
        if (w.ring) {      // round and round: { at: [x, y, z], r: [half as wide, half as deep], lean (inwards), spin (s for a turn of its own, as in a waltz) }
          const a = (t / w.time + w.at) * Math.PI * 2, [x, y, z] = w.ring.at, [rx, rz] = w.ring.r, d = Math.sign(w.time);
          p.position.set(x + Math.cos(a) * rx, y + Math.sin(t * 2.1 + w.at * 20) * (w.bob || 0), z + Math.sin(a) * rz); p.rotation.set(0, Math.atan2(-Math.sin(a) * rx * d, Math.cos(a) * rz * d) + (w.ring.spin ? t / w.ring.spin * Math.PI * 2 : 0), (w.ring.lean || 0) * d, 'YXZ'); continue;
        }
        const q = (t / w.time + w.at) % 1, k = w.back ? 0.5 - 0.5 * Math.cos(q * Math.PI * 2) : q; p.position.set(...w.from.map((x, i) => x + (w.to[i] - x) * k)); p.position.y += Math.sin(t * 0.8 + w.at * 20) * (w.bob || 0); if (w.swell) p.scale.setScalar(Math.max(1e-3, Math.min(1, q / w.swell, (1 - q) / w.swell))); p.rotation.set(Math.sin(t * 0.62 + w.at * 9) * (w.rock || 0), 0, Math.sin(t * 0.47 + w.at * 13) * (w.rock || 0) * 0.5);
      }
    }
    for (const w of H.moves || []) if (w.in && parts[w.in] && parts[w.part]) parts[w.in].add(parts[w.part]);      // `in`: a part that goes with another, and is hidden with it
    // what hangs over the table, the part `chand` and all that goes round with it: [how low, how high, how far out]
    const hangs = H.groups.filter((g) => g.part === 'chand' || (moving[g.part] || {}).in === 'chand').reduce((b, g) => {
      const at = ((moving[g.part] || {}).spin || {}).at || g.pivot || [0, 0, 0], s = g.span.map((x, i) => x + at[i % 3]);
      return [Math.min(b[0], s[1]), Math.max(b[1], s[4]), Math.max(b[2], -s[0], s[3], -s[2], s[5])];
    }, [99, -99, 0]);
    travel(U.uTime.value);
    const asideOf = (L.aside || []).map((n) => ({ part: parts[n], box: H.groups.filter((g) => g.part === n).reduce((b, g) => b.union(new THREE.Box3(V3(g.span), V3(g.span.slice(3)))), new THREE.Box3()).expandByScalar(1) }));   // (and room for its flames)
    return {
      group: grp, parts, finished: true, uniforms: U, textures: Object.keys(tex).filter((n) => n !== 'envtable').map((n) => tex[n]), def, flames: [], reflect, environment, live: true,
      floorY: L.floorY, tableY: L.tableY, chandelier: parts.chand || null, chandelierY: L.chandelierY || 7.8, chandelierR: L.chandelierR || 3, hangs: parts.chand ? hangs : null, hangsHigh: !!L.hangsHigh, vista: !!L.vista, outdoor: !!L.outdoor, bounds: L.bounds, card: L.card || null,
      fog: L.fog, fogDensity: L.fogDensity || 0, hemi: L.hemi, lights: L.lights, key: L.key || null, glow: L.glow, env: def.env, chandelierLight: new THREE.Vector3(0, 7.2, 0),
      // Leaves out the sides of the room the eye does not look at. (three.js tests round balls, and a
      // whole wall's ball always reaches into the view.) In the open air an upright phone's Home stands
      // far outside: whatever lies wholly between it and the table steps aside. With no camera
      // everything is shown again.
      cull(camera, free) {
        if (camera) sight.setFromProjectionMatrix(across.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
        const c = camera && camera.position, between = (eye, lo, hi) => (lo > TABLE ? eye > lo : hi < -TABLE && eye < hi);
        for (const me of sidesOf) {
          const b = me.geometry.boundingBox;
          me.visible = !camera || (sight.intersectsBox(b) && !(L.outdoor && (between(c.x, b.min.x, b.max.x) || between(c.z, b.min.z, b.max.z))));
        }
        // Pillars, hanging lamps, the wall of an arbour (the parts named in `look.aside`) step aside when they stand
        // between the table and an eye that circles it, wholly on its side. The free camera walks among them and sees them.
        for (const { part, box: b } of asideOf) {
          const r = c ? Math.hypot(c.x, c.z) || 1 : 1, near = c ? Math.min(b.min.x * c.x, b.max.x * c.x) / r + Math.min(b.min.z * c.z, b.max.z * c.z) / r : 0;
          part.visible = !camera || (sight.intersectsBox(b) && (free || near < TABLE || near > r));
        }
        // What carries the table (the part called `under`) is seen only through the side of it that is turned to the
        // eye, and from the seat or Home that side lies below the picture: `under` is the top's radius.
        if (underOf.length) {
          let seen = !camera; const R = L.under, n = 40, H = L.tableY - L.floorY;
          for (let i = 0; i < n && !seen; i++) {
            const x = Math.cos(i / n * Math.PI * 2), z = Math.sin(i / n * Math.PI * 2); if (c.x * x + c.z * z < R) continue;
            for (let k = 1; k < 6 && !seen; k += 2) seen = sight.intersectsSphere(ball.set(spot.set(x * R, L.floorY + H * k / 6, z * R), 1.05));
          }
          for (const me of underOf) me.visible = seen;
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
        U.uFlick.value = (1 + 0.45 * U.uCheer.value) * (1 + 0.09 * Math.sin(t * 7.1) * Math.sin(t * 3.1 + 1) + 0.06 * Math.sin(t * 13.7 + 2) * Math.sin(t * 1.7) + 0.04 * Math.sin(t * 23.0));
        clock();
      },
      // a flash on the table: { x, y, z, color, power, walls, reach }, or nothing
      flash(l) { if (!l) { U.uFlashC.value.set(0, 0, 0); return; } const k = l.power * 0.16 * (l.walls === undefined ? 1 : l.walls); U.uFlash.value.set(l.x, l.y, l.z, 0.045); U.uFlashC.value.set(l.color.r * k, l.color.g * k, l.color.b * k); },
      // the room's answer to a win, from 0 to 1: its fires flare up, its stars shine brighter
      cheer(k) { U.uCheer.value = k; },
      dispose() { own.forEach((x) => x.dispose()); if (env) env.dispose(); env = null; },
    };
  }

  function material(m, g, tex, U, mirrored) {
    const u = Object.assign({ uB0: { value: new THREE.Vector3(g.box[0], g.box[1], g.box[2]) }, uB1: { value: new THREE.Vector3(g.box[3], g.box[4], g.box[5]) }, uUv: { value: new THREE.Vector4(g.uv[2], g.uv[3], g.uv[0], g.uv[1]) }, uTk: { value: g.tk } }, U);
    const D = g.map ? { LMAP: 1 } : {};
    if (m.kind === 'pane') { u.uGlow = { value: new THREE.Vector3(...(m.glow || [1, 1, 1])) }; if (m.frost || m.stained) { D.FROST = 1; u.tC = { value: tex[m.c] || null }; u.uFrost = { value: new THREE.Vector3(...(m.stained || m.frost)) }; } if (m.stained) { D.STAINED = 1; if (press && press.kind === 'astc') D.ASTC = 1; u.tR = { value: tex[m.r] || null }; } }      // frost: the light its picture `c` adds, black where the glass is clear
    if (m.stain) D.STAIN = 1;
    if (m.kind === 'crystal') u.uSplit = { value: m.split === undefined ? 0.04 : m.split };      // how far it splits the light into its colours: cut crystal much, a drinking glass hardly
    if (m.kind === 'crystal' || m.kind === 'pane') {
      return new THREE.ShaderMaterial(Object.assign({ uniforms: u, defines: D, vertexShader: VERT, fragmentShader: m.kind === 'pane' ? FRAG_PANE : FRAG_CRYSTAL }, m.stained ? { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } : m.kind === 'pane' ? { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } : {}));
    }
    const three = (v, k) => new THREE.Vector3(...(v || [0, 0, 0])).multiplyScalar(k === undefined ? 1 : k), OVER = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
    if (m.kind === 'veil' && m.lit) { D.LIT = 1; if (press && press.kind === 'astc') D.ASTC = 1; }      // lit: its picture's green says how bright the cloud is
    if (m.kind === 'veil') return new THREE.ShaderMaterial(Object.assign({ uniforms: Object.assign(u, { tR: { value: tex[m.r] || null }, uGlow: { value: three(m.glow || [1, 1, 1]) }, uThick: { value: m.thick === undefined ? 1 : m.thick } }), defines: D, vertexShader: VERT, fragmentShader: FRAG_VEIL, side: THREE.DoubleSide }, OVER));
    Object.assign(u, { tC: { value: tex[m.c] || null }, uGlow: { value: three(m.glow) } });
    const WETTED = { side: THREE.BackSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor }; if (mirrored) D.MIRRORED = 1;
    if (m.kind === 'view') return new THREE.ShaderMaterial(Object.assign({ uniforms: u, defines: D, vertexShader: VERT, fragmentShader: FRAG_VIEW }, mirrored ? WETTED : {}));
    Object.assign(u, {
      tN: { value: tex[m.n] || null }, tR: { value: tex[m.r] || null }, uMetal: { value: m.metal || 0 }, uRough: { value: m.rough === undefined ? (m.r ? 1 : 0.5) : m.rough }, uNk: { value: m.bump === undefined ? 1 : m.bump },
      uGloss: { value: m.gloss === undefined ? 1 : m.gloss }, uHl: { value: m.point === undefined ? 1 : m.point }, uCoat: { value: m.coat || 0 }, uThin: { value: m.thin || 0 }, uOpen: { value: m.open === undefined ? 0.1 : m.open }, uSheen: { value: three(m.sheen) },
    });
    if (press && press.kind === 'astc') D.ASTC = 1;
    if (m.c) D.CMAP = 1; if (m.n) D.NMAP = 1; if (m.r) D.RMAP = 1; if (m.rk === 'shade') D.SHADE = 1; if (m.rk === 'cut') D.CUT = 1;
    if (m.sheen) D.SHEEN = 1; if (m.coat) D.COAT = 1; if (m.glow) D.GLOW = 1; if (m.thin !== undefined) D.THIN = 1; if (m.top) D.TOP = 1;
    if (U.uHaze.value) D.HAZE = 1; else D.INDOOR = 1;
    if (m.sway) { D.SWAY = 1; u.uSway = { value: m.sway }; }
    if (m.caustic && u.tK) { D.CAUSTIC = 1; u.uBack = { value: three(m.caustic) }; }      // caustic: the light the pool throws back onto it, [r, g, b]
    const o = { uniforms: u, defines: D, vertexShader: VERT, fragmentShader: FRAG, side: m.thin !== undefined ? THREE.DoubleSide : THREE.FrontSide };
    if (m.rk === 'cut') o.alphaToCoverage = true;
    if (mirrored) Object.assign(o, WETTED, { side: m.thin !== undefined ? THREE.DoubleSide : THREE.BackSide, alphaToCoverage: false });
    return new THREE.ShaderMaterial(o);
  }
  return { has, load, make, ahead, card, press };
}
if (typeof module !== 'undefined') module.exports = ChacklateRooms;
