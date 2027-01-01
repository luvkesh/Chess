// Move trails: what a piece leaves behind it as it moves (elements3d.js plays them; the kit they are made with is fx3d.js).
//
//   light   the trail shines on the squares it passes the way light does: it brightens what is there, the grain of the
//           wood and all, strongest under the piece, and dies away behind it. A real light goes along with the
//           piece too, so the pieces it passes catch it
//   way     what lies on the squares for a moment: frost, a thread of caramel, ripples, a scorched line, grains of gold
//   air     ribbons in the air: a comet's tail, silk, curls of mist, strands of powder
//   points  small things that face the eye: stars and bubbles
//   and the kit's petals, leaves, jewels, sparks, flames and bolts
//
// A trail follows the piece frame by frame, however it moves. The king's and the queen's is the longest and
// fullest, a pawn's is short and light. It is always a slim thing, never a beam: easy to see, never in the way.
// For a calmer player (less motion asked for) it is only the light and what lies on the squares; nothing flies.
function ChacklateTrails(THREE, X, o) {
  const { TAU, rnd, clamp01, lerp, smooth, tone, group, glsl } = X, { camera } = o;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), pick = (l) => l[Math.floor(Math.random() * l.length)];
  const STRIDE = 0.6, NT = 20;   // when the piece passed each step of its way (STRIDE squares apart)
  const now = { value: 0 };      // seconds

  // ------------------------------------------------------------------ on the squares
  // Two sheets along the way, one over the squares and one over the frame round them (it stands a little higher).
  const sheetG = (() => { const p = [], ix = []; for (let l = 0; l < 2; l++) { for (const [x, y] of [[0, -1], [1, -1], [0, 1], [1, 1]]) p.push(x, y, l); ix.push(...[0, 1, 2, 2, 1, 3].map((k) => k + l * 4)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; })();
  const WAY_V = `uniform vec4 uA, uL; uniform float uR, uLift; varying vec2 vS; varying vec3 vW; varying float vUp;
    void main() { float s = mix(-uR, uL.x + uR, position.x), c = position.y * uR; vS = vec2(s, c); vUp = position.z;
      vW = vec3(uA.x + uA.z * s - uA.w * c, position.z > 0.5 ? 0.074 : uLift, uA.y + uA.w * s + uA.z * c); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`;
  // uA: where it starts and which way it goes; uL: how far it has come, how long ago it stopped (s; less than 0: it is on its way), how strong, how long it glows (s)
  const WAY_F = `uniform vec4 uA, uL; uniform float uT[${NT}], uNow, uSeed, uP; uniform vec3 uC[6]; uniform int uN; varying vec2 vS; varying vec3 vW; varying float vUp; ${glsl.NOISE}
    float passed(float s) { float f = clamp(s, 0.0, uL.x) / ${STRIDE.toFixed(2)}; int i = int(min(f, ${(NT - 2).toFixed(1)})); return max(0.0, uNow - mix(uT[i], uT[i + 1], f - float(i))); }
    void edge() { float m = max(abs(vW.x), abs(vW.z)); if (vUp > 0.5 ? (m < 4.04 || m > 5.06) : m > 4.045) discard; }
    vec3 tint(float s) { float f = mod(s, float(uN)); int i = int(f), j = i + 1 >= uN ? 0 : i + 1; return mix(uC[i], uC[j], fxS(0.25, 0.75, f - float(i))); }`;
  const LIGHT_F = `${WAY_F} uniform vec2 uHead; uniform float uTail;
    float lamp(float d, float r) { float w = max(0.0, 1.0 - d * d / (r * r)); return w * w / (1.0 + 5.0 * d * d); }
    void main() { edge();
      float s = clamp(vS.x, 0.0, uL.x), a = passed(s), d = length(vec2(vS.x - s, vS.y)), n = fxN(vec3(vW.xz * 1.3, uNow * 0.7)), way = exp(-a / uTail) * lamp(d, ${'uR'}) * (0.72 + 0.5 * n), head = lamp(length(vS - vec2(uL.x, 0.0)), uHead.y) * uHead.x;
      vec3 c = uC[0], ch = uC[0];
      #if MODE == 1     // light through water: a web of bright lines that wanders
        float w1 = 1.0 - abs(2.0 * fxN(vec3(vW.xz * 2.1 + 3.0, uNow * 0.9)) - 1.0), w2 = 1.0 - abs(2.0 * fxN(vec3(vW.zx * 2.9 - 5.0, uNow * 1.1 + 4.0)) - 1.0), web = 0.35 + 3.4 * pow(w1 * (0.45 + 0.55 * w2), 5.0); way *= web; head *= 0.5 + 0.5 * web; c = mix(uC[0], uC[uN - 1], 0.35 * fxS(1.0, 2.6, web));
      #elif MODE == 2   // it sparkles
        vec2 g = vW.xz * 13.0, id = floor(g), q = fract(g) - 0.5; float h = fxH(vec3(id, 3.0)), tw = fxS(0.55, 1.0, sin(uNow * (5.0 + 9.0 * h) + h * 60.0)); way *= 0.8 + 7.0 * step(0.86, h) * tw * fxS(0.26, 0.02, length(q)); c = mix(uC[0], uC[1 % uN], h);
      #elif MODE == 3   // it flickers like fire
        float f = 0.74 + 0.5 * fxN(vec3(vS.x * 1.7, uNow * 9.0, 1.0)); way *= f; head *= 0.8 + 0.3 * fxN(vec3(uNow * 11.0, 2.0, 5.0)); c = mix(uC[1 % uN], uC[2 % uN], fxS(0.0, 1.6 * uTail, a)); ch = uC[1 % uN];
      #elif MODE == 4   // every colour in turn
        c = tint(s * 1.5 + uSeed); ch = tint(uL.x * 1.5 + uSeed);
      #endif
      vec3 k = (c * way + ch * head) * uL.z;
      #ifdef TONE_MAPPING
        k = pow(1.0 + k, vec3(0.42)) - 1.0;   // drawn straight onto the screen, which holds brightness as the eye does
      #endif
      gl_FragColor = vec4(k, 0.0); }`;
  // What lies on the squares. s along the way, c across it, a: seconds since the piece passed; the trail's colours are uC.
  const MARK = {
    // grains of gold: thick along the way, every grain catches the light in its own moment
    grains: `float e = d + 0.20 * (fxB(vec3(vW.xz * 2.4, uSeed)) - 0.5), thick = fxS(0.36 * uP + 0.06, 0.0, e), live = fxS(0.0, 0.10, a) * fxS(uLife, uLife * 0.45, a + 0.5 * fxN(vec3(vW.xz * 5.0, 2.0)));
      for (int i = 0; i < 2; i++) { float z = i == 0 ? 34.0 : 58.0; vec2 g = vW.xz * z, id = floor(g), q = fract(g) - 0.5 - 0.3 * (vec2(fxH(vec3(id, 1.0)), fxH(vec3(id, 2.0))) - 0.5); float h = fxH(vec3(id, 5.0 + uSeed)), on = step(1.0 - 0.62 * thick, h) * fxS(0.42, 0.20, length(q)) * live;
        float tw = pow(0.5 + 0.5 * sin(uNow * (2.0 + 5.0 * h) + h * 90.0), 10.0); al = max(al, on * 0.95); body = mix(body, mix(vec3(0.78, 0.40, 0.07), vec3(1.0, 0.68, 0.22), h) * (0.5 + 0.75 * h), on); glow += on * vec3(1.0, 0.66, 0.20) * (tw * 3.0 + 0.10); }`,
    // cinnamon: two lines of brown powder that cross and cross again
    powder: `float w = 0.17 * uP * sin(s * 5.2 + uSeed), g = fxN(vec3(vW.xz * 92.0, 2.0)), n = fxB(vec3(vW.xz * 5.0, uSeed)), l = min(abs(vS.y - w), abs(vS.y + w)) + 0.16 * (n - 0.5), live = fxS(0.0, 0.14, a) * fxS(uLife, uLife * 0.5, a + 0.4 * n) * fxS(0.1, 0.0, max(-vS.x, vS.x - uL.x));
      al = clamp(fxS(0.03 + 0.13 * uP, 0.0, l) * 1.75 - 0.85 * g, 0.0, 0.94) * live; body = mix(vec3(0.17, 0.055, 0.018), vec3(0.50, 0.20, 0.065), 0.45 * n + 0.55 * g); glow = vec3(1.0, 0.42, 0.10) * pow(g, 20.0) * 7.0 * exp(-2.2 * a) * live * fxS(0.12, 0.0, l);`,
    // caramel: one glossy thread, drizzled to and fro
    thread: `float f = 13.0, A = 0.20 * uP + 0.03, k0 = fxS(uL.x + 0.05, uL.x - 0.25, vS.x) * fxS(-0.05, 0.22, vS.x), w = A * k0 * (sin(s * f + uSeed) + 0.22 * sin(s * f * 2.3 + 1.0)), dw = A * k0 * f * cos(s * f + uSeed), dd = (vS.y - w) / sqrt(1.0 + dw * dw), n = fxN(vec3(vW.xz * 6.0, uSeed));
      float r = (0.031 + 0.010 * uP) * (0.66 + 0.6 * n + 0.55 * pow(abs(sin(s * f + uSeed)), 6.0)) * fxS(0.0, 0.05, a) * (1.0 - fxS(0.52 * uLife, uLife, a + 0.25 * n)); if (vS.x < -0.05 || vS.x > uL.x + 0.02) r = 0.0;
      float x = dd / max(r, 1e-4), in2 = fxS(1.0, 0.86, abs(x)), sh = fxS(2.6, 0.9, abs(x)) * step(0.004, r) * 0.38; vec2 across = normalize(vec2(-dw, 1.0)), wn = vec2(uA.z * across.x - uA.w * across.y, uA.w * across.x + uA.z * across.y); vec3 N = normalize(vec3(wn.x * x * 1.1, sqrt(max(0.06, 1.0 - x * x)), wn.y * x * 1.1)), I = normalize(cameraPosition - vW), H1 = normalize(I + normalize(vec3(-0.5, 0.9, -0.5))), H2 = normalize(I + normalize(vec3(0.7, 0.8, 0.2)));
      al = max(in2, sh); body = mix(vec3(0.0), mix(vec3(0.34, 0.105, 0.012), vec3(0.80, 0.34, 0.055), x * x), in2); glow = in2 * ((uSun * 0.9 + uSky * 0.6 + 0.12) * vec3(1.0, 0.90, 0.72) * (pow(max(dot(N, H1), 0.0), 34.0) * 1.9 + pow(max(dot(N, H2), 0.0), 60.0) * 0.9) + vec3(0.34, 0.11, 0.012) * 0.16);`,
    // a scorched line whose cracks glow and cool
    scorch: `float n = fxB(vec3(vW.xz * 4.2, uSeed)), e = d + 0.34 * (n - 0.5), live = fxS(uLife, uLife * 0.55, a); al = fxS(0.34 * uP + 0.08, 0.05, e) * 0.80 * fxS(0.0, 0.16, a) * live; body = vec3(0.030, 0.018, 0.012);
      float v = pow(1.0 - abs(2.0 * fxN(vec3(vW.xz * 9.0, uSeed + 2.0)) - 1.0), 7.0) + 0.5 * pow(1.0 - abs(2.0 * fxN(vec3(vW.xz * 19.0, uSeed)) - 1.0), 7.0), h = exp(-2.3 * a) * fxS(0.34 * uP + 0.06, 0.0, e); glow = uC[1 % uN] * (v * h * 3.4 + 0.35 * h * h) + uC[0] * pow(v * h, 3.0) * 1.6;`,
    // where lightning ran along the board: a torn line, white-hot, then blue, then a dark thread
    seared: `float w = 0.0, am = 0.30 * uP + 0.05, fr = 1.3; for (int i = 0; i < 4; i++) { float q = s * fr + uSeed * (3.0 + float(i)), i0 = floor(q); w += am * (mix(fxH(vec3(i0, float(i), 1.0)), fxH(vec3(i0 + 1.0, float(i), 1.0)), fract(q)) - 0.5); am *= 0.5; fr *= 2.3; } w *= fxS(0.0, 0.3, s) * fxS(uL.x, uL.x - 0.3, s);
      float l = length(vec2(vS.x - s, vS.y - w)), q2 = s * 2.6 + uSeed, i2 = floor(q2), h2 = fxH(vec3(i2, 8.0, 2.0)), side = h2 > 0.5 ? 1.0 : -1.0, o2 = (vS.y - w) * side, br = abs(fract(q2) - 0.5 - o2 * (0.9 + 0.9 * h2) - 0.06 * sin(o2 * 40.0)) / 2.6, l2 = o2 > 0.0 && o2 < 0.15 + 0.34 * h2 * uP ? br + 0.05 * o2 : 1.0, live = fxS(uLife, uLife * 0.5, a);
      float core = fxS(0.022, 0.004, l) + 0.75 * fxS(0.013, 0.002, l2), halo = exp(-l * l * 260.0) + 0.5 * exp(-l2 * l2 * 700.0), heat = exp(-5.0 * a); al = (0.8 * core + 0.35 * halo) * live * fxS(0.0, 0.25, a); body = vec3(0.02, 0.02, 0.035); glow = (uC[0] * halo * 1.5 * heat + vec3(1.0) * core * 4.5 * pow(heat, 1.4)) * (0.75 + 0.25 * sin(uNow * 60.0 + s * 9.0));`,
    // frost: feathers of ice grow out on both sides, leaning the way the piece went
    frost: `float g = fxS(0.0, 0.42, a), y = length(vec2(vS.y, 1.15 * max(0.0, max(-vS.x, vS.x - uL.x)))), sd = step(0.0, vS.y), v = 0.0;
      for (int i = 0; i < 3; i++) { float f = float(i), n = 2.3 + 2.1 * f, w = (vS.x - y * (0.75 + 0.3 * f)) * n + 3.7 * f + sd * 5.3 + uSeed + 0.55 * (fxN(vec3(vS.x * 2.2, y * 3.0, f + sd)) - 0.5), id = floor(w), h = (0.20 + 0.42 * fxH(vec3(id, f, sd + 1.0))) * (0.5 + 0.62 * uP) * g, k = abs(fract(w) - 0.5) / n, b = abs(fract(y * (15.0 + 5.0 * f) - k * 10.0) - 0.5), wd = (0.10 - 0.016 * f) * max(0.0, 1.0 - y / max(h, 0.01));
        v = max(v, fxS(h, h - 0.10, y) * (fxS(0.0085, 0.0015, k) + 0.72 * fxS(0.19, 0.04, b) * fxS(wd, wd * 0.2, k))); }
      float n2 = fxB(vec3(vW.xz * 3.0, uSeed)), br2 = fxS(0.34 * uP + 0.06, 0.0, y + 0.3 * (n2 - 0.5)) * g, live = fxS(uLife, uLife * 0.62, a + 0.5 * n2 - 0.1); al = clamp(0.90 * v + 0.46 * br2, 0.0, 0.94) * live; body = mix(vec3(0.24, 0.52, 0.86), vec3(0.93, 0.98, 1.0), clamp(0.12 + 1.15 * v, 0.0, 1.0));
      vec2 gl = vW.xz * 46.0; float h3 = fxH(vec3(floor(gl), 1.0)); glow = vec3(0.9, 0.97, 1.0) * step(0.93, h3) * fxS(0.4, 0.1, length(fract(gl) - 0.5)) * pow(0.5 + 0.5 * sin(uNow * (3.0 + 6.0 * h3) + h3 * 80.0), 6.0) * 3.4 * max(v, br2) * live + uC[1 % uN] * 0.10 * v * live;`,
    // water: a wake that opens behind the piece and runs out in rings; its crests catch the lamps
    water: `float y = length(vec2(vS.x - s, vS.y)) + 0.085 * (fxN(vec3(vW.xz * 3.4, uNow * 1.3)) - 0.5) + 0.05 * (fxN(vec3(vW.zx * 9.0, uNow * 2.0)) - 0.5), sp = 0.80, reach = 0.16 + sp * a * (0.55 + 0.45 * uP), live = fxS(uLife, uLife * 0.35, a), env = fxS(reach + 0.05, reach - 0.22, y) * live, ph = 21.0 * (y - sp * a * 0.9), A1 = exp(-1.5 * a) * (0.35 + 0.65 * fxS(0.0, 0.5 * reach, y));
      vec2 away = normalize(vec2(vS.x - s, vS.y) + 1e-5); float torn = 0.35 + 1.1 * fxN(vec3(s * 3.1, vS.y > 0.0 ? 2.0 : 7.0, uNow * 0.8)); vec2 rip = away * cos(ph) * A1 * torn + 0.62 * vec2(fxN(vec3(vW.xz * 8.0, uNow * 2.2)) - 0.5, fxN(vec3(vW.zx * 8.0, uNow * 2.0 + 3.0)) - 0.5) * exp(-a);
      vec2 wn = vec2(uA.z * rip.x - uA.w * rip.y, uA.w * rip.x + uA.z * rip.y); vec3 N = normalize(vec3(-wn.x * 0.62, 1.0, -wn.y * 0.62)), I = normalize(cameraPosition - vW); float fr = pow(1.0 - clamp(dot(N, I), 0.0, 1.0), 3.0), sl = dot(N, normalize(I + normalize(vec3(-0.5, 0.9, -0.5)))), s2 = dot(N, normalize(I + normalize(vec3(0.6, 0.7, -0.6))));
      al = env * (0.40 + 0.35 * fr); body = uC[0] * (0.35 + 0.35 * cos(ph) * A1); glow = env * (uC[1 % uN] * pow(max(sl, 0.0), 60.0) * 1.9 + vec3(0.9, 1.0, 1.0) * pow(max(s2, 0.0), 160.0) * 0.8 + uC[0] * (0.10 + 0.5 * fr) * (0.4 + 0.6 * max(0.0, cos(ph)) * A1)) * (uSun * 0.4 + uSky * 0.6 + 0.35);`,
    // a strip of the night sky, full of stars
    night: `float n = fxB(vec3(vW.xz * 1.9, uSeed)), e = d + 0.30 * (n - 0.5), live = fxS(0.0, 0.22, a) * fxS(uLife, uLife * 0.45, a), in2 = fxS(0.46 * uP + 0.08, 0.06, e); al = in2 * 0.86 * live; body = vec3(0.0);
      vec3 st = vec3(0.0); for (int i = 0; i < 3; i++) { float z = i == 0 ? 7.0 : i == 1 ? 15.0 : 31.0; vec2 g = vW.xz * z, id = floor(g), q = fract(g) - 0.5 - 0.5 * (vec2(fxH(vec3(id, 1.0)), fxH(vec3(id, 2.0))) - 0.5); float h = fxH(vec3(id, 5.0)), l = length(q); st += (h > 0.72 ? vec3(1.0, 0.66, 0.24) : mix(vec3(1.0), uC[0], 0.5)) * (fxS(0.13, 0.02, l) + 0.3 * fxS(0.34, 0.0, l)) * step(0.42, h) * (0.45 + 0.55 * sin(uNow * (2.0 + 5.0 * h) + h * 70.0)); }
      float band = fxS(0.34, 0.72, fxB(vec3(vW.xz * 3.1, 4.0))); glow = live * (in2 * in2 * vec3(0.035, 0.085, 0.42) * (0.30 + 0.95 * band * band) + in2 * st * 2.0);`,
  };
  const MARK_F = (k) => `${WAY_F} uniform float uLife; uniform vec3 uSun, uSky, uFallAt, uFall; uniform float uFallK;
    void main() { edge(); float s = clamp(vS.x, 0.0, uL.x), a = passed(s), d = length(vec2(vS.x - s, vS.y)), al = 0.0; vec3 body = vec3(0.0), glow = vec3(0.0);
      { ${MARK[k]} }
      float cut = step(a, uLife); al *= cut * uL.z; glow *= cut * uL.z; if (al < 0.003 && max(glow.r, max(glow.g, glow.b)) < 0.003) discard;
      vec3 q = uFallAt - vW; gl_FragColor = vec4(body * (uSun * 0.8 + uSky + uFall / (1.0 + uFallK * dot(q, q))) * al + glow, al);${glsl.END} }`;
  const ways = {};   // by name: the sheets there are
  function wayOf(name, make) { const L = ways[name] || (ways[name] = []); let w = L.find((m) => !m.visible); if (!w) { if (L.length > 2) { w = L[0]; } else { w = make(); w.visible = false; w.frustumCulled = false; group.add(w); L.push(w); } } return w; }
  const shared = () => ({ uA: { value: new THREE.Vector4() }, uL: { value: new THREE.Vector4() }, uT: { value: new Float32Array(NT) }, uC: { value: Array.from({ length: 6 }, () => new THREE.Color()) }, uN: { value: 1 }, uNow: now, uSeed: { value: 0 }, uP: { value: 1 }, uR: { value: 1 }, uLift: { value: 0.004 } });
  const lightOf = (mode) => wayOf('light' + mode, () => { const m = new THREE.Mesh(sheetG, new THREE.ShaderMaterial({ defines: { MODE: mode }, uniforms: Object.assign(shared(), { uHead: { value: new THREE.Vector2() }, uTail: { value: 0.4 } }), vertexShader: WAY_V, fragmentShader: LIGHT_F.replace('uniform vec2 uHead;', 'uniform vec2 uHead; uniform float uR;'), transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    // the light multiplies what is already drawn
    blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); m.renderOrder = 2; return m; });
  const markOf = (k) => wayOf(k, () => { const u = Object.assign(shared(), { uLife: { value: 1.5 }, uSun: X.sun, uSky: X.sky, uFallAt: X.fall.at, uFall: X.fall.color, uFallK: X.fall.k }); u.uLift.value = 0.006;
    const m = new THREE.Mesh(sheetG, new THREE.ShaderMaterial({ uniforms: u, vertexShader: WAY_V, fragmentShader: MARK_F(k), transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); m.renderOrder = 3; return m; });

  // ------------------------------------------------------------------ in the air
  // Ribbons along the way the piece came, built anew each frame: each strand winds round the way in its own manner.
  const SAMPLES = 420, AIR = {
    // a comet's tail: a white-hot core in a long, streaked glow
    comet: `float x = abs(vU.x), e = 1.0 - vK.x, st = fxN(vec3(vU.x * 7.0 + vK.w * 5.0, vU.y * 1.3, uNow * 1.2)), fine = fxN(vec3(vU.x * 17.0, vU.y * 2.4, 7.0)); float near = exp(-vK.z * 1.5), core = exp(-x * x * mix(70.0, 16.0, near)) * (0.35 + 1.9 * near) * pow(e, 1.3), mantle = exp(-x * x * 4.2) * (0.18 + 1.05 * st * (0.45 + 1.1 * fine)) * pow(e, 1.3) * (0.7 + 0.9 * near); rgb = uC[0] * mantle * 1.5 + mix(uC[0], uC[1 % uN], 0.35 + 0.6 * near) * core * 1.5; rgb *= fxS(0.0, 0.05, vK.z);`,
    // a curl of mist, thin and torn
    mist: `float x = vU.x, e = 1.0 - vK.x, o1 = 0.3 + 0.7 * vK.x, n = fxB(vec3(x * 1.3 + vK.w * 9.0, vU.y * 1.7, uNow * 0.35)), y1 = x - 0.50 * o1 * sin(vU.y * 3.3 + vK.w * 2.0 + uNow * 0.9), y2 = x + 0.55 * o1 * sin(vU.y * 4.1 + 1.7 + vK.w + uNow * 0.7), l = exp(-y1 * y1 * mix(46.0, 12.0, vK.x)) + 0.75 * exp(-y2 * y2 * mix(70.0, 18.0, vK.x)) + 0.26 * max(0.0, 1.0 - x * x); al = clamp(l * (0.30 + 1.05 * n), 0.0, 1.0) * fxS(1.0, 0.6, abs(x)) * pow(e, 0.75) * fxS(0.0, 0.14, vK.z) * 0.72; rgb = uC[0] * (uSun * 0.42 + uSky * 0.8 + 0.34) * al;`,
    // silk in every colour: it shines where it turns to the light
    silk: `float b = (vU.x * 0.5 + 0.5) * float(uN), f = fract(b); int i = int(clamp(b, 0.0, float(uN) - 0.01)), j = min(i + 1, uN - 1); vec3 c = mix(uC[i], uC[j], fxS(0.78, 1.0, f)); vec3 N = normalize(vN), I = normalize(cameraPosition - vW); if (dot(N, I) < 0.0) N = -N; float li = max(0.0, dot(N, normalize(vec3(-0.45, 0.8, 0.35)))), h = pow(abs(dot(N, normalize(I + vec3(-0.45, 0.8, 0.35)))), 18.0), tear = fxN(vec3(vU.y * 9.0, vU.x * 5.0, 2.0));
      al = fxS(1.0, 0.94, abs(vU.x)) * fxS(1.0, 0.72, vK.x + 0.25 * (tear - 0.5)) * fxS(0.0, 0.05, vK.z); c = c * c; rgb = (c * (uSun * (0.22 + 0.62 * li) + uSky * 0.9 + 0.26) + vec3(1.0, 0.97, 0.92) * h * (uSun * 0.30 + 0.16)) * al; al *= 0.95;`,
    // a strand of powder: nothing but grains, lit by the room
    powder: `float x = abs(vU.x), e = 1.0 - vK.x, n = fxB(vec3(vU.x * 1.4 + vK.w * 7.0, vU.y * 2.6, uNow * 0.5)), g = fxN(vec3(vU.x * 13.0, vU.y * 64.0, vK.w * 3.0)), g2 = fxN(vec3(vU.x * 24.0, vU.y * 110.0, vK.w * 3.0 + 4.0)); al = clamp(fxS(1.0, 0.1, x) * (0.35 + 1.1 * n) * 1.5 - 1.05 * max(g, g2) - 0.55 * vK.x, 0.0, 0.9) * fxS(0.0, 0.25, e) * fxS(0.0, 0.1, vK.z); rgb = mix(uC[0] * 0.55, uC[1 % uN] * 0.85, g * 0.7) * (uSun * 0.75 + uSky + 0.10) * al + uC[1 % uN] * step(0.90, g2) * al * 1.6;`,
    // glitter: points of light inside a faint band
    glitter: `float x = abs(vU.x), e = 1.0 - vK.x, band = fxS(1.0, 0.0, x) * e; for (int i = 0; i < 2; i++) { float z = i == 0 ? 1.0 : 1.9; vec2 g = vec2(vU.x * 3.6, vU.y * 17.0) * z + float(i) * 7.3, id = floor(g), q = fract(g) - 0.5 - 0.4 * (vec2(fxH(vec3(id, 1.0)), fxH(vec3(id, 2.0))) - 0.5); float h = fxH(vec3(id, 5.0 + vK.w)), tw = pow(0.5 + 0.5 * sin(uNow * (6.0 + 9.0 * h) + h * 70.0), 3.0); rgb += mix(uC[0], uC[1 % uN], h) * step(0.45, h) * fxS(0.24, 0.02, length(q * vec2(0.62, 1.0))) * tw * 3.2 * band; } rgb += uC[0] * band * band * 0.09; rgb *= fxS(0.0, 0.08, vK.z);`,
    // a thin thread of light with beads that run along it
    thread: `float x = abs(vU.x), e = 1.0 - vK.x, bead = pow(0.5 + 0.5 * sin(vU.y * 15.0 - uNow * 7.0 + vK.w * 3.1), 14.0); vec3 c = vK.w < 0.5 ? uC[0] : uC[1 % uN]; rgb = (c * c * exp(-x * x * 7.0) * (0.9 + 2.6 * bead) + c * exp(-x * x * 60.0) * (0.55 + 1.6 * bead)) * pow(e, 1.4) * fxS(0.0, 0.05, vK.z);`,
    // tongues of fire drawn out behind it
    fire: `float x = abs(vU.x), e = 1.0 - vK.x, n = fxB(vec3(vU.x * 1.3 + vK.w * 5.0, vU.y * 2.2 + uNow * 2.6, uNow * 1.9)), h = clamp(1.5 * n - 0.25 - 0.75 * x - 0.75 * vK.x, 0.0, 1.0) * fxS(0.0, 0.10, vK.z); rgb = uC[2 % uN] * h * 1.5 + uC[1 % uN] * h * h * 3.0 + uC[0] * pow(h, 4.0) * 5.0;`,
  };
  const SOLID = { mist: 1, silk: 1, powder: 1 };
  const AIR_V = 'attribute vec2 aU; attribute vec4 aK; varying vec2 vU; varying vec4 vK; varying vec3 vN, vW; void main() { vU = aU; vK = aK; vN = normal; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
  const AIR_F = (k) => `uniform vec3 uC[6], uSun, uSky; uniform int uN; uniform float uNow, uSeed, uK; varying vec2 vU; varying vec4 vK; varying vec3 vN, vW; ${glsl.NOISE} void main() { float al = 0.0; vec3 rgb = vec3(0.0); { ${AIR[k]} } rgb *= uK; al *= uK; if (al < 0.002 && max(rgb.r, max(rgb.g, rgb.b)) < 0.002) discard; gl_FragColor = vec4(rgb, al);${glsl.END} }`;
  const airIx = (() => { const a = new Uint16Array(SAMPLES * 6); for (let i = 0; i < SAMPLES; i++) a.set([0, 1, 2, 2, 1, 3].map((k) => k + i * 2), i * 6); return a; })();
  const airs = {};
  function airOf(k) {
    const L = airs[k] || (airs[k] = []); let m = L.find((q) => !q.visible); if (m) return m; if (L.length > 2) return L[0];
    const g = new THREE.BufferGeometry(); for (const [n, s] of [['position', 3], ['normal', 3], ['aU', 2], ['aK', 4]]) { const a = new THREE.BufferAttribute(new Float32Array((SAMPLES + 1) * 2 * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); } g.setIndex(new THREE.BufferAttribute(new Uint16Array(SAMPLES * 6), 1)); g.index.setUsage(THREE.DynamicDrawUsage);
    m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uC: { value: Array.from({ length: 6 }, () => new THREE.Color()) }, uN: { value: 1 }, uNow: now, uSeed: { value: 0 }, uK: { value: 1 }, uSun: X.sun, uSky: X.sky }, vertexShader: AIR_V, fragmentShader: AIR_F(k), transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: SOLID[k] ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor }));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 8; if (o.reflect) m.layers.enable(o.reflect); group.add(m); L.push(m); return m;
  }
  const pA = V(0, 0, 0), pB = V(0, 0, 0), tg = V(0, 0, 0), sd = V(0, 0, 0), ey = V(0, 0, 0), nn = V(0, 0, 0), UP = V(0, 1, 0);
  // The place on the way s squares from its start, and when the piece was there. The search goes on from where the last one ended.
  function place(h, s, out) { const P = h.pts; let i = Math.min(h.seek, P.length - 2); while (i > 0 && P[i].s > s) i--; while (i < P.length - 2 && P[i + 1].s < s) i++; h.seek = Math.max(0, i); const a = P[h.seek], b = P[Math.min(P.length - 1, h.seek + 1)], f = b.s > a.s ? clamp01((s - a.s) / (b.s - a.s)) : 1; out.set(lerp(a.x, b.x, f), lerp(a.y, b.y, f), lerp(a.z, b.z, f)); return lerp(a.t, b.t, f); }
  // strands: [{ life (s), w(k, s, a, back): half its width, off(s, a, k): [aside, up], cloth(s, a): the angle it is turned to (0: upright) }]
  function weave(h) {
    if (h.face === undefined || h.len < 0.3) { tg.set(h.dx, 0, h.dz); ey.subVectors(camera.position, h.head).normalize(); sd.crossVectors(ey, tg); if (sd.y < 0) sd.negate(); h.face = Math.atan2(sd.x * -h.dz + sd.z * h.dx, sd.y); }   // how cloth must turn to face the viewer
    const m = h.air, g = m.geometry, A = g.attributes, ix = g.index.array; let v = 0, q = 0; const ds = Math.max(0.05, h.len * h.strands.length / (SAMPLES - 8)), px = -h.dz, pz = h.dx;
    h.strands.forEach((S, j) => {
      let first = true; h.seek = h.pts.length - 2; const n = Math.ceil(h.len / ds);
      for (let i = 0; i <= n && v < SAMPLES * 2; i++) {
        const s = Math.max(0, h.len - i * ds), t = place(h, s, pA), a = now.value - t, k = a / S.life, [u, w] = S.off(s, a, k, h); pA.x += px * u; pA.z += pz * u; pA.y = Math.max(0.02, pA.y + w);
        const s2 = s > 0.03 ? s - 0.03 : s + 0.03, t2 = place(h, s2, pB), a2 = now.value - t2, [u2, w2] = S.off(s2, a2, a2 / S.life, h); pB.x += px * u2; pB.z += pz * u2; pB.y = Math.max(0.02, pB.y + w2);
        tg.subVectors(pB, pA); if (s2 > s) tg.negate(); if (tg.lengthSq() < 1e-9) tg.set(-h.dx, 0, -h.dz); tg.normalize();
        if (S.cloth) { const c = S.cloth(s, a, h); sd.set(px * Math.sin(c), Math.cos(c), pz * Math.sin(c)); } else { ey.subVectors(camera.position, pA); sd.crossVectors(ey, tg).normalize(); }
        nn.crossVectors(tg, sd).normalize(); const W = k >= 1 ? 0 : S.w(k, s, a, h.len - s);
        for (const e of [-1, 1]) { const at = v++; A.position.setXYZ(at, pA.x + sd.x * W * e, Math.max(0.012, pA.y + sd.y * W * e), pA.z + sd.z * W * e); A.normal.setXYZ(at, nn.x, nn.y, nn.z); A.aU.setXY(at, e, s); A.aK.setXYZW(at, Math.min(1, k), a, h.len - s, j); }
        if (!first) { const b = v - 4; ix[q++] = b; ix[q++] = b + 1; ix[q++] = b + 2; ix[q++] = b + 2; ix[q++] = b + 1; ix[q++] = b + 3; } first = false; if (k >= 1) break;
      }
    });
    g.setDrawRange(0, q); for (const n of ['position', 'normal', 'aU', 'aK']) { A[n].clearUpdateRanges(); A[n].addUpdateRange(0, v * A[n].itemSize); A[n].needsUpdate = true; } g.index.clearUpdateRanges(); g.index.addUpdateRange(0, q); g.index.needsUpdate = true; m.visible = q > 0;
  }

  // ------------------------------------------------------------------ stars and bubbles
  const POINTS = 260, points = []; let pointM = null, pA4 = null;
  function makePoints() {
    const src = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = src.index; g.setAttribute('position', src.attributes.position); pA4 = {}; for (const k of ['iP', 'iA', 'iC']) { pA4[k] = new THREE.InstancedBufferAttribute(new Float32Array(POINTS * 4), 4); pA4[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, pA4[k]); } g.instanceCount = 0;
    // iP: place, size; iA: what it is (0 a star, 1 a bubble), how far through its life, seed, turn; iC: colour, strength
    pointM = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uNow: now, uSun: X.sun, uSky: X.sky }, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 iP, iA, iC; varying vec2 vQ; varying vec4 vA, vC; void main() { vQ = position.xy; vA = iA; vC = iC; vec2 q = position.xy; float c = cos(iA.w), s = sin(iA.w); if (iA.x < 0.5) q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); vec4 mv = viewMatrix * vec4(iP.xyz, 1.0); mv.xy += q * iP.w; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uNow; uniform vec3 uSun, uSky; varying vec2 vQ; varying vec4 vA, vC; ${glsl.STEP}
        void main() { float r = length(vQ); if (r > 1.0) discard; vec3 rgb = vec3(0.0); float al = 0.0;
          if (vA.x < 0.5) {   // a star: a point with four rays
            float x = abs(vQ.x), y = abs(vQ.y), f = exp(-r * r * 90.0) * 2.6 + exp(-r * 9.0) * 0.5 + (exp(-x * 46.0) * exp(-y * 4.2) + exp(-y * 46.0) * exp(-x * 4.2)) * 1.5; rgb = mix(vC.rgb, vec3(1.0), exp(-r * r * 60.0) * 0.8) * f * fxS(1.0, 0.7, r) * vC.a;
          } else {            // a bubble: clear, with a bright rim in all colours and a window in it; then it bursts
            float pop = fxS(0.94, 1.0, vA.y), R = mix(0.66, 0.98, pop), q = r / R, z = sqrt(max(0.0, 1.0 - q * q)), film = 1.9 * z + 1.1 * vQ.y / R + 0.35 * sin(uNow * 1.7 + vA.z * 9.0 + 3.0 * vQ.x); vec3 hue = 0.5 + 0.5 * cos(6.2832 * (film + vec3(0.0, 0.33, 0.67))); float rim = pow(clamp(q, 0.0, 1.0), 5.0) * fxS(1.0, 0.965, q), ring = fxS(0.07, 0.0, abs(q - 0.97));
            vec2 w = (vQ / R - vec2(-0.36, 0.40)) * vec2(3.4, 4.6), w2 = (vQ / R - vec2(0.40, -0.44)) * vec2(5.5, 7.5); float win = fxS(1.0, 0.72, max(abs(w.x + 0.3 * w.y), abs(w.y - 0.2 * w.x))), win2 = fxS(1.0, 0.1, length(w2)); vec3 lit = uSun * 0.5 + uSky * 0.8 + 0.25;
            rgb = (mix(vC.rgb, hue * 1.3, 0.72) * (rim * 1.25 + 0.10 * (1.0 - z) + 0.05) + vec3(1.0) * (win * 0.9 + win2 * 0.35)) * lit * step(q, 1.0) * (1.0 - pop) + (vC.rgb * ring * 1.2) * lit * pop * (1.0 - pop) * 2.5; al = (0.10 + 0.42 * rim + 0.5 * win) * step(q, 1.0) * (1.0 - pop); rgb *= vC.a; al *= vC.a; }
          if (al < 0.002 && max(rgb.r, max(rgb.g, rgb.b)) < 0.003) discard; gl_FragColor = vec4(rgb, al);${glsl.END} }` }));
    pointM.visible = false; pointM.frustumCulled = false; pointM.renderOrder = 9; if (o.reflect) pointM.layers.enable(o.reflect); group.add(pointM);
  }
  // p: { x, y, z, vx, vy, vz, g, drag, s (size), life (s), color, a, spin, twinkle, sway, delay (s) }
  function point(kind, p) { if (!pointM) makePoints(); if (points.length >= POINTS) points.shift(); const q = Object.assign({ kind, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, s: 0.1, life: 1, color: '#ffffff', a: 1, turn: 0, spin: 0, twinkle: 0, sway: 0, delay: 0, seed: Math.random() }, p); q.color = tone(q.color); q.born = now.value + q.delay; points.push(q); return q; }
  function stepPoints(dt) {
    if (!pointM) return; let n = 0;
    for (let i = points.length - 1; i >= 0; i--) if (now.value - points[i].born >= points[i].life) points.splice(i, 1);
    for (const p of points) {
      const t = now.value - p.born; if (t < 0) continue; const k = t / p.life, d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.03 && p.vy < 0) { p.y = 0.03; p.vy = 0; }
      const sw = p.sway ? p.sway * Math.min(1, t * 3) : 0, sx = sw * Math.sin(t * 5 + p.seed * 40), sz = sw * Math.cos(t * 4.3 + p.seed * 70), tw = p.twinkle ? 1 - p.twinkle * (0.5 + 0.5 * Math.sin(t * (9 + 8 * p.seed) + p.seed * 50)) : 1;
      const s = p.kind ? p.s * smooth(0, 0.18, k) / 0.66 : p.s * smooth(0, 0.08, k) * (0.45 + 0.55 * tw), a = p.a * (p.kind ? 1 : tw * (1 - smooth(0.45, 1, k)));
      pA4.iP.setXYZW(n, p.x + sx, p.y, p.z + sz, s); pA4.iA.setXYZW(n, p.kind, k, p.seed, p.turn + p.spin * t); pA4.iC.setXYZW(n, p.color.r, p.color.g, p.color.b, a); n++;
    }
    pointM.geometry.instanceCount = n; pointM.visible = n > 0; if (n) for (const k in pA4) { pA4[k].clearUpdateRanges(); pA4[k].addUpdateRange(0, n * 4); pA4[k].needsUpdate = true; }
  }

  // ------------------------------------------------------------------ the trails
  // glow: what the light is like (mode 0 plain, 1 through water, 2 sparkling, 3 fire, 4 every colour in turn; gain, head: how
  // strong behind and under the piece; tail: s; r: how wide), way: what lies on the squares and for how long (s), air: the ribbon and its
  // strands, move(h): called for each bit of way it has come, rest(h, t): while it stands, land(h): as it lands.
  const helix = (R, turns, phase, grow, rise, sink) => (s, a) => { const w = s * turns + phase, r = R + grow * a; return [Math.cos(w) * r, Math.sin(w) * r * 0.8 + rise * a - (sink || 0) * a * a]; };
  const fringe = (w, tip) => (k, s, a, back) => w * Math.pow(Math.max(0, 1 - k), tip === undefined ? 0.6 : tip) * smooth(-0.02, 0.35, back + 0.02);
  // n things for every square it has come since the last frame, each at a place along that stretch
  function along(h, key, per, fn) { if (X.unseen) { if (!h.acc[key]) { h.acc[key] = 1; fn(h.head.x, h.head.y, h.head.z); } return; } const k = (h.acc[key] || 0) + per * h.step * X.amount() * (0.45 + 0.55 * h.P), n = Math.floor(k); h.acc[key] = k - n; for (let i = 0; i < n; i++) { const f = Math.random(), a = h.last, b = h.head; fn(lerp(a.x, b.x, f), lerp(a.y, b.y, f), lerp(a.z, b.z, f)); } }
  const halo = (h, color, r, life, a) => X.trace('ring', { x: h.head.x, z: h.head.z, r, life, grow: life * 0.9, c0: color, fadeIn: 20, fadeOut: life * 0.6, a: a === undefined ? 0.5 : a });
  // A small lotus opens on the board, stays a moment and folds again: three rings of petals hinged at the foot
  function flowerAt(x, z, h) {
    const life = rnd(1700, 2200), born = X.now + rnd(0, 80), turn0 = rnd(0, TAU), ax = V(1, 0, 0);
    [[7, 1.34, 0.055, '#3a5ae0', 1], [6, 0.94, 0.040, '#6f8ef6', 0.92], [5, 0.52, 0.020, '#d3deff', 0.78]].forEach(([n, out, r, color, len], j) => { for (let i = 0; i < n; i++) {
      const g = turn0 + (i + (j % 2) * 0.5) / n * TAU, hh = h * len * rnd(0.94, 1.05), turn = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI / 2 - g), lean = new THREE.Quaternion();
      X.bit('lily', { x, y: 0.01, z, s: hh, way: 'stay', life, gone: 10, color, pose(q) { const t = X.now - born, o2 = smooth(60 + 50 * j, 520 + 50 * j, t) * (1 - smooth(life - 480, life - 60, t)), up = smooth(0, 240, t) * (1 - smooth(life - 300, life, t)); lean.setFromAxisAngle(ax, lerp(0.02, out, o2)); q.q.copy(turn).multiply(lean); q.x = x + Math.cos(g) * r; q.z = z + Math.sin(g) * r; q.s[0] = q.s[2] = q.s[1] = Math.max(0.001, hh * up); } });
    } });
    for (let i = X.count(4); i > 0; i--) X.spark(x + rnd(-0.03, 0.03), 0.05, z + rnd(-0.03, 0.03), rnd(-0.1, 0.1), rnd(0.2, 0.5), rnd(-0.1, 0.1), rnd(0.8, 1.4), 0.016, '#ffd27a', { g: -0.05, flutter: 0.06, streak: 0, twinkle: 1.2, gain: 2.2, white: 0.2, delay: 0.35 });
  }
  const WAYS = {
    // Gold Dust: fine gold hangs where the piece was and comes down as glittering grains
    dust: { colors: ['#ffb52e', '#ffd873', '#f09a1c'], glow: { mode: 2, gain: 1, head: 0.9, tail: 0.5, r: 0.8 }, way: ['grains', 1.9], air: ['glitter', (h) => [{ life: 0.95, w: (k, s, a, b) => 0.24 * h.P * (0.5 + 1.1 * k) * smooth(-0.02, 0.4, b + 0.02), off: helix(0.02, 2, 0, 0.02, 0.05) }]],
      move(h) { along(h, 'd', 62, (x, y, z) => X.spark(x + rnd(-0.15, 0.15), y + rnd(-0.22, 0.34), z + rnd(-0.15, 0.15), h.dx * 0.5 + rnd(-0.18, 0.18), rnd(-0.05, 0.3), h.dz * 0.5 + rnd(-0.18, 0.18), rnd(0.5, 1.35), rnd(0.014, 0.030), pick(h.cs), { g: 1.1, drag: 2.6, flutter: 0.09, streak: 0, twinkle: 1.4, gain: 2.3, white: 0, bounce: 0.1 })); },
      land(h) { X.sparks(20 * h.P + 6, { x: h.head.x, y: 0.05, z: h.head.z, r: 0.26, speed: 1.6, low: 0.3, high: 1.2, life: 1, size: 0.022, colors: h.cs, g: 2.4, drag: 2, twinkle: 1.2, streak: 0, gain: 2.3, white: 0 }); } },
    // Mint Wisp: two thin curls of cool mist, and a few leaves
    wisp: { colors: ['#6ff0c8', '#c8fff0'], glow: { mode: 0, gain: 0.55, head: 0.5, tail: 0.5, r: 0.85 }, air: ['mist', (h) => [0, 1].map((j) => ({ life: 1.3, w: (k, s, a, b) => (0.07 + 0.20 * k) * (0.6 + 0.5 * h.P) * smooth(-0.02, 0.5, b + 0.02), off: helix(0.07, 2.2, j * Math.PI + 0.6, 0.11, 0.24) }))],
      move(h) { along(h, 'l', 4.2, (x, y, z) => { const s = rnd(0.11, 0.17); X.bit('leaf', { x: x + rnd(-0.1, 0.1), y: y + rnd(-0.05, 0.25), z: z + rnd(-0.1, 0.1), vx: h.dx * 0.7 + rnd(-0.5, 0.5), vy: rnd(0.3, 0.9), vz: h.dz * 0.7 + rnd(-0.5, 0.5), s: [s * 1.25, s, s], way: 'flutter', color: pick(['#2fa878', '#4cc494', '#7fdcb6']), life: rnd(1300, 1900), gone: 500, grow: 90, spin: rnd(3, 7) }); }); } },
    // Ruby Comet
    comet: { colors: ['#ff2148', '#ffc9d4', '#c00428'], glow: { mode: 0, gain: 1.5, head: 1.7, tail: 0.3, r: 0.85 }, air: ['comet', (h) => [{ life: 0.70, w: (k, s, a, b) => 0.29 * h.P * Math.pow(1 - k, 0.8) * Math.exp(-0.14 * b) * Math.sqrt(smooth(-0.01, 0.4, b + 0.01)), off: () => [0, 0] }]],
      move(h) { along(h, 's', 26, (x, y, z) => X.spark(x + rnd(-0.1, 0.1), y + rnd(-0.14, 0.2), z + rnd(-0.1, 0.1), h.dx * rnd(0.4, 2.2) + rnd(-0.5, 0.5), rnd(-0.2, 0.8), h.dz * rnd(0.4, 2.2) + rnd(-0.5, 0.5), rnd(0.35, 0.9), rnd(0.014, 0.028), pick(h.cs), { g: 1.6, drag: 1.6, streak: 0.06, gain: 3, white: 0.3 }));
        along(h, 'j', 3.5, (x, y, z) => { const side = Math.random() < 0.5 ? -1 : 1, v = rnd(0.2, 0.9); X.bit('jewel', { x, y, z, vx: -h.dz * side * v + h.dx * rnd(0.3, 1.6), vy: rnd(0.4, 1.5), vz: h.dx * side * v + h.dz * rnd(0.3, 1.6), g: 6, s: rnd(0.022, 0.044), way: 'fall', color: '#d80f36', life: rnd(900, 1500), gone: 320, spin: 12 }); }); },
      land(h) { halo(h, h.cs[0], 0.7 + 0.5 * h.P, 480, 0.6); X.sparks(20 * h.P + 6, { x: h.head.x, y: 0.12, z: h.head.z, r: 0.25, speed: 2.6, low: 0.1, high: 0.9, dx: h.dx * 1.2, dz: h.dz * 1.2, life: 0.7, size: 0.022, colors: h.cs, gain: 3, streak: 0.05, white: 0.4 }); } },
    // Caramel Drizzle: one thread of caramel, and a few drops
    drip: { glow: { mode: 0, gain: 0.55, head: 0.7, tail: 0.5, r: 0.75 }, way: ['thread', 2.1],
      move(h) { along(h, 'c', 8, (x, y, z) => X.bit('drop', { x: x + rnd(-0.16, 0.16) * h.P, y: y + rnd(-0.05, 0.12), z: z + rnd(-0.16, 0.16) * h.P, vx: h.dx * rnd(0.3, 1.2), vy: rnd(-0.2, 0.9), vz: h.dz * rnd(0.3, 1.2), g: 7, s: rnd(0.018, 0.038), way: 'splat', color: '#a8621c', life: 900, gone: 60 })); } },
    // Cinnamon Swirl: two strands of powder wind round each other, and crackle
    sparks: { glow: { mode: 3, gain: 0.6, head: 0.7, tail: 0.45, r: 0.75, colors: ['#ffd2a0', '#ffa860', '#e0762a'] }, way: ['powder', 1.7], air: ['powder', (h) => [0, 1].map((j) => ({ life: 1.05, w: (k, s, a, b) => (0.06 + 0.11 * k) * (0.5 + 0.6 * h.P) * smooth(-0.02, 0.3, b + 0.02), off: helix(0.14 * h.P + 0.03, 4.2, j * Math.PI, 0.06, 0.06, 0.16) }))],
      move(h) { along(h, 'k', 4.2, (x, y, z) => { const t = rnd(0.02, 0.55), n = 7 + Math.floor(rnd(0, 5)), ox = rnd(-0.16, 0.16), oz = rnd(-0.16, 0.16); point(0, { x: x + ox, y, z: z + oz, s: rnd(0.10, 0.17), life: 0.16, color: '#ffb45a', a: 1.2, turn: rnd(0, 1.5), delay: t }); for (let i = 0; i < n; i++) { const g = rnd(0, TAU), e = rnd(-0.6, 1.2), v = rnd(1.1, 2.6); X.spark(x + ox, y, z + oz, Math.cos(g) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(g) * Math.cos(e) * v, rnd(0.18, 0.42), rnd(0.014, 0.024), pick(['#ff9a3a', '#ffc070', '#ff6a1c']), { g: 3, drag: 2.5, streak: 0.045, gain: 3.4, white: 0.25, delay: t }); } }); } },
    // Fire Trail: tongues of fire stand along the way for a moment and leave a scorched line that cools
    flame: { films: ['flame'], glow: { mode: 3, gain: 2.0, head: 1.8, tail: 0.5, r: 0.95, flicker: 0.3 }, way: ['scorch', 2.2], air: ['fire', (h) => [{ life: 0.34, w: (k, s, a, b) => 0.24 * h.P * (1 - 0.5 * k) * Math.sqrt(smooth(-0.01, 0.4, b + 0.01)), off: (s, a) => [0, 0.05 + 0.5 * a] }]],
      move(h) { along(h, 'f', 6.4, (x, y, z) => { const s = rnd(0.28, 0.50) * (0.55 + 0.6 * h.P); X.play('flame', { x: x + rnd(-0.1, 0.1), y: 0, z: z + rnd(-0.1, 0.1), s, s1: s * 0.45, life: rnd(420, 820) * (0.7 + 0.4 * h.P), fadeIn: 0.12, fadeOut: 0.6, up: 1, a: 0.9, gain: 0.55, gain1: 0.3, pull: 0.3, er: 0.5 }); });
        along(h, 'e', 12, (x, y, z) => X.spark(x + rnd(-0.1, 0.1), y + rnd(-0.1, 0.2), z + rnd(-0.1, 0.1), rnd(-0.4, 0.4), rnd(0.4, 1.3), rnd(-0.4, 0.4), rnd(0.5, 1.1), rnd(0.012, 0.022), pick(['#ffb040', '#ff7a20', '#ffe0a0']), { g: -0.5, drag: 1.1, flutter: 0.14, streak: 0, gain: 2.6, twinkle: 0.4, white: 0.3 })); },
      land(h) { X.sparks(14 * h.P + 5, { x: h.head.x, y: 0.08, z: h.head.z, r: 0.28, speed: 2.2, low: 0.4, high: 1.3, life: 0.8, size: 0.02, colors: ['#ffb040', '#ff7a20', '#ffe0a0'], gain: 2.8, streak: 0.03 }); } },
    // Lightning Trail: the bolt runs along the board behind the piece, strikes again as it lands, and leaves a seared line
    bolt: { glow: { mode: 0, gain: 1.7, head: 1.7, tail: 0.24, r: 1 }, way: ['seared', 1.5],
      move(h, t) { const p = h.head; if (t - (h.acc.b || -1e9) > 46) { h.acc.b = t; const back = Math.max(0, h.len - 2.4), q = V(0, 0, 0); h.seek = 0; place(h, back, q); q.y = 0.05; if (h.len > 0.25) X.bolt(q, V(p.x, p.y + 0.16, p.z), { width: 0.045 + 0.035 * h.P, life: 150, branches: h.P > 0.6 ? 3 : 2, rough: 0.16, color: h.cs[0], deep: 5, gain: 0.95 });
          const g = rnd(0, TAU), r = rnd(0.35, 0.62); X.bolt(V(p.x + Math.cos(g) * 0.16, p.y + rnd(0.2, 0.6), p.z + Math.sin(g) * 0.16), V(p.x + Math.cos(g) * r, 0.02, p.z + Math.sin(g) * r), { width: 0.02, life: 120, branches: 1, rough: 0.26, color: h.cs[0], deep: 4, gain: 0.8 }); }
        along(h, 's', 11, (x, y, z) => X.spark(x, 0.05, z, rnd(-1.3, 1.3), rnd(0.5, 2.2), rnd(-1.3, 1.3), rnd(0.25, 0.6), rnd(0.012, 0.02), pick(['#ffffff', '#cfe0ff', '#8fb0ff']), { g: 7, streak: 0.035, gain: 3.2 })); },
      land(h) { const p = h.head; for (let i = 0; i < 3 + 3 * h.P; i++) { const g = rnd(0, TAU), r = rnd(0.5, 0.8 + 0.5 * h.P); X.bolt(V(p.x + Math.cos(g) * 0.2, 0.03, p.z + Math.sin(g) * 0.2), V(p.x + Math.cos(g) * r, 0.03, p.z + Math.sin(g) * r), { width: 0.026, life: rnd(180, 320), branches: 1, rough: 0.26, color: h.cs[0], deep: 4 }); } } },
    // Bubble Stream: clear bubbles rise, sway and burst; the light falls on the squares as through water
    bubbles: { glow: { mode: 1, gain: 1.7, head: 0.8, tail: 0.85, r: 0.95, colors: ['#4fc0ff', '#dff6ff'] },
      move(h) { along(h, 'b', 15, (x, y, z) => point(1, { x: x + rnd(-0.18, 0.18), y: rnd(0.05, y + 0.1), z: z + rnd(-0.18, 0.18), vx: h.dx * rnd(0, 0.5), vz: h.dz * rnd(0, 0.5), vy: rnd(0.22, 0.66), drag: 0.5, s: Math.pow(Math.random(), 2) * 0.125 * (0.55 + 0.5 * h.P) + 0.024, life: rnd(0.8, 1.9), color: pick(h.cs), sway: rnd(0.02, 0.06) })); },
      land(h) { for (let i = X.count(7 * h.P + 3); i > 0; i--) { const g = rnd(0, TAU), r = rnd(0.28, 0.42); point(1, { x: h.head.x + Math.cos(g) * r, y: rnd(0.04, 0.3), z: h.head.z + Math.sin(g) * r, vy: rnd(0.4, 0.9), vx: Math.cos(g) * 0.15, vz: Math.sin(g) * 0.15, drag: 0.6, s: rnd(0.024, 0.075), life: rnd(0.8, 1.6), color: pick(h.cs), sway: 0.04, delay: rnd(0, 0.25) }); } } },
    // Petal Trail
    petals: { glow: { mode: 0, gain: 0.6, head: 0.6, tail: 0.5, r: 0.85 },
      move(h) { along(h, 'p', 20, (x, y, z) => { const g = h.len * 5 + rnd(-0.5, 0.5), r = 0.2; X.bit('petal', { x: x - h.dz * Math.cos(g) * r, y: y + Math.sin(g) * r, z: z + h.dx * Math.cos(g) * r, vx: -h.dz * -Math.sin(g) * 0.9 + h.dx * 0.9, vy: Math.cos(g) * 0.9 + 0.5, vz: h.dx * -Math.sin(g) * 0.9 + h.dz * 0.9, s: rnd(0.075, 0.125), way: 'flutter', color: pick(h.cs), life: rnd(1500, 2400), gone: 500, grow: 60, spin: rnd(3, 8) }); }); } },
    // Stardust
    stars: { colors: ['#ffcf6a', '#fff2c8', '#ffffff'], glow: { mode: 2, gain: 1.4, head: 1.1, tail: 0.6, r: 0.85, colors: ['#ffc860', '#fff0c8'] }, air: ['glitter', (h) => [{ life: 1.1, w: (k, s, a, b) => 0.22 * h.P * (0.5 + 1.2 * k) * smooth(-0.02, 0.4, b + 0.02), off: helix(0.03, 2, 0, 0.03, 0.10) }]],
      move(h) { along(h, 's', 12, (x, y, z) => point(0, { x: x + rnd(-0.22, 0.22), y: y + rnd(-0.2, 0.40), z: z + rnd(-0.22, 0.22), vy: rnd(-0.16, 0.08), vx: h.dx * 0.2, vz: h.dz * 0.2, drag: 1, s: Math.pow(Math.random(), 1.5) * 0.26 * (0.6 + 0.5 * h.P) + 0.06, life: rnd(0.7, 1.7), color: pick(h.cs), twinkle: 0.7, turn: rnd(0, 0.4), spin: rnd(-0.4, 0.4), a: 1, delay: rnd(0, 0.12) })); },
      land(h) { for (let i = X.count(7 * h.P + 3); i > 0; i--) { const g = rnd(0, TAU); point(0, { x: h.head.x + Math.cos(g) * 0.3, y: rnd(0.08, 0.5), z: h.head.z + Math.sin(g) * 0.3, vx: Math.cos(g) * 0.5, vz: Math.sin(g) * 0.5, vy: rnd(0.1, 0.6), drag: 2, s: rnd(0.09, 0.22), life: rnd(0.7, 1.3), color: pick(h.cs), twinkle: 0.7, a: 1 }); } } },
    // Frost Trail
    frost: { glow: { mode: 2, gain: 0.7, head: 0.8, tail: 0.6, r: 0.85 }, way: ['frost', 2.2], films: ['mist'],
      move(h) { along(h, 'm', 2.2, (x, y, z) => X.play('mist', { x: x + rnd(-0.1, 0.1), y: 0.02, z: z + rnd(-0.1, 0.1), s: 0.11, s1: 0.24 + 0.08 * h.P, life: rnd(800, 1200), fadeIn: 0.2, fadeOut: 0.7, a: 0.30, tint: '#cfe4f4', pull: 0.3, vx: h.dx * 0.2, vz: h.dz * 0.2 }));
        along(h, 'c', 9, (x, y, z) => point(0, { x: x + rnd(-0.26, 0.26), y: rnd(0.04, y + 0.2), z: z + rnd(-0.26, 0.26), vy: -0.05, s: rnd(0.035, 0.09), life: rnd(0.5, 1.3), color: pick(h.cs), twinkle: 0.85, a: 0.75, delay: rnd(0, 0.3) })); },
      land(h) { X.trace('frost', { x: h.head.x, z: h.head.z, r: 0.5 + 0.22 * h.P, life: 1900, grow: 420, c0: '#eef8ff', c1: h.cs[1 % h.cs.length], fadeOut: 700, a: 0.9 }); } },
    // Rainbow Ribbon: silk in six colours streams behind the piece and sinks to the board
    ribbon: { glow: { mode: 4, gain: 1.25, head: 1.1, tail: 0.5, r: 0.85 }, air: ['silk', (h) => [{ life: 1.0, w: (k, s, a, b) => 0.19 * (0.6 + 0.4 * h.P) * Math.pow(smooth(0, 0.5, b), 0.6), cloth: (s, a, h) => h.face + 0.62 * Math.sin(s * 1.9 - a * 4), off: (s, a) => [0.10 * Math.sin(s * 2.7 - a * 5) * Math.min(1, a * 4), 0.05 * Math.sin(s * 3.3 - a * 6) * Math.min(1, a * 4) - 0.26 * a * a] }]] },
    // Nile Ripple
    ripple: { glow: { mode: 1, gain: 1.0, head: 0.7, tail: 0.8, r: 0.95 }, way: ['water', 1.9],
      move(h) { along(h, 'w', 9, (x, y, z) => { const side = Math.random() < 0.5 ? -1 : 1, v = rnd(0.5, 1.3); X.bit('drop', { x, y: 0.03, z, vx: -h.dz * side * v + h.dx * 0.6, vy: rnd(0.9, 1.9), vz: h.dx * side * v + h.dz * 0.6, g: 7, s: rnd(0.014, 0.032), way: 'splat', color: '#8fd8d4', life: 900, gone: 60 }); }); },
      land(h) { halo(h, h.cs[0], 0.8 + 0.4 * h.P, 800, 0.35); } },
    // Scarab Gold: a thread of gold and one of turquoise, and small jewels that spring from the way
    scarab: { colors: ['#ffb220', '#10cdb4'], glow: { mode: 4, gain: 1.0, head: 1.0, tail: 0.45, r: 0.8 }, air: ['thread', (h) => [0, 1].map((j) => ({ life: 0.9, w: fringe(0.07 * (0.6 + 0.5 * h.P)), off: helix(0.15 * h.P + 0.03, 3.6, j * Math.PI, 0.03, 0.05) }))],
      move(h) { along(h, 'j', 13, (x, y, z) => { const side = Math.random() < 0.5 ? -1 : 1, v = rnd(0.2, 1); X.bit('jewel', { x, y: Math.max(0.08, y - 0.1), z, vx: -h.dz * side * v + h.dx * rnd(0.2, 1), vy: rnd(0.9, 2), vz: h.dx * side * v + h.dz * rnd(0.2, 1), g: 6.5, s: rnd(0.026, 0.056), way: 'fall', color: Math.random() < 0.55 ? '#12b8a4' : '#ffb82e', life: rnd(1200, 1900), gone: 380, spin: 12 }); });
        along(h, 's', 14, (x, y, z) => X.spark(x + rnd(-0.1, 0.1), y + rnd(-0.1, 0.2), z + rnd(-0.1, 0.1), rnd(-0.5, 0.5), rnd(0, 0.8), rnd(-0.5, 0.5), rnd(0.4, 0.9), rnd(0.012, 0.024), pick(h.cs), { g: 1.5, drag: 1.6, twinkle: 1.4, streak: 0, gain: 2.6, white: 0 })); } },
    // Stars of the Nile: a strip of night sky opens on the squares; stars light up above it, joined like a constellation
    starlit: { glow: { mode: 2, gain: 0.7, head: 0.8, tail: 0.7, r: 0.85 }, way: ['night', 1.9],
      move(h) { along(h, 's', 7, (x, y, z) => point(0, { x: x + rnd(-0.3, 0.3), y: y + rnd(-0.1, 0.5), z: z + rnd(-0.3, 0.3), vy: rnd(-0.14, -0.03), s: Math.pow(Math.random(), 1.8) * 0.15 * (0.6 + 0.5 * h.P) + 0.045, life: rnd(0.8, 1.8), color: pick(h.cs), twinkle: 0.7, a: 0.9, delay: rnd(0, 0.15) })); } },
    // Lotus Petals
    lotus: { glow: { mode: 1, gain: 1.1, head: 0.7, tail: 0.8, r: 0.95, colors: ['#6f9bff', '#eef3ff'] },
      move(h) { along(h, 'p', 8, (x, y, z) => { const g = h.len * 4 + rnd(-0.6, 0.6), r = 0.2; X.bit('lily', { x: x - h.dz * Math.cos(g) * r, y: y + Math.sin(g) * r, z: z + h.dx * Math.cos(g) * r, vx: h.dz * Math.sin(g) * 0.7 + h.dx * 0.8, vy: Math.cos(g) * 0.7 + 0.5, vz: -h.dx * Math.sin(g) * 0.7 + h.dz * 0.8, s: rnd(0.12, 0.18), way: 'flutter', color: pick(['#3f62e0', '#6c8cf2', '#c2d0ff']), life: rnd(1500, 2400), gone: 500, grow: 80, spin: rnd(2, 6) }); });
        // and small blue lotuses open where it has been
        const gap = 0.62 + 0.25 / h.P; if (h.len - (h.acc.f || 0.12) > gap * 0.5) { h.side = -(h.side || 1); h.acc.f = (h.acc.f || 0.12) + gap; const q = V(0, 0, 0); h.seek = 0; place(h, Math.max(0, h.len - 0.25), q); flowerAt(q.x - h.dz * h.side * 0.13, q.z + h.dx * h.side * 0.13, rnd(0.19, 0.25) * (0.66 + 0.34 * h.P)); } } },
  };
  const wayStyle = (s) => WAYS[s] || WAYS.dust;

  const runs = [];
  function begin(f, x, y, z) {
    const all = wayStyle(f.style), S = o.calm && o.calm() ? { colors: all.colors, glow: all.glow, way: all.way } : all, G = S.glow, own = S.colors ? S.colors.map(tone) : f.cs, h = { S, f, P: f.P, cs: own, pts: [], times: new Float32Array(NT).fill(1e9), len: 0, dx: 0, dz: 1, acc: {}, seek: 0, step: 0, last: V(x, y, z), head: V(x, y, z), t0: X.now, landed: -1, still: 0, seed: Math.random() * 10 };
    h.pts.push({ x, y, z, s: 0, t: now.value }); h.times[0] = now.value;
    const L = G.colors ? G.colors.map(tone) : own, dress = (u, cs) => { cs.slice(0, 6).forEach((c, i) => u.uC.value[i].copy(c)); u.uN.value = Math.min(6, cs.length); u.uSeed.value = h.seed; if (u.uP) u.uP.value = h.P; };
    h.light = lightOf(G.mode); dress(h.light.material.uniforms, L); h.light.material.uniforms.uR.value = G.r * (0.7 + 0.45 * h.P); h.light.material.uniforms.uTail.value = G.tail; h.light.visible = true;
    if (S.way) { h.mark = markOf(S.way[0]); const u = h.mark.material.uniforms; dress(u, own); h.life = u.uLife.value = S.way[1] * (0.72 + 0.28 * h.P); u.uR.value = 1.05; h.mark.visible = true; }
    if (S.air) { h.air = airOf(S.air[0]); dress(h.air.material.uniforms, own); h.strands = S.air[1](h); }
    for (const r of runs) for (const k of ['light', 'mark', 'air']) if (r[k] && r[k] === h[k]) r[k] = null;   // the oldest gives its sheets up
    h.lamp = X.flash({ x, y: y + 0.4, z, color: L[0], power: (G.head || 1) * 5 * h.P, rise: 60, hold: 1e7, fade: 260 + 420 * G.tail, walls: 0, reach: 0.8, flicker: G.flicker || 0 });
    runs.push(h); return h;
  }
  function stop(h) { if (h.landed >= 0) return; h.landed = now.value; const e = h.lamp, t = X.now - e.born; e.hold = Math.max(0, t - e.rise); e.life = e.rise + e.hold + e.fade; }
  function advance(h, x, y, z) {
    const a = h.head, d = Math.hypot(x - a.x, z - a.z); h.last.copy(a); h.head.set(x, y, z); h.step = d; h.len += d;
    const p0 = h.pts[0], L = Math.hypot(x - p0.x, z - p0.z); if (L > 0.02) { h.dx = (x - p0.x) / L; h.dz = (z - p0.z) / L; }
    const was = h.pts[h.pts.length - 1]; h.pts.push({ x, y, z, s: h.len, t: now.value }); if (h.pts.length > 400) h.pts.splice(1, 1);
    for (let i = 1; i < NT; i++) if (h.times[i] > 1e8 && i * STRIDE <= h.len) h.times[i] = lerp(was.t, now.value, d > 0 ? clamp01((i * STRIDE - (h.len - d)) / d) : 1);
  }
  // A piece sets off: follow(style, colours, P) gives { at(x, y, z), land() }. Where it stands still the trail ends, and a
  // new one begins when it moves on.
  function follow(style, colors, P) {
    const f = { style, P, cs: (colors && colors.length ? colors : ['#ffffff']).map(tone), run: null, pos: null, moved: 0 };
    return {
      at(x, y, z) {
        const p = f.pos; f.pos = { x, y, z }; if (!p) return; const d = Math.hypot(x - p.x, z - p.z);
        if (d < 0.004) { if (f.run && X.now - f.moved > 110) { stop(f.run); f.run = null; } return; }
        f.moved = X.now; now.value = X.now / 1000; if (!f.run || f.run.landed >= 0) f.run = begin(f, p.x, p.y + 0.16 + 0.2 * P, p.z);
        advance(f.run, x, y + 0.16 + 0.2 * P, z); if (f.run.S.move) f.run.S.move(f.run, X.now); o.wake();
      },
      land() { const h = f.run; if (!h || h.landed >= 0) return; stop(h); if (h.S.land && h.len > 0.5) h.S.land(h); f.run = null; },
    };
  }
  function step(dt) {
    now.value = X.now / 1000; stepPoints(dt);
    for (let i = runs.length - 1; i >= 0; i--) {
      const h = runs[i], G = h.S.glow, t = now.value; if (h.landed < 0 && X.now - (h.pts[h.pts.length - 1].t * 1000) > 400) stop(h);
      const since = h.landed < 0 ? 0 : t - h.landed, lit = since < G.tail * 5, lies = h.mark && since < h.life, flies = h.air && since < Math.max(...h.strands.map((s) => s.life));
      if (!lit && !lies && !flies) { for (const k of ['light', 'mark', 'air']) if (h[k]) h[k].visible = false; runs.splice(i, 1); continue; }
      const p0 = h.pts[0], T = h.times;
      for (const k of ['light', 'mark']) { const m = h[k]; if (!m) continue; m.visible = k === 'light' ? lit : lies; if (!m.visible) continue; const u = m.material.uniforms; u.uA.value.set(p0.x, p0.z, h.dx, h.dz); u.uL.value.set(h.len, h.landed < 0 ? -1 : since, 1, 0); for (let j = 0; j < NT; j++) u.uT.value[j] = T[j] > 1e8 ? (h.landed < 0 ? t : h.landed) : T[j]; }
      if (h.light) { const u = h.light.material.uniforms; u.uL.value.z = G.gain * (0.55 + 0.45 * h.P); u.uHead.value.set((G.head / G.gain) * smooth(0, 0.07, t - p0.t) * (h.landed < 0 ? 1 : Math.exp(-since / (0.5 * G.tail))), 1.25 * G.r); }
      if (h.air) { if (flies) weave(h); else h.air.visible = false; }
      if (h.landed < 0) { h.lamp.x = h.head.x; h.lamp.y = h.head.y + 0.25; h.lamp.z = h.head.z; }
    }
  }
  const active = () => runs.length > 0 || points.length > 0;
  function clear() { for (const h of runs) for (const k of ['light', 'mark', 'air']) if (h[k]) h[k].visible = false; runs.length = 0; points.length = 0; if (pointM) pointM.visible = false; }
  return { follow, step, active, clear, films: (style) => wayStyle(style).films || [], styles: Object.keys(WAYS) };
}
if (typeof module !== 'undefined') module.exports = ChacklateTrails;
