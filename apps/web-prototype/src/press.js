'use strict';
// The texture press. Pictures travel small (WebP) but a graphics card unpacks them to four bytes a
// pixel, and a finished room would fill a phone's memory. The press turns a picture into the card's
// own block format as it arrives, on the card itself: every 4 x 4 pixels become 16 bytes, a quarter of
// the memory, and drawing from them is faster too. No tool or transcoder is needed.
//
//   colour          BC7 (mode 6) on computers, ASTC 4 x 4 on phones, tablets and newer Macs
//   two channels    BC5 on computers, ASTC with two weight planes elsewhere (the x and y of a normal)
//
// It works in a small WebGL context of its own, so the table's context keeps its state, and reads the
// blocks back without stopping the page. Where neither format exists the caller keeps plain pictures.
//
//   const press = ChacklatePress(renderer.getContext());
//   if (press) { const p = await press.run(bitmap, { srgb: true }); ...p.levels: [{ data, width, height }] }
function ChacklatePress(target, only) {
  const has = (n) => !!target.getExtension(n);
  // what the table's own card can draw from (only: 'bc' or 'astc', for the tests)
  const can = { bc: () => has('EXT_texture_compression_bptc') && has('EXT_texture_compression_rgtc'), astc: () => has('WEBGL_compressed_texture_astc') };
  const kind = (only ? [only] : ['bc', 'astc']).find((k) => can[k]()) || null;
  if (!kind) return null;
  let gl = null, prog = {}, tri = null, idle = 0;

  const VERT = `#version 300 es
    in vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }`;
  const HEAD = `#version 300 es
    precision highp float; precision highp int; precision highp sampler2D;
    uniform sampler2D pic; uniform int level; uniform ivec2 from; `;
  // sets n bits of v at bit p of the 128, counted from the lowest
  const BITS = `
    uint w[4];
    void put(uint v, int p, int n) {
      int i = p >> 5, s = p & 31;
      w[i] |= v << s;
      if (s + n > 32) w[i + 1] |= v >> (32 - s);
    }`;
  // the 16 pixels of this block, in the picture's own (coded) values
  const FETCH = `
    vec4 px[16];
    vec3 coded(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-6)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
    void fetch() {
      ivec2 b = (ivec2(gl_FragCoord.xy) - from) * 4, most = textureSize(pic, level) - 1;
      for (int i = 0; i < 16; i++) {
        px[i] = texelFetch(pic, min(b + ivec2(i & 3, i >> 2), most), level);
        #ifdef SRGB
          px[i].rgb = coded(px[i].rgb);
        #endif
      }
    }`;
  // the line through the block's colours that loses least: the main axis of their spread, its two ends
  // pulled to the outermost pixels, then once more by least squares for the weights that gives
  const LINE = `
    vec3 lo, hi;
    void line(float steps) {
      vec3 mid = vec3(0.0), a = vec3(1.0), b = vec3(0.0);
      for (int i = 0; i < 16; i++) { mid += px[i].rgb; a = min(a, px[i].rgb); b = max(b, px[i].rgb); }
      mid /= 16.0;
      vec3 xx = vec3(0.0), xy = vec3(0.0);
      for (int i = 0; i < 16; i++) { vec3 d = px[i].rgb - mid; xx += d * d; xy += d.xyz * d.yzx; }
      vec3 ax = b - a + 1e-5;
      for (int k = 0; k < 5; k++) {
        ax = vec3(xx.x * ax.x + xy.x * ax.y + xy.z * ax.z, xy.x * ax.x + xx.y * ax.y + xy.y * ax.z, xy.z * ax.x + xy.y * ax.y + xx.z * ax.z);
        float m = max(max(abs(ax.x), abs(ax.y)), abs(ax.z));
        ax = m > 1e-9 ? ax / m : vec3(1.0);
      }
      ax = normalize(ax);
      float t0 = 9.0, t1 = -9.0;
      for (int i = 0; i < 16; i++) { float t = dot(px[i].rgb - mid, ax); t0 = min(t0, t); t1 = max(t1, t); }
      lo = clamp(mid + ax * t0, 0.0, 1.0); hi = clamp(mid + ax * t1, 0.0, 1.0);
      vec3 d = hi - lo; float dd = dot(d, d);
      if (dd > 1e-7) {
        float aa = 0.0, ab = 0.0, bb = 0.0; vec3 ac = vec3(0.0), bc = vec3(0.0);
        for (int i = 0; i < 16; i++) {
          float u = floor(clamp(dot(px[i].rgb - lo, d) / dd, 0.0, 1.0) * steps + 0.5) / steps, v = 1.0 - u;
          aa += v * v; ab += u * v; bb += u * u; ac += v * px[i].rgb; bc += u * px[i].rgb;
        }
        float det = aa * bb - ab * ab;
        if (abs(det) > 1e-4) { lo = clamp((ac * bb - bc * ab) / det, 0.0, 1.0); hi = clamp((bc * aa - ac * ab) / det, 0.0, 1.0); }
      }
    }`;
  const FRAG = {
    // BC7 mode 6: seven bits an end and channel plus a shared low bit, 16 steps between them
    'bc:rgb': `${BITS}${FETCH}${LINE}
      out uvec4 o;
      void main() {
        fetch(); line(15.0);
        uvec3 a = uvec3(clamp(floor((lo * 255.0 - 1.0) / 2.0 + 0.5), 0.0, 127.0)), b = uvec3(clamp(floor((hi * 255.0 - 1.0) / 2.0 + 0.5), 0.0, 127.0));
        vec3 e = vec3(a * 2u + 1u) / 255.0, d = vec3(b * 2u + 1u) / 255.0 - e; float dd = max(dot(d, d), 1e-7);
        uint q[16];
        for (int i = 0; i < 16; i++) q[i] = uint(clamp(floor(dot(px[i].rgb - e, d) / dd * 15.0 + 0.5), 0.0, 15.0));
        if (q[0] > 7u) { uvec3 c = a; a = b; b = c; for (int i = 0; i < 16; i++) q[i] = 15u - q[i]; }
        w[0] = w[1] = w[2] = w[3] = 0u;
        put(64u, 0, 7);
        put(a.r, 7, 7); put(b.r, 14, 7); put(a.g, 21, 7); put(b.g, 28, 7); put(a.b, 35, 7); put(b.b, 42, 7); put(127u, 49, 7); put(127u, 56, 7);
        put(1u, 63, 1); put(1u, 64, 1);
        put(q[0], 65, 3);
        for (int i = 1; i < 16; i++) put(q[i], 64 + i * 4, 4);
        o = uvec4(w[0], w[1], w[2], w[3]);
      }`,
    // BC5: each channel on its own, two ends of eight bits and eight steps
    'bc:rg': `${BITS}${FETCH}
      out uvec4 o;
      void half5(int c, int at) {
        float a = 1.0, b = 0.0;
        for (int i = 0; i < 16; i++) { a = min(a, px[i][c]); b = max(b, px[i][c]); }
        uint lo = uint(a * 255.0 + 0.5), hi = uint(b * 255.0 + 0.5);
        put(hi, at, 8); put(lo, at + 8, 8);
        if (hi == lo) return;
        for (int i = 0; i < 16; i++) {
          int t = int(clamp(floor((px[i][c] * 255.0 - float(lo)) / float(hi - lo) * 7.0 + 0.5), 0.0, 7.0));
          put(t == 7 ? 0u : t == 0 ? 1u : uint(8 - t), at + 16 + i * 3, 3);
        }
      }
      void main() { fetch(); w[0] = w[1] = w[2] = w[3] = 0u; half5(0, 0); half5(1, 64); o = uvec4(w[0], w[1], w[2], w[3]); }`,
    // ASTC, one line of colour: a 4 x 4 grid of three-bit weights (stored backwards from the top) and
    // two ends of eight bits a channel
    'astc:rgb': `${BITS}${FETCH}${LINE}
      out uvec4 o;
      uint back(uint v, int n) { uint r = 0u; for (int i = 0; i < n; i++) r |= ((v >> i) & 1u) << (n - 1 - i); return r; }
      void main() {
        fetch(); line(7.0);
        uvec3 a = uvec3(lo * 255.0 + 0.5), b = uvec3(hi * 255.0 + 0.5);
        if (b.r + b.g + b.b < a.r + a.g + a.b) { uvec3 c = a; a = b; b = c; }   // the brighter end comes second, or the card reads them another way
        vec3 e = vec3(a) / 255.0, d = vec3(b) / 255.0 - e; float dd = max(dot(d, d), 1e-7);
        w[0] = w[1] = w[2] = w[3] = 0u;
        put(0x53u, 0, 11); put(8u, 13, 4);
        put(a.r, 17, 8); put(b.r, 25, 8); put(a.g, 33, 8); put(b.g, 41, 8); put(a.b, 49, 8); put(b.b, 57, 8);
        for (int i = 0; i < 16; i++) put(back(uint(clamp(floor(dot(px[i].rgb - e, d) / dd * 7.0 + 0.5), 0.0, 7.0)), 3), 125 - i * 3, 3);
        o = uvec4(w[0], w[1], w[2], w[3]);
      }`,
    // ASTC, two channels: the first is read back in r, g and b, the second in a, each with its own
    // two-bit weights
    'astc:rg': `${BITS}${FETCH}
      out uvec4 o;
      uint back2(uint v) { return ((v & 1u) << 1) | (v >> 1); }
      void main() {
        fetch();
        vec2 a = vec2(1.0), b = vec2(0.0);
        for (int i = 0; i < 16; i++) { a = min(a, px[i].rg); b = max(b, px[i].rg); }
        uvec2 l = uvec2(a * 255.0 + 0.5), h = uvec2(b * 255.0 + 0.5);
        vec2 e = vec2(l) / 255.0, d = max(vec2(h) / 255.0 - e, vec2(1e-5));
        w[0] = w[1] = w[2] = w[3] = 0u;
        put(0x442u, 0, 11); put(4u, 13, 4);
        put(l.x, 17, 8); put(h.x, 25, 8); put(l.y, 33, 8); put(h.y, 41, 8);
        put(3u, 62, 2);
        for (int i = 0; i < 16; i++) {
          uvec2 q = uvec2(clamp(floor((px[i].rg - e) / d * 3.0 + 0.5), 0.0, 3.0));
          put(back2(q.x), 126 - i * 4, 2); put(back2(q.y), 124 - i * 4, 2);
        }
        o = uvec4(w[0], w[1], w[2], w[3]);
      }`,
    // a picture that carries its two channels as two grey bands, one above the other (colour coding
    // would blur them), laid into red and green before it is pressed
    bands: `out vec4 o; void main() { ivec2 p = ivec2(gl_FragCoord.xy), s = textureSize(pic, 0); o = vec4(texelFetch(pic, p, 0).r, texelFetch(pic, p + ivec2(0, s.y / 2), 0).r, 0.0, 1.0); }`,
  };

  function open() {
    if (gl && !gl.isContextLost()) return true;
    const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(4, 4) : Object.assign(document.createElement('canvas'), { width: 4, height: 4 });
    gl = cv.getContext('webgl2', { antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'high-performance' });
    prog = {};
    if (!gl) return false;
    tri = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tri); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.BLEND); gl.disable(gl.DITHER);
    return true;
  }
  // the context goes once nothing has been pressed for a while: a page may only hold a few
  function rest() {
    clearTimeout(idle);
    idle = setTimeout(() => { const e = gl && gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); gl = null; prog = {}; }, 4000);
  }
  function program(name, srgb) {
    const k = name + (srgb ? '+' : '');
    if (prog[k]) return prog[k];
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, HEAD + (srgb ? '\n#define SRGB\n' : '') + FRAG[name]]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'at'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('press: ' + name + ' ' + gl.getProgramInfoLog(p));
    return (prog[k] = { p, pic: gl.getUniformLocation(p, 'pic'), level: gl.getUniformLocation(p, 'level'), from: gl.getUniformLocation(p, 'from') });
  }
  const picture = (W, H, format, levels) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, format, W, H);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.NEAREST_MIPMAP_NEAREST : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return t;
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // pic: an ImageBitmap, image or canvas. o.srgb: its colours are sRGB (smaller copies are averaged in
  // light, not in code values); o.bands: 1 or 2 grey bands, one above the other, pressed as one or two
  // channels; o.levels: how many sizes to make, each half the one before (all of them when left out);
  // o.skip drops up to that many of the largest ones (weak devices).
  async function run(pic, o) {
    o = o || {};
    if (!open()) throw new Error('press: no context');
    clearTimeout(idle);
    const W = pic.width, H = pic.height / (o.bands || 1), full = Math.floor(Math.log2(Math.max(W, H))) + 1;
    // (the largest size kept has to be a multiple of 4 each way, or a graphics card refuses the picture)
    let skip = Math.min(o.skip || 0, full - 3);
    while (skip && ((W >> skip) % 4 || (H >> skip) % 4)) skip--;
    const levels = Math.min(full, (o.levels || full) + skip);
    const fb = gl.createFramebuffer(), rb = gl.createRenderbuffer();
    let src;
    if (o.bands === 1) {
      src = picture(W, H, gl.R8, levels);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RED, gl.UNSIGNED_BYTE, pic);
    } else if (o.bands) {
      const raw = picture(W, H * 2, gl.R8, 1);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RED, gl.UNSIGNED_BYTE, pic);
      src = picture(W, H, gl.RG8, levels);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, src, 0);
      const b = program('bands'); gl.useProgram(b.p); gl.uniform1i(b.pic, 0); gl.viewport(0, 0, W, H);
      gl.bindTexture(gl.TEXTURE_2D, raw); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
      gl.deleteTexture(raw); gl.bindTexture(gl.TEXTURE_2D, src);
    } else {
      src = picture(W, H, o.srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, levels);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, pic);
    }
    if (levels > 1) gl.generateMipmap(gl.TEXTURE_2D);

    const out = []; let bytes = 0;
    for (let l = skip; l < levels; l++) { const w = Math.max(1, W >> l), h = Math.max(1, H >> l), bw = Math.ceil(w / 4), bh = Math.ceil(h / 4); out.push({ l, width: w, height: h, bw, bh, at: bytes }); bytes += bw * bh * 16; }
    const top = out[0];
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA32UI, top.bw, top.bh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
    const pbo = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes, gl.STREAM_READ);
    const pr = program(kind + (o.bands ? ':rg' : ':rgb'), o.srgb); gl.useProgram(pr.p); gl.uniform1i(pr.pic, 0); gl.uniform2i(pr.from, 0, 0);
    for (const m of out) {
      gl.viewport(0, 0, m.bw, m.bh); gl.uniform1i(pr.level, m.l); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.readPixels(0, 0, m.bw, m.bh, gl.RGBA_INTEGER, gl.UNSIGNED_INT, m.at);
    }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const g = gl, sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    for (let ms = 2; ;) {
      const s = g.clientWaitSync(sync, 0, 0);
      if (s === g.ALREADY_SIGNALED || s === g.CONDITION_SATISFIED) break;
      if (s === g.WAIT_FAILED || g.isContextLost()) throw new Error('press: context lost');
      await wait(ms); ms = Math.min(16, ms * 2);
    }
    const all = new Uint8Array(bytes);
    g.bindBuffer(g.PIXEL_PACK_BUFFER, pbo); g.getBufferSubData(g.PIXEL_PACK_BUFFER, 0, all); g.bindBuffer(g.PIXEL_PACK_BUFFER, null);
    g.deleteSync(sync); g.deleteBuffer(pbo); g.deleteTexture(src); g.deleteRenderbuffer(rb); g.deleteFramebuffer(fb);
    rest();
    return { kind, two: !!o.bands, srgb: !!o.srgb, width: top.width, height: top.height, bytes, levels: out.map((m) => ({ data: all.subarray(m.at, m.at + m.bw * m.bh * 16), width: m.width, height: m.height })) };
  }
  return { kind, run };
}
if (typeof module !== 'undefined') module.exports = ChacklatePress;
