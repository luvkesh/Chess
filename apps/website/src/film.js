// Stills that turn into one another inside a ring of light. Each still is a picture of the game's own room, board
// and set (tools/film). The ring runs out from the middle of the board, over the table, the room and the
// land and up the sky, and behind it lies the next still; it can also clear a still away from the live 3D table
// that stands behind it, or bring one back over it.
//
// A small grey map goes with each still. It says how far the ring has to run to reach each spot, and how near the
// spot is to the eye, so near things slide against far ones as the pointer moves and as the page scrolls.
//
// The page has two such films: the nine ages of the first screen (ages.js) and the worlds of chapter V. There is
// one canvas for both, which hangs in the box of the one on screen, so the graphics card never holds more than a
// few stills. This script stands right behind the first screen's own markup, long before the rest of the page is
// there. Without WebGL 2 the pictures open over one another in a growing circle; with reduced motion they only fade.
window.ChackmateFilm = (function () {
  'use strict';
  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var RUN = 2500, VEIL = 1700;   // how long the ring takes from still to still, and to clear one away, in milliseconds
  var KEEP = window.matchMedia && matchMedia('(pointer: coarse)').matches ? 3 : 4;   // stills kept on the graphics card
  function shapeNow() { return window.innerWidth > window.innerHeight ? 'wide' : 'tall'; }
  function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function none() {}

  // ---------------------------------------------------------------- the picture
  function painter() {
    var cv = document.createElement('canvas'), gl = null;
    try { gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__SHOT }); } catch (e) { gl = null; }
    if (!gl) return null;
    var VS = '#version 300 es\nin vec2 p; out vec2 v; void main() { v = p * 0.5 + 0.5; v.y = 1.0 - v.y; gl_Position = vec4(p, 0.0, 1.0); }';
    var FS = '#version 300 es\nprecision highp float; in vec2 v; out vec4 o;' +
      'uniform sampler2D A, B, M; uniform vec4 fitA, fitB, cellA, cellB; uniform vec2 midA, midB, eye; uniform float t, run, dive, lit, wide, calm, half_, leave, side, own;' +
      'float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }' +
      'float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }' +
      // the map: how far (the upper half of the sheet) and how near (its lower half)
      'float far(vec4 c, vec2 u) { return texture(M, c.xy + clamp(u, 0.004, 0.996) * c.zw).r; }' +
      'float near(vec4 c, vec2 u) { return texture(M, c.xy + vec2(0.0, half_) + clamp(u, 0.004, 0.996) * c.zw).r; }' +
      // where on the still a spot of the screen looks once the eye has moved: near things slide against far
      // ones, and grow faster than they do as the eye goes in, all round the middle of the board
      'vec2 seen(vec4 c, vec2 mid, vec2 u) { vec2 q = u; for (int i = 0; i < 4; i++) { float d = near(c, q); q = u - eye * (d - 0.37) - (u - mid) * dive * (d * 0.9 + 0.02); } return q; }' +
      // lamps, flames and gold: what is warm and bright in a very small copy of the still, breathing
      'vec3 lamp(sampler2D P, vec2 u) { vec3 c = textureLod(P, u, 4.5).rgb; float k = smoothstep(0.42, 0.95, c.r) * smoothstep(0.14, 0.42, c.r - c.b); float f = 0.55 * ns(vec2(t * 2.3, u.x * 9.0)) + 0.45 * ns(vec2(t * 5.7, u.x * 23.0 + 7.0)); return c * k * (f - 0.42) * 0.5; }' +
      'void main() {' +
      '  vec2 u = fitA.xy + v * fitA.zw, ub = fitB.xy + v * fitB.zw, a0 = seen(cellA, midA, u); vec3 c;' +
      '  if (run <= 0.0) c = texture(A, a0).rgb + (calm > 0.0 ? vec3(0.0) : lamp(A, a0));' +
      '  else if (calm > 0.0) c = mix(texture(A, u).rgb, texture(B, ub).rgb, run);' +
      '  else {' +
      '    vec2 b0 = seen(cellB, midB, ub), w = vec2(wide, 1.0), r = (u - midA) * w; float F = run * 1.10 - 0.04, d = far(cellA, a0); if (own < 0.5) d = min(d, far(cellB, b0));' +
      '    float n = ns(u * w * 7.0 + t * 0.6) * 0.6 + ns(u * w * 19.0 - t) * 0.4, sky = smoothstep(0.73, 0.78, d), e = d + (n - 0.5) * mix(0.015, 0.07, sky) - F;' +
      '    float ends = smoothstep(0.0, 0.05, run) * smoothstep(1.0, 0.88, run), px = fwidth(e), flatly = smoothstep(0.05, 0.012, px), reach = 0.0046 + 0.007 * exp(-d * 14.0);' +
      // the air shivers where the ring passes
      '    vec2 push = normalize(r + 1e-4) * exp(-e * e / 0.0012) * 0.008 * (0.4 + n); push.x /= wide;' +
      '    vec3 a = texture(A, a0 + push).rgb + lamp(A, a0), b = texture(B, b0 - push).rgb + lamp(B, b0);' +
      // the light goes a little ahead of the ring, and what it has just made still glows
      '    float ahead = exp(-max(e, 0.0) / (reach * 2.2)) * ends, after = exp(min(e, 0.0) / (reach * 3.6)) * ends;' +
      '    a = a * (1.0 + 0.45 * ahead) + vec3(1.0, 0.60, 0.22) * 0.06 * ahead; b = b * (1.0 + 0.32 * after) + vec3(1.0, 0.70, 0.32) * 0.07 * after;' +
      '    float soft = clamp(px * 0.8, 0.003 + 0.014 * sky, 0.2); c = mix(b, a, smoothstep(-soft, soft, e)); float line = reach * 0.34, hot = exp(-e * e / (line * line)) * mix(0.16, 1.0, flatly), glow = exp(-abs(e) / reach) * mix(0.3, 1.0, flatly);' +
      '    c += (vec3(1.0, 0.92, 0.72) * hot * 0.95 + vec3(1.0, 0.58, 0.18) * glow * 0.34) * ends;' +
      '  }' +
      // the same ring clears a still away from the live table behind it, or brings one back over it (side -1)
      '  float keep = 1.0;' +
      '  if (leave > 0.0) { float d = far(cellA, a0), sky = smoothstep(0.73, 0.78, d), n = ns(u * vec2(wide, 1.0) * 7.0 + t * 0.6), e = (d + (n - 0.5) * mix(0.015, 0.07, sky) - leave * 1.12 + 0.04) * side, px = fwidth(e), soft = clamp(px * 0.8, 0.003 + 0.014 * sky, 0.2), even = mix(0.3, 1.0, smoothstep(0.05, 0.012, px)), ends = smoothstep(0.0, 0.05, leave) * smoothstep(1.0, 0.9, leave), reach = 0.0046 + 0.007 * exp(-d * 14.0), line = reach * 0.34;' +
      '    keep = smoothstep(-soft, soft, e); c = c * keep * (1.0 + 0.45 * ends * exp(-max(e, 0.0) / (reach * 2.2))) + (vec3(1.0, 0.92, 0.72) * exp(-e * e / (line * line)) * 0.95 + vec3(1.0, 0.58, 0.18) * exp(-abs(e) / reach) * 0.34) * ends * even; }' +
      '  o = vec4(c * lit, keep); }';
    // sparks the ring throws up from the table and the ground, and gold dust that hangs over the board
    var PV = '#version 300 es\nin vec4 at; in vec4 way; uniform mat4 cam; uniform vec4 fit; uniform vec2 mid; uniform float t, run, size, lit, dive; out float k; out float warm;' +
      'void main() { float dust = way.w; vec3 p = at.xyz; float a, s;' +
      '  if (dust > 0.5) { p += vec3(sin(t * 0.13 + at.w * 40.0) * 0.8, sin(t * 0.17 + at.w * 90.0) * 0.5, cos(t * 0.11 + at.w * 70.0) * 0.8); a = (0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * (0.6 + at.w) + at.w * 300.0), 3.0)) * 0.55; s = 0.020 + 0.018 * at.w; warm = 0.35; }' +
      '  else { float r = 0.74 * log(1.0 + length(p)) / log(401.0), F = run * 1.10 - 0.04, age = (F - r) * 5.5 * (0.7 + 0.6 * at.w); float up = clamp(age, 0.0, 1.0); p += way.xyz * up * (1.0 - 0.4 * up) * (0.4 + length(at.xyz) * 0.09); a = step(0.0, age) * step(age, 1.0) * pow(1.0 - up, 1.5) * (0.6 + 0.4 * sin(t * 31.0 + at.w * 80.0)) * step(0.0001, run); s = (0.022 + 0.05 * at.w * at.w) * (0.7 + length(at.xyz) * 0.05); warm = up; }' +
      '  vec4 q = cam * vec4(p, 1.0); vec2 u = vec2(q.x / q.w * 0.5 + 0.5, 0.5 - q.y / q.w * 0.5); float zoom = 1.0 / (1.0 - dive * (min(1.0, 4.0 / max(q.w, 0.3)) * 0.9 + 0.02)); u = mid + (u - mid) * zoom; u = (u - fit.xy) / fit.zw; gl_Position = vec4(u.x * 2.0 - 1.0, 1.0 - u.y * 2.0, 0.0, 1.0);' +
      '  if (q.w < 0.3) gl_Position = vec4(3.0); gl_PointSize = clamp(size * zoom * s / q.w, 0.0, 44.0); k = a * lit * min(1.0, gl_PointSize / 1.6); gl_PointSize = max(gl_PointSize, 1.6); }';
    var PF = '#version 300 es\nprecision mediump float; in float k; in float warm; out vec4 o; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float d = dot(q, q), g = exp(-d * 5.0) * step(d, 1.0) + 0.9 * exp(-d * 34.0); o = vec4(mix(vec3(1.0, 0.92, 0.70), vec3(1.0, 0.52, 0.14), warm) * g * k, 0.0); }';
    var MF = '#version 300 es\nprecision highp float; in vec2 v; out vec4 o; uniform sampler2D M; uniform vec2 px; void main() { vec2 u = vec2(v.x, 1.0 - v.y); float m = texture(M, u).r, s = m, n = 1.0;' +
      'for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++) { float q = texture(M, u + vec2(x, y) * px).r, k = exp(-float(x * x + y * y) * 0.12 - (q - m) * (q - m) / 0.00012); s += q * k; n += k; } o = vec4(s / n); }';
    function program(vs, fs) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) { var x = gl.createShader(s[0]); gl.shaderSource(x, s[1]); gl.compileShader(x); gl.attachShader(p, x); });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
      var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
      return { p: p, u: u };
    }
    var flat, dots;
    try { flat = program(VS, FS); dots = program(PV, PF); } catch (e) { return null; }
    var quad = gl.createVertexArray();
    gl.bindVertexArray(quad); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(flat.p, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var SPARKS = 1100, DUST = 90, data = [], seed = 11, rnd = function () { return (seed = (seed * 16807) % 2147483647) / 2147483647; };
    for (var i = 0; i < SPARKS + DUST; i++) {
      // most sparks rise from the board and the table, a third from the ground further out
      var dust = i >= SPARKS, a = rnd() * Math.PI * 2, r = dust ? 1 + 6 * rnd() : 0.4 + 5.4 * rnd() + (i % 3 ? 0 : 26 * Math.pow(rnd(), 1.6));
      data.push(Math.sin(a) * r, dust ? 0.7 + 3.2 * rnd() : r < 5.2 ? 0.05 : -0.2, Math.cos(a) * r, rnd());
      data.push(Math.sin(a) * (0.5 + rnd()) + (rnd() - 0.5), 1.2 + 2.6 * rnd(), Math.cos(a) * (0.5 + rnd()) + (rnd() - 0.5), dust ? 1 : 0);
    }
    var cloud = gl.createVertexArray();
    gl.bindVertexArray(cloud); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    [['at', 0], ['way', 16]].forEach(function (x) { var l = gl.getAttribLocation(dots.p, x[0]); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, x[1]); });
    gl.bindVertexArray(null);
    var S = { cv: cv, gl: gl, eye: [0, 0], run: 0, dive: 0, leave: 0, side: 1, lock: 0, lit: 1, t: 0, a: null, b: null, map: null, shape: null, calm: false };
    S.texture = function (img, mips) {
      var x = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, mips ? gl.RGB8 : gl.R8, mips ? gl.RGB : gl.RED, gl.UNSIGNED_BYTE, img);
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (w) { gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); });
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (mips) gl.generateMipmap(gl.TEXTURE_2D);
      return x;
    };
    // A grey picture has 256 steps, and the ring would show every one of them on the long slope of a table. So the
    // map is smoothed once, among neighbours that belong together and never across an outline.
    S.smooth = function () {
      if (S.fine || (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))) return;
      S.fine = true;
      var pass; try { pass = program(VS, MF); } catch (e) { return; }
      gl.disable(gl.BLEND); gl.useProgram(pass.p); gl.uniform1i(pass.u.M, 0); gl.bindVertexArray(quad); gl.activeTexture(gl.TEXTURE0);
      [8, 3].forEach(function (step) {
        var x = gl.createTexture(), fb = gl.createFramebuffer(), w = S.map.w, h = S.map.h;
        gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16F, w, h);
        [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (s) { gl.texParameteri(gl.TEXTURE_2D, s[0], s[1]); });
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0);
        var fits = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        if (fits) { gl.viewport(0, 0, w, h); gl.bindTexture(gl.TEXTURE_2D, S.map.tex); gl.uniform2f(pass.u.px, step / w, step / h); gl.drawArrays(gl.TRIANGLES, 0, 3); }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);
        gl.deleteTexture(fits ? S.map.tex : x); if (fits) S.map.tex = x;
      });
      gl.deleteProgram(pass.p);
    };
    // what is known of a still: of its camera, and of its shape. Where every still has a camera of its own, each says so itself
    function of(x) { var g = S.shape, e = g.each && g.each[x.at]; return e ? { aspect: g.aspect, anchor: e.anchor || g.anchor, mid: e.mid, cam: e.cam, lens: e.lens } : g; }
    // the part of the still that covers the canvas. A little is kept back all round for the eye to move in
    function fit(g) {
      var W = cv.width, H = cv.height, k = g.aspect, z = S.calm ? 1 : 0.965 + 0.035 * S.lock, w = Math.min(1, W / H / k) * z, h = Math.min(1, H * k / W) * z;
      return [(1 - w) * g.anchor[0], (1 - h) * g.anchor[1], w, h];
    }
    S.draw = function () {
      if (!S.a || !S.map) return;
      var g = S.shape, b = S.b || S.a, ga = of(S.a), gb = of(b), f = fit(ga), run = S.b ? S.run : 0, loose = 1 - S.lock, u = flat.u;
      var cell = function (x) { return [(x.at % g.cols) / g.cols, Math.floor(x.at / g.cols) / g.rows / 2, 1 / g.cols, 1 / g.rows / 2]; };
      gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND); gl.useProgram(flat.p);
      if (S.leave >= 1 && S.side > 0) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return; }
      [[S.a.tex, 'A'], [b.tex, 'B'], [S.map.tex, 'M']].forEach(function (x, n) { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, x[0]); gl.uniform1i(u[x[1]], n); });
      gl.uniform4fv(u.fitA, f); gl.uniform4fv(u.fitB, fit(gb)); gl.uniform4fv(u.cellA, cell(S.a)); gl.uniform4fv(u.cellB, cell(b)); gl.uniform1f(u.half_, 0.5); gl.uniform2fv(u.midA, ga.mid); gl.uniform2fv(u.midB, gb.mid); gl.uniform1f(u.own, g.each ? 1 : 0);
      gl.uniform2f(u.eye, S.eye[0] * loose, S.eye[1] * loose); gl.uniform1f(u.t, S.t); gl.uniform1f(u.run, run); gl.uniform1f(u.dive, S.dive * loose); gl.uniform1f(u.lit, S.lit); gl.uniform1f(u.wide, g.aspect); gl.uniform1f(u.calm, S.calm ? 1 : 0); gl.uniform1f(u.leave, S.leave); gl.uniform1f(u.side, S.side);
      gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (S.calm) return;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(dots.p); u = dots.u;
      gl.uniformMatrix4fv(u.cam, false, ga.cam); gl.uniform4fv(u.fit, f); gl.uniform2fv(u.mid, ga.mid); gl.uniform1f(u.t, S.t); gl.uniform1f(u.run, S.b ? run : S.leave); gl.uniform1f(u.size, cv.height / f[3] * ga.lens); gl.uniform1f(u.lit, S.lit); gl.uniform1f(u.dive, S.dive * loose);
      var sparks = S.b || S.leave > 0, dust = S.leave > 0 ? 0 : DUST;
      gl.bindVertexArray(cloud); gl.drawArrays(gl.POINTS, sparks ? 0 : SPARKS, (sparks ? SPARKS : 0) + dust);
    };
    return S;
  }

  // ---------------------------------------------------------------- the pictures' files
  // Decoded off the page's own thread where the browser can, so a picture's arrival never holds up the scroll.
  function viaImg(u) {
    return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { (i.decode ? i.decode().catch(none) : Promise.resolve()).then(function () { ok(i); }); }; i.onerror = no; i.src = u; });
  }
  function fetched(u) {
    if (!window.fetch || !window.createImageBitmap) return viaImg(u);
    return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (b) { return createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }).catch(function () { return viaImg(u); });
  }
  var P = null, tries = 0, R = null, held = {}, order = [];
  // a still on the graphics card; the last few stay there, whichever film they belong to
  function still(u, i) {
    order = order.filter(function (k) { return k !== u; }); order.push(u);
    if (!held[u]) {
      held[u] = fetched(u).then(function (img) { if (!P) throw new Error('gone'); var t = { tex: P.texture(img, true), at: i, url: u }; if (img.close) img.close(); return t; });
      held[u].catch(function () { delete held[u]; });
      while (order.length > KEEP) { var old = order.shift(), h = held[old]; delete held[old]; if (h) h.then(drop, none); }
    }
    return held[u];
  }
  function drop(t) { if (P && t !== P.a && t !== P.b) P.gl.deleteTexture(t.tex); }
  // the canvas is made when a film first asks for it, and again if the graphics card once let go of it
  function make() {
    if (P || tries > 2) return P;
    tries++; P = painter();
    if (P) {
      P.calm = reduce;
      P.cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); var r = R; if (P && P.cv === e.target) { P = R = null; held = {}; order = []; } e.target.remove(); if (r) r.sleep(); });
    }
    return P;
  }

  // ---------------------------------------------------------------- the clock
  var last = 0, t0 = 0, ringAt = 0, speed = 1, aim = [0, 0], moved = -1e9, going = 0, slow = 0, count = 0, ratio = 0;
  function size() {
    if (!P || !R) return;
    var W = R.box.clientWidth, H = R.box.clientHeight;
    if (!ratio) ratio = Math.min(window.devicePixelRatio || 1, 2);
    // never more pixels than the stills have to give
    var k = Math.min(ratio, Math.sqrt(3.8e6 / Math.max(1, W * H))), w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k));
    if (P.cv.width !== w || P.cv.height !== h) { P.cv.width = w; P.cv.height = h; P.draw(); }
  }
  function tick(now) {
    going = 0;
    var r = R;
    if (!r || !P || !P.a) return;
    var dt = Math.min(0.1, (now - last) / 1000 || 0.016);
    last = now;
    if (!t0) t0 = now;
    if (!r.begun) r.begun = now;
    P.t = (now - t0) / 1000;
    // a screen that cannot keep up gets a coarser picture, not a slower one
    if (dt > 0.026) slow++; else if (slow) slow -= 0.5;
    if (!window.__SHOT && ++count > 30 && slow > 14 && ratio > 0.6) { ratio *= 0.75; slow = 0; count = 0; size(); }
    if (!P.calm) {
      // the eye follows the pointer a little, and never quite stands still
      var idle = now - moved > 4000 ? 1 : 0.35, k = 1 - Math.exp(-dt * 3.2), ex = aim[0] * 0.024 + Math.sin(P.t * 0.23) * 0.006 * idle, ey = aim[1] * 0.012 + Math.sin(P.t * 0.19 + 1) * 0.003 * idle;
      P.eye[0] += (ex - P.eye[0]) * k; P.eye[1] += (ey - P.eye[1]) * k;
      r.pose(P, dt, now - r.begun);
    }
    P.lit = P.calm ? 1 : 0.25 + 0.75 * smooth((now - r.begun) / 1100);
    if (P.b) {
      var x = (now - ringAt) / RUN * speed;
      P.run = P.calm ? smooth(x * 2.4) : Math.max(0.0001, 0.55 * x + 0.45 * smooth(x));
      if (P.run >= 1 || x >= 1) {
        var old = P.a; P.a = P.b; P.b = null; P.run = 0;
        if (order.indexOf(old.url) < 0) P.gl.deleteTexture(old.tex);
        r.landed(P.a.at);
      }
    }
    r.veiled(now, dt);
    if (P && R) P.draw();
    ask();
  }
  function ask() { if (!going && P && R && R.seen && !document.hidden && R.moves()) going = requestAnimationFrame(tick); }
  function soon() { last = performance.now(); if (!going && P) going = requestAnimationFrame(tick); }
  addEventListener('pointermove', function (e) { if (e.pointerType === 'touch') return; aim = [e.clientX / window.innerWidth - 0.5, e.clientY / window.innerHeight - 0.5]; moved = performance.now(); }, { passive: true });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { last = performance.now(); ask(); } });
  var turnT = 0;
  addEventListener('resize', function () { size(); clearTimeout(turnT); turnT = setTimeout(function () { if (R && P && P.name && P.name !== shapeNow()) R.load(); }, 120); });

  // ---------------------------------------------------------------- a film
  // box: the element it fills, with an <img> in it that stands in while the canvas is elsewhere; ids and first: its
  // stills; shapes: what is known of them, for wide and for tall screens (film/*.json); url(id, shape) and
  // map(shape): their files; next(at): the one to get ready; pose(P, dt, age): where the eye goes; on: what the
  // page is told: start, turn and settled of every change, fail, and load while a file is on its way.
  function reel(o) {
    var r = { box: o.box, at: o.first, want: o.first, running: false, open: false, seen: false, begun: 0 }, N = o.ids.length, on = {}, veil = null, after = null, tie = 0;
    ['start', 'turn', 'settled', 'fail', 'load'].forEach(function (k) { on[k] = o.on && o.on[k] || none; });
    function url(i) { return o.url(o.ids[i], P && R === r && P.name || shapeNow()); }
    function awake() { return !!P && R === r && !!P.a; }
    // the picture under the canvas
    function base() {
      var im = o.box.querySelector('img'), s = o.box.querySelector('source'), sh = shapeNow(), u = o.url(o.ids[r.at], sh), g = o.shapes[sh], e = g.each && g.each[r.at];
      if (s) s.remove();
      if (im.getAttribute('src') !== u) im.src = u;
      if (e && e.anchor) im.style.objectPosition = e.anchor[0] * 100 + '% ' + e.anchor[1] * 100 + '%';
    }
    // it is coming into view: the canvas moves over to it
    r.wake = function () {
      if (R === r) return;
      if (!make()) { if (!o.box.querySelector('img').getAttribute('src')) base(); return; }
      if (R) R.sleep();
      R = r; P.a = P.b = null; r.load();
    };
    r.load = function () {
      var shape = shapeNow(), at = r.at;
      on.load(true);
      Promise.all([fetched(o.map(shape)), still(o.url(o.ids[at], shape), at)]).then(function (x) {
        if (R !== r || !P) return;
        if (P.map) P.gl.deleteTexture(P.map.tex);
        P.map = { tex: P.texture(x[0], false), w: x[0].width, h: x[0].height }; P.fine = false; if (x[0].close) x[0].close();
        P.shape = o.shapes[shape]; P.name = shape; P.a = x[1]; P.b = null; P.run = 0; P.side = 1; P.leave = r.open ? 1 : 0; r.running = false;
        if (P.cv.parentNode !== o.box) o.box.appendChild(P.cv);
        size(); soon(); o.box.classList.add('live'); settled();
      }).catch(function () { if (R === r) R = null; base(); on.load(false); });
    };
    // the canvas goes elsewhere. What had set off counts as arrived
    r.sleep = function () {
      if (P && P.b) r.at = P.b.at;
      r.want = r.at; r.running = false; lay(); base(); o.box.classList.remove('live');
    };
    r.sight = function (v) { if (r.seen === v) return; r.seen = v; if (v) { last = performance.now(); ask(); } };
    r.moves = function () { return veil || r.running || (!P.calm && !r.open); };
    r.pose = o.pose || none;
    r.landed = function (i) { r.at = i; r.running = false; settled(); };
    function settled() {
      on.settled(r.at);
      if (r.want !== r.at) return r.go(r.want);
      // the next still is fetched while this one is on show
      if (!awake() || reduce) return on.load(false);
      var then = o.next(r.at), ok = function () { on.load(false); };
      on.load(true); still(url(then), then).then(ok, ok);
    }
    r.go = function (i) {
      r.want = (i % N + N) % N;
      if (r.running) { speed = 1.7; return; }
      if (r.want === r.at) return;
      var to = r.want;
      if (P && R === r && !P.a) return;   // it goes on as soon as the first still is there
      // nobody is looking: no ring
      if (!r.seen) { r.at = to; on.turn(to); if (awake()) r.load(); else { base(); on.settled(to); } return; }
      r.running = true; speed = 1; on.start(to);
      if (!awake()) return plain(to);
      still(url(to), to).then(function (t) {
        if (R !== r || !r.running) return;
        if (r.want !== to) { r.running = false; return r.go(r.want); }
        P.smooth(); on.turn(to); P.b = t; ringAt = performance.now(); soon();
      }, function () { r.running = false; r.want = r.at; on.fail(); });
    };
    // gets a still ready that is likely to be asked for
    r.warm = function (i) { if (awake()) still(url(i), i).catch(none); else new Image().src = url(i); };
    // without WebGL 2: the next picture opens over the last one, out from the board
    function plain(to) {
      var i = new Image();
      i.alt = ''; i.className = reduce ? 'fade' : 'grow';
      i.onload = function () { on.turn(to); o.box.appendChild(i); i.addEventListener('animationend', function () { r.at = to; base(); r.running = false; setTimeout(function () { i.remove(); }, 60); settled(); }, { once: true }); };
      i.onerror = function () { r.running = false; r.want = r.at; on.fail(); };
      i.src = url(to);
    }
    // The ring clears the still away from the live table behind it: first the eye comes to rest where that table's
    // camera stands, so nothing moves but the light. begin() is called as the ring sets off, done() at its end.
    r.clear = function (begin, done) { part(1, begin, done); };
    // and brings a still back over it
    r.cover = function (i, begin, done) {
      r.want = i;
      var over = function () { part(0, begin, function () { if (done) done(); settled(); }); };
      if (i === r.at) return over();
      if (!awake() || reduce) { r.at = i; if (awake()) r.load(); else base(); on.turn(i); return over(); }
      still(url(i), i).then(function (t) { if (awake() && r.want === i) { var old = P.a; P.a = t; r.at = i; if (order.indexOf(old.url) < 0) P.gl.deleteTexture(old.tex); on.turn(i); over(); } }, function () { r.want = r.at; over(); });
    };
    function part(to, begin, done) {
      if (veil) { after = function () { part(to, begin, done); }; return; }
      if (r.open === !!to) { if (begin) begin(); if (done) done(); return; }
      if (!awake() || reduce) { r.open = !!to; o.box.classList.toggle('gone', r.open); if (begin) begin(); setTimeout(done || none, 520); return; }
      o.box.classList.remove('open');
      veil = { to: to, at: 0, begin: begin, done: done }; soon();
    }
    r.veiled = function (now, dt) {
      var want = r.open || (veil && veil.to) ? 1 : 0;
      tie += (want - tie) * (1 - Math.exp(-dt * 8)); if (Math.abs(want - tie) < 0.004) tie = want;
      P.lock = tie;
      if (!veil) return;
      if (!veil.at) {
        if (veil.to && (r.running || tie < 1)) return;
        veil.at = now; P.smooth(); P.side = veil.to ? 1 : -1;
        if (veil.begin) veil.begin();
      }
      var x = Math.min(1, (now - veil.at) / VEIL);
      P.leave = Math.max(0.0001, 0.55 * x + 0.45 * smooth(x));
      if (x < 1) return;
      var v = veil, next = after;
      veil = after = null; r.open = !!v.to; P.leave = v.to; P.side = 1; o.box.classList.toggle('open', r.open);
      if (v.done) v.done();
      if (next) next();
    };
    // over the table again at once, with nobody looking
    function lay() { veil = after = null; r.open = false; tie = 0; if (P && R === r) { P.leave = P.lock = 0; P.side = 1; } o.box.classList.remove('open', 'gone'); }
    r.lay = lay;
    if ('ResizeObserver' in window) new ResizeObserver(function () { if (R === r) size(); }).observe(o.box);
    return r;
  }
  return { reel: reel, calm: reduce, smooth: smooth, painter: function () { return P; } };
})();
