// The wins: every family of elements3d.js at the size of the room, for ten seconds (STORM_MS), and the
// blow that the beaten king takes before he falls. This file says what happens when; what it is made of
// is the kit in fx3d.js.
//
// A win starts where the beaten king fell and ends with the winner. What is big (columns, clouds, whirls
// of fire, rockets) stands behind and beside the board as the eye sees it, so the pieces are never
// hidden, and nothing dims the screen. Bright flashes keep half a second apart.
//
// A storm: { films (fetched when it is equipped), start(e), run(e, t, dt), end(e) }; e: the winner's king
// (x, z), the beaten one (kx, kz), the pieces standing on the board (men: { x, z, h, own }), colours and
// form as for a capture, t in ms, and `back`, which way is straight behind the board for the eye.
function ChacklateWins(X, h) {
  const { THREE, TAU, rnd, clamp01, lerp, smooth, tone } = X, { V, UP, pick, bell, cols, per, every, once, cloud, fling, shake, ember, burstOf, glitter, floorY, COCOA, GRAIN } = h;
  const GOLD = ['#ffd98a', '#e8b65c', '#fff0c4', '#c98f35'];
  const TABLE = floorY(20, 20), RIM = 4.56, LIP = 0.064, OFF = 5.55, W = {}, ease = (k) => smooth(0, 1, k);
  const wrap = (s) => ((s % 1) + 1) % 1, qOf = (ax, a) => new THREE.Quaternion().setFromAxisAngle(ax, a), XX = V(1, 0, 0);
  // places: round the edge of the board (s from 0 to 1; r: how far out), and behind it (a: how far to the side, in radians)
  const rim = (s, r) => { s = wrap(s) * 4; const i = Math.floor(s), f = ((s - i) * 2 - 1) * r; return i === 0 ? [f, r] : i === 1 ? [r, -f] : i === 2 ? [-f, -r] : [-r, f]; };
  const rimOf = (x, z) => { const m = Math.max(Math.abs(x), Math.abs(z), 0.01), a = x / m, b = z / m; return (Math.abs(b) >= Math.abs(a) ? (b > 0 ? (a + 1) / 2 : 2 + (1 - a) / 2) : a > 0 ? 1 + (1 - b) / 2 : 3 + (b + 1) / 2) / 4; };
  const apart = (a, b) => Math.abs(wrap(a - b + 0.5) - 0.5) * 2;
  const behind = (e, a, r) => [Math.sin(e.back + a) * r, Math.cos(e.back + a) * r], depth = (e, x, z) => x * Math.sin(e.back) + z * Math.cos(e.back);
  // a bright flash; one that comes too soon after another swells up softly instead
  const lit = (e, f) => { if (e.t - e.lastLit < 520) return X.flash(Object.assign({}, f, { rise: Math.max(170, f.rise || 0), power: f.power * 0.5 })); e.lastLit = e.t; return X.flash(f); };
  // a ring of light that runs out over the board and on over the table
  const halo = (x, z, r, q) => { for (const y of [LIP, TABLE]) X.trace('ring', Object.assign({ x, z, y, r, life: 1100, grow: 1000, fadeIn: 30, fadeOut: 560, a: 0.6 }, q)); };
  // the winner's men, for light that jumps from one to the next
  const own = (e) => e.men.filter((m) => m.own);

  // ------------------------------------------------------------------ Fire Storm
  // Fire runs round the edge of the board both ways from the fallen king, the corners blow up as it passes, two whirls of
  // fire rise at the sides and walk in behind the board until they burst, and it rains embers.
  const RUN = 2200;
  function fireball(e, x, y, z, s, calm) {
    for (const [k, d, dx] of [[1, 0, 0], [0.7, 60, 0.32]]) X.play('fire', { x: x + dx * s, y, z, s: s * k, s1: s * k * 1.12, delay: d, pull: 0.5, tint: '#584a42', gain: 0.42, gain1: 0.26, er: 0.85, erFrom: 0.4, a: 0.92 });
    X.sparks(70, { x, y: y + 0.5 * s, z, r: 0.25, speed: 6.4, low: 0.1, high: 1.4, life: 1.6, size: 0.04, colors: ['#ffb347', '#ff7a20', '#ffe0a0'], gain: 3, streak: 0.045 });
    if (!calm) { lit(e, { x: x * 0.85, y: y + 1.6, z: z * 0.85, color: '#ff9a4a', power: 42, rise: 30, hold: 60, fade: 720, flicker: 0.2, reach: 2, walls: 1.6 }); shake(0.035); }
  }
  W.fire = { films: ['fire', 'flame', 'burn', 'puff', 'wisp'],
    start(e) {
      e.s0 = rimOf(e.kx, e.kz); e.n = X.count(64); e.i = 0; e.w = [];
      X.trace('seam', { r: 5.2, half: RIM, y: LIP, start: e.s0, grow: RUN, life: 9700, cool: 0.3, c0: '#120806', c1: '#ff6416', fadeIn: 20, fadeOut: 1500 });
      X.flash({ x: 0, y: 3, z: 0, color: '#ff8436', power: 12, rise: 1600, hold: 5300, fade: 2400, flicker: 0.35, reach: 3 });
    },
    run(e, t, dt) {
      const q = clamp01(t / RUN);
      while (e.i < e.n && (e.i + 0.5) / e.n <= q) {
        const i = e.i++, s = e.s0 + (i % 2 ? 0.5 : -0.5) * (i + 0.5) / e.n, [x, z] = rim(s, RIM), front = depth(e, x, z) < -2, b0 = rnd(0.5, 0.95) * (front ? 0.5 : 1), f0 = rnd(0, TAU), life = 8500 + rnd(-900, 700) - t;
        const burn = (kind, b, gain, k) => X.play(kind, { x: x * k, y: LIP - 0.03, z: z * k, s: 0.01, life, fadeIn: 0.02, fadeOut: 0.18, up: 1, gain, pull: 0.12, er: 0.7, erFrom: 0.8, a: 0.92, follow(p, k2, ms) { const u = Math.exp(-Math.pow((e.t - 6300) / 420, 2)); p.s = p.s1 = b * smooth(0, 420, ms) * (1 + 0.14 * Math.sin(ms / 170 + f0) + 0.5 * u) * (1 - 0.55 * smooth(0.8, 1, k2)); } });
        burn('flame', b0, 0.5, 1); if (i % 4 === 0 && !front) burn('burn', b0 * 1.3, 0.42, 1.02);
        X.sparks(4, { x, y: 0.1, z, speed: 2.4, low: 0.5, high: 1.5, life: 0.9, size: 0.03, colors: ['#ffb347', '#ff7a20'], gain: 2.6 });
      }
      for (let c = 0; c < 4; c++) once(e, 'c' + c, apart(c / 4, e.s0) * RUN, t, () => { const [x, z] = rim(c / 4, OFF); fireball(e, x, TABLE, z, 0.66); });
      once(e, 'whirls', 2300, t, () => { for (const sd of [-1, 1]) e.w.push(X.whirl({ h: 5.6, r0: 0.26, r1: 1.15, flare: 1.7, sway: 0.34, spin: 1.7, a: 0.9, twist: 5.5, c0: '#ffb850', c1: '#d03206', hot: 1.5, life: 4300, fadeIn: 800, fadeOut: 400, follow(w, k) { const [x, z] = behind(e, sd * (1.8 - 1.56 * ease(k)), 6.3); w.x = x; w.z = z; } })); });
      if (t > 2300 && t < 6300) for (const w of e.w) {
        if (every(e, 'f' + e.w.indexOf(w), 105, t)) { const g0 = rnd(0, TAU), s = rnd(0.34, 0.6); X.play('flame', { x: w.x, y: TABLE, z: w.z, s, s1: s * 0.7, life: 800, fadeIn: 0.2, fadeOut: 0.5, up: 0.8, gain: 0.5, pull: 0.3, er: 0.6, follow(p, k) { const r = 0.3 + 0.7 * k, g = g0 + 7 * k; p.x = w.x + Math.cos(g) * r; p.z = w.z + Math.sin(g) * r; p.y = TABLE + 2.6 * k; } }); }
        for (let i = per(e, 'we', 60, dt); i > 0; i--) { const g = rnd(0, TAU), y = rnd(0.2, 4), r = 0.4 + y * 0.2; X.spark(w.x + Math.cos(g) * r, y, w.z + Math.sin(g) * r, -Math.sin(g) * 3.4, rnd(0.8, 2.6), Math.cos(g) * 3.4, rnd(0.5, 1.1), 0.036, pick(['#ffb347', '#ff7a20', '#ffe0a0']), { g: -0.3, drag: 0.7, streak: 0.04, gain: 2.6 }); }
      }
      // they meet behind the board and go up in one great ball of fire; embers rain on the table
      once(e, 'burst', 6250, t, () => { const [x, z] = behind(e, 0, 6.3), L = [Math.cos(e.back), -Math.sin(e.back)]; for (const [u, y, s, d] of [[0, 0.1, 1.35, 0], [-1.9, 0.5, 0.95, 60], [1.9, 0.5, 0.95, 90], [0.5, 1.8, 0.9, 130]]) X.play('fire', { x: x + L[0] * u, y, z: z + L[1] * u, s, s1: s * 1.25, delay: d, f1: 40, life: 1150, pull: 0.5, tint: '#4a3c34', gain: 0.5, gain1: 0.3, er: 1, erFrom: 0.3, a: 0.8, fadeOut: 0.5 }); for (let i = 0; i < 9; i++) { const u = (i - 4) * 0.62; X.play('flame', { x: x + L[0] * u, y: TABLE, z: z + L[1] * u, s: 0.5, s1: rnd(1.5, 2.3) * (1 - 0.1 * Math.abs(i - 4)), life: 900 + rnd(0, 300), delay: rnd(0, 120), fadeIn: 0.06, fadeOut: 0.55, up: 1, gain: 0.6, pull: 0.3, er: 0.8, erFrom: 0.3 }); } X.sparks(90, { x, y: 1.4, z, r: 0.4, ball: true, speed: 9, life: 1.5, size: 0.05, colors: ['#ffb347', '#ff7a20', '#ffe0a0'], gain: 3.2, streak: 0.05, g: 3, drag: 1.2 });
        for (let i = X.count(330); i > 0; i--) { const g = rnd(0, TAU), v = rnd(1, 9); X.spark(x, rnd(1, 4), z, Math.cos(g) * v, rnd(1, 7), Math.sin(g) * v, rnd(1.6, 3.6), rnd(0.028, 0.055), pick(['#ffb347', '#ff7a20', '#ffd890']), { g: 1.7, drag: 0.9, flutter: 0.2, streak: 0.012, twinkle: 0.6, gain: 2.8, white: 0.6 }); }
        lit(e, { x: x * 0.6, y: 3.4, z: z * 0.6, color: '#ffa050', power: 52, rise: 40, hold: 120, fade: 1400, flicker: 0.2, reach: 3.4, walls: 2 }); shake(0.06); });
      if (t < 8300) for (let i = per(e, 'em', 90, dt); i > 0; i--) { const [x, z] = rim(e.s0 + rnd(-0.5, 0.5) * q, RIM); ember(x, rnd(0.1, 0.7), z, 0.04, 2.6, 2.4); }
      if (t > 7900 && t < 9500 && every(e, 'smoke', 170, t)) { const [x, z] = rim(rnd(0, 1), RIM); X.play('wisp', { x, y: 0, z, s: 0.5, s1: 0.95, life: 2200, a: 0.42, tint: '#544c46', up: 1, fadeIn: 0.25, fadeOut: 0.55, er: 0.5, pull: 0.2 }); }
    },
  };

  // ------------------------------------------------------------------ Lightning Storm
  // A bank of cloud rolls in behind the board, lit from inside; it rains, bolts strike round the table, fire runs along the edge
  // of the board, and at last the winning king draws the lightning down and passes it on to his men.
  const BLUE = tone('#6f97ff');
  const over = (p, q, w, life, n) => { const b = X.bolt(p, q, { width: w, life, branches: n, rough: 0.24, color: BLUE, deep: 4 }); for (const l of b.lines) for (const v of l.p) v.y = floorY(v.x, v.z) + 0.03 + Math.abs(v.y - p.y) * 0.3; };
  function strike(e, x, y, z, w, flat) {
    const top = V(x * 1.06 + rnd(-1.2, 1.2), 7, z * 1.06 + rnd(-1.2, 1.2)), foot = V(x, y, z); X.bolt(top, foot, { width: w, life: 620, branches: 9, rough: 0.17, color: BLUE, deep: 6 }); X.bolt(top.clone().add(V(rnd(-1, 1), 0, rnd(-1, 1))), foot, { width: w * 0.5, life: 430, branches: 4, rough: 0.2, color: BLUE, deep: 6 });
    lit(e, { x: x * 0.92, y: Math.max(1.6, y + 1.8), z: z * 0.92, color: '#aec6ff', power: 46, rise: 16, hold: 50, fade: 560, walls: 2, reach: 3.2 }); X.sparks(48, { x, y: y + 0.05, z, r: 0.08, speed: 5, low: 0, high: 1.3, life: 1, size: 0.028, colors: ['#cfe0ff', '#8fb0ff', '#ffffff'], gain: 3.4, streak: 0.04 }); shake(0.03);
    if (flat) { X.trace('star', { x, z, r: 1.1, life: 4800, heat: 1500, grow: 80, c0: '#0c0b10', c1: '#7fa4ff', fadeIn: 50, fadeOut: 1400 }); for (let i = 0; i < 5; i++) { const g = rnd(0, TAU), r = rnd(0.9, 2); over(V(x, y + 0.03, z), V(x + Math.cos(g) * r, y + 0.03, z + Math.sin(g) * r), 0.036, rnd(240, 420), 1); } }
  }
  W.lightning = { films: ['puff', 'mist', 'wisp'],
    start(e) {
      // one heavy bank of cloud, and torn rags that hang from it
      const n = X.count(34); for (let i = 0; i < n; i++) { const a = lerp(-1.8, 1.8, (i + rnd(0, 1)) / n), r = rnd(6.8, 9), [x, z] = behind(e, a, r), s = rnd(0.95, 1.5), v = rnd(0.12, 0.4); X.play('puff', { x, y: rnd(4.9, 6), z, up: -1, s: s * 0.8, s1: s, life: 8700 + rnd(-600, 800), f0: rnd(26, 40), fps: 1.4, fadeIn: 0.13, fadeOut: 0.2, a: 0.95, tint: pick(['#5c6479', '#6f788e', '#4b5265', '#7b849a']), pull: 0.1, vx: Math.cos(e.back + a) * v, vz: -Math.sin(e.back + a) * v, drag: 0, rot: rnd(-0.5, 0.5), spin: rnd(-0.04, 0.04), er: 0.5, erFrom: 0.6 }); }
      for (let i = X.count(24), m = i; i > 0; i--) { const a = lerp(-1.7, 1.7, (i - rnd(0, 1)) / m), [x, z] = behind(e, a, rnd(6.4, 8)), v = rnd(0.2, 0.6); X.play('mist', { x, y: rnd(3.5, 4.5), z, up: -1, s: rnd(0.4, 0.6), s1: rnd(0.7, 1), life: 8200 + rnd(-800, 800), delay: rnd(0, 500), f0: rnd(4, 12), fps: 1.3, a: 0.62, tint: pick(['#6c7590', '#838ca6', '#596179']), fadeIn: 0.18, fadeOut: 0.25, pull: 0.1, vx: Math.cos(e.back + a) * v, vz: -Math.sin(e.back + a) * v, drag: 0 }); }
      const [x, z] = rim(rimOf(e.kx, e.kz), OFF), B = (a, r) => behind(e, a, r); e.plan = [[300, x, z], [900, ...B(-0.75, 6.3)], [1450, ...B(0.7, 6.5)], [2050, ...B(-1.4, 6.1)], [2600, ...B(0.25, 6.2)], [3200, ...B(1.35, 6)], [3800, ...B(-0.35, 6.4)], [4400, ...B(0.95, 6.3)]]; e.s0 = rimOf(e.kx, e.kz);
    },
    run(e, t, dt) {
      e.plan.forEach(([at, x, z], i) => once(e, 'b' + i, at, t, () => strike(e, x, TABLE, z, 0.19, true)));
      // between the bolts it glows inside the cloud
      if (t < 7600 && every(e, 'glow', 640, t) && e.t - e.lastLit > 260) { const [x, z] = behind(e, rnd(-1.3, 1.3), rnd(6.5, 8)); X.flash({ x, y: rnd(4, 5.4), z, color: '#8fa8ff', power: 15, rise: 90, hold: 40, fade: 420, reach: 2.4, flicker: 0.5 }); }
      if (t < 7800) for (let i = per(e, 'rain', 210 * smooth(200, 1100, t), dt); i > 0; i--) { const [x, z] = [rnd(-9, 9), rnd(-9, 9)]; X.spark(x, 6.4, z, -0.8, -15, 0.3, 0.45, 0.0075, '#9fb6e6', { g: 0, drag: 0, streak: 0.045, gain: 0.85, white: 0 }); if (i % 2) X.spark(x * 0.8, floorY(x * 0.8, z * 0.8) + 0.02, z * 0.8, rnd(-0.6, 0.6), rnd(0.6, 1.4), rnd(-0.6, 0.6), 0.22, 0.012, '#b8cbf0', { gain: 0.9, white: 0, streak: 0.02 }); }
      // it runs along the edge of the board, both ways, to the winner's side
      if (t > 4900 && t < 6250 && every(e, 'run', 36, t)) { const k = (t - 4900) / 1350 / 2; for (const sd of [-1, 1]) { const a = rim(e.s0 + sd * k, RIM), b = rim(e.s0 + sd * (k + 0.03), RIM), c = rim(e.s0 + sd * Math.max(0, k - 0.05), RIM); X.bolt(V(a[0], 0.12, a[1]), V(b[0], 0.12, b[1]), { width: 0.09, life: 260, branches: 1, rough: 0.3, color: BLUE, deep: 4 }); X.bolt(V(c[0], 0.12, c[1]), V(a[0], 0.12, a[1]), { width: 0.06, life: 200, branches: 0, rough: 0.3, color: BLUE, deep: 4 }); X.sparks(5, { x: a[0], y: 0.1, z: a[1], speed: 3.4, low: 0.2, high: 1.4, life: 0.8, size: 0.026, colors: ['#cfe0ff', '#8fb0ff'], gain: 3.2 }); } if (every(e, 'runlit', 200, t)) { const a = rim(e.s0 + k, 3); X.flash({ x: a[0], y: 1.2, z: a[1], color: '#9db8ff', power: 11, rise: 90, fade: 260, reach: 2 }); } }
      // the king draws it down
      const top = V(e.x, e.top, e.z); once(e, 'king', 6500, t, () => { strike(e, e.x, e.top, e.z, 0.24); for (let i = 0; i < 2; i++) X.bolt(V(e.x + rnd(-3, 3), 7, e.z + rnd(-3, 3)), top, { width: 0.07, life: 420, branches: 5, rough: 0.18, color: BLUE, deep: 6 }); halo(e.x, e.z, 4.6, { life: 900, grow: 840, c0: '#7fa4ff', fadeIn: 20, fadeOut: 420, a: 0.8 }); X.trace('glow', { x: e.x, z: e.z, r: 2, life: 2600, c0: '#6f97ff', grow: 120, fadeOut: 2000, a: 0.7 }); e.near = own(e).sort((p, q) => Math.hypot(p.x - e.x, p.z - e.z) - Math.hypot(q.x - e.x, q.z - e.z)).slice(0, 12); });
      (e.near || []).forEach((m, i) => once(e, 'm' + i, 6640 + i * 85, t, () => { const p = V(m.x, m.h, m.z); X.bolt(top, p, { width: 0.05, life: 300, branches: 1, rough: 0.22, color: BLUE, deep: 5 }); X.sparks(12, { x: p.x, y: p.y, z: p.z, speed: 2.4, life: 0.8, size: 0.024, colors: ['#cfe0ff', '#8fb0ff'], gain: 3.2 }); }));
      if (t > 6600 && t < 8800 && every(e, 'elmo', 60, t)) { const m = Math.random() < 0.4 || !e.near.length ? { x: e.x, z: e.z, h: e.top } : pick(e.near), g = rnd(0, TAU), p = V(m.x, m.h * 0.98, m.z); X.bolt(p, V(m.x + Math.cos(g) * 0.3, m.h * rnd(0.3, 1.2), m.z + Math.sin(g) * 0.3), { width: 0.02, life: 130, branches: 0, rough: 0.34, color: BLUE, deep: 4 }); X.spark(p.x, p.y, p.z, 0, 0, 0, 0.12, 0.13, '#9db8ff', { g: 0, streak: 0, gain: 2.2, white: 0.6 }); }
    },
  };

  // ------------------------------------------------------------------ Petal Storm
  // The wind carries petals in from behind, they go round and round the table, close in on the winning king, rise above him
  // and burst, and the board is covered in blossom.
  W.petals = { films: [],
    start(e) {
      const c = e.c = cols(e, ['#ff9fb8', '#ffc4d4', '#ffe4ec', '#e86a8a']); e.P2 = 4700; e.P3 = 6300; e.dt = 0.016;
      e.wind = (b) => {
        if (b.tag !== e) return; const t = e.t; if (t > e.P3) return; const g = smooth(e.P2, e.P3 - 300, t), cx = e.x * g, cz = e.z * g, x = b.x - cx, z = b.z - cz, r = Math.hypot(x, z) + 1e-3, j = Math.floor(b.seed * 3 / TAU) % 3, u = (b.seed * 7) % 1, v = (b.seed * 13) % 1, ph = Math.atan2(z, x) + j * TAU / 3 - t / 1500;
        const R = lerp(5.2 + 0.9 * Math.sin(ph + 1) + 0.9 * (u - 0.5), 0.35 + 0.3 * b.y + 0.3 * u, g), s = lerp(5, 7.4, g), yt = lerp(1.55 + 1.2 * Math.sin(ph) + 0.8 * (v - 0.5), 0.6 + 3.6 * v, g), k = (R - r) * lerp(2.4, 6, g), c = 1 - Math.exp(-e.dt * lerp(3.5, 16, g));
        b.vx += (-z / r * s + x / r * k - b.vx) * c; b.vz += (x / r * s + z / r * k - b.vz) * c; b.vy += ((yt - b.y) * 2.2 + 0.74 - b.vy) * c; b.rest = false;
      };
      X.flash({ x: 0, y: 4, z: 0, color: c[1] || c[0], power: 7, rise: 1400, hold: 5200, fade: 2200, reach: 2 }); for (let i = X.count(50); i > 0; i--) petal(e, e.kx + rnd(-0.4, 0.4), rnd(0.2, 1.4), e.kz + rnd(-0.4, 0.4), rnd(-1.5, 1.5), rnd(1, 3.4), rnd(-1.5, 1.5));
    },
    run(e, t, dt) {
      e.dt = dt; if (t < 4300) for (let i = per(e, 'p', 165, dt); i > 0; i--) { const sd = Math.random() < 0.5 ? -1 : 1, [x, z] = behind(e, sd * rnd(0.7, 1.7), rnd(7, 9)); petal(e, x, rnd(0.6, 4.2), z, -z * 0.5, rnd(-0.5, 1), x * 0.5); }
      if (t < 7000) for (let i = per(e, 'g', 40, dt); i > 0; i--) { const g = rnd(0, TAU), r = rnd(3, 6.5); X.spark(Math.cos(g) * r, rnd(0.3, 4), Math.sin(g) * r, -Math.sin(g) * 2.6, rnd(-0.2, 0.6), Math.cos(g) * 2.6, rnd(0.9, 1.8), 0.026, '#fff2e4', { g: -0.1, drag: 0.4, flutter: 0.1, streak: 0, twinkle: 1.2, gain: 1.9 }); }
      once(e, 'burst', e.P3, t, () => {
        for (const b of X.bits('petal')) if (b.tag === e) { const x = b.x - e.x, z = b.z - e.z, g = Math.atan2(z, x) + rnd(-0.5, 0.5), v = rnd(2.5, 9); b.vx = Math.cos(g) * v; b.vz = Math.sin(g) * v; b.vy = rnd(1, 6); b.rest = false; }
        X.sparks(120, { x: e.x, y: 3, z: e.z, ball: true, speed: 5.5, life: 2, g: 1.6, drag: 1.7, size: 0.032, streak: 0.02, twinkle: 1, gain: 2.6, colors: ['#fff6f0', e.c[1] || e.c[0], e.c[0]] }); lit(e, { x: e.x, y: 3, z: e.z, color: '#ffd8e0', power: 26, rise: 50, hold: 120, fade: 1500, reach: 2.6, walls: 1.5 }); halo(e.x, e.z, 4.8, { life: 1300, grow: 1200, c0: e.c[0], fadeOut: 600 });
      });
    },
  };
  function petal(e, x, y, z, vx, vy, vz) { const s = rnd(0.14, 0.25); return X.bit('petal', { x, y, z, vx, vy, vz, s: [s, s * rnd(1.15, 1.4), s], way: 'flutter', color: pick(e.c), shade: rnd(0.9, 1.1), spin: rnd(3, 9), life: Math.max(1600, 9900 - e.t + rnd(-900, 500)), gone: 800, tag: e }); }

  // ------------------------------------------------------------------ Stone Whirlwind
  // Stones whirl up round the table and build a colonnade behind the board, drum on drum; fires are lit on top of it, and it
  // falls to dust from the top down.
  W.stone = { films: ['mist', 'puff', 'flame'],
    start(e) {
      const light = (e.colors && e.colors[0]) || e.el.stone || '#d8ccb8', dark = (e.colors && e.colors[1]) || tone(light).clone().multiplyScalar(0.62); e.dust = e.el.dust || '#cfc2ac'; e.stones = []; e.tops = [];
      const N = X.amount() > 0.7 ? 7 : 5, D = 5, HD = 0.66, mid = (N - 1) / 2, P = []; for (let i = 0; i < N; i++) P.push(behind(e, (i - mid) * 0.40, 6.6));
      const whole = 8100, tint = () => tone(light).clone().lerp(tone(dark), rnd(0, 0.35)), q1 = new THREE.Quaternion();
      // one block: it goes round with the whirl until its time comes, flies to its place and drops onto it
      const block = (kind, x, y, z, s, turn, land, fall) => {
        const g0 = rnd(0, TAU), y0 = rnd(0.7, 3), sp = rnd(1.5, 2), rr = rnd(6, 7), ph = rnd(0, TAU), ax = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), up = qOf(UP, turn), from = V(0, 0, 0), at = V(0, 0, 0), go = land - (kind === 'lintel' ? 1100 : 760), rnd2 = rnd(-1, 1), far = kind === 'lintel', late = far ? go - 900 : 0, orbit = (ms, v) => { if (far) { const [fx, fz] = behind(e, rnd2 * 1.5, 13); return v.set(fx, lerp(-3, 2.4, smooth(late, go, ms)), fz); } const g = g0 + ms / 1000 * sp, k = smooth(0, 800, ms), near = smooth(0.1, 0.75, -Math.cos(g - e.back)); return v.set(Math.sin(g) * rr, lerp(TABLE - 0.6, lerp(y0 + 0.5 * Math.sin(ms / 420 + ph), TABLE + 0.3, near), k), Math.cos(g) * rr); };
        const b = X.bit(kind, { way: 'stay', s, color: tint(), life: fall - late, delay: late, gone: 130, grow: 300, pose(b2, ms) {
          ms += late; if (ms < go) { orbit(ms, at); b2.q.setFromAxisAngle(ax, ms / 1000 * 2.4); } else if (ms < land) { const k = (ms - go) / (land - go), f = Math.min(1, k / 0.82); orbit(go, from); at.lerpVectors(from, V(x, y + 0.55, z), ease(f)); at.y += 0.9 * bell(f) ; if (k > 0.82) at.y = y + 0.55 * (1 - Math.pow((k - 0.82) / 0.18, 2)); b2.q.setFromAxisAngle(ax, go / 1000 * 2.4).slerp(up, ease(f)); } else { at.set(x, y, z); b2.q.copy(up); if (!b2.down) { b2.down = true; thud(e, x, y - (kind === 'drum' ? s[1] / 2 : 0), z, s[0]); } }
          b2.x = at.x; b2.y = at.y; b2.z = at.z; } }); e.stones.push(b); return b;
      };
      P.forEach(([x, z], i) => { const ord = Math.round(Math.abs(i - mid) * 2) ? (mid - Math.abs(i - mid)) * 2 + (i > mid ? 1 : 0) : N - 1; for (let j = 0; j < D; j++) { const r = 0.36 - 0.012 * j; block('drum', x, TABLE + HD * (j + 0.5), z, [r, HD, r], rnd(0, TAU), 1250 + ord * 210 + j * 300, whole + 120 * (D - j) + 60 * i); } block('capital', x, TABLE + HD * D, z, [0.31, 0.33, 0.31], -Math.atan2(z, x), 1250 + ord * 210 + D * 300 + 60, whole + 30 * i); e.tops.push([x, TABLE + HD * D + 0.28, z]); });
      for (let i = 0; i + 1 < N; i++) { const [a, b] = [P[i], P[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); block('lintel', (a[0] + b[0]) / 2, TABLE + HD * D + 0.277, (a[1] + b[1]) / 2, [l * 0.985, 0.44, 0.5], Math.atan2(-(b[1] - a[1]), b[0] - a[0]), 4300 + Math.abs(i - mid + 0.5) * 190, whole - 200 + 50 * i); }
      X.whirl({ x: 0, z: 0, y: TABLE, h: 3.4, r0: 6.2, r1: 7.8, flare: 1.2, sway: 0.2, spin: 0.34, a: 0.4, twist: 2.4, open: 1, c0: e.dust, c1: dark, life: 5200, fadeIn: 900, fadeOut: 1800 });
      for (let i = X.count(110); i > 0; i--) { const g0 = rnd(0, TAU), r = rnd(5.3, 7.4), y = rnd(0.1, 3.4), sp = rnd(1.5, 2.4), s = rnd(0.02, 0.09), stop = rnd(3600, 5000); X.bit('chip', { s, color: tint(), life: stop + 2200, grow: 500, spin: 9, way: 'fall', g: 9, pose(b, ms, d) { if (ms < stop) { const g = g0 + ms / 1000 * sp; b.x = Math.sin(g) * r; b.z = Math.cos(g) * r; b.y = lerp(TABLE, y + 0.3 * Math.sin(ms / 300 + g0), smooth(0, 900, ms)); b.vx = Math.cos(g) * sp * r * 0.5; b.vz = -Math.sin(g) * sp * r * 0.5; b.vy = 0; b.q.premultiply(q1.setFromAxisAngle(b.ax, 6 * d)); } else b.pose = null; } }); }
      for (let i = X.count(16); i > 0; i--) { const g = rnd(0, TAU); X.play('mist', { x: Math.cos(g) * 6, y: TABLE, z: Math.sin(g) * 6, vx: -Math.sin(g) * 2.4, vz: Math.cos(g) * 2.4, drag: 0.5, s: 0.3, s1: 0.75, life: 2600, delay: rnd(0, 1600), f0: 2, fps: 7, a: 0.5, tint: e.dust, fadeIn: 0.2, fadeOut: 0.6, pull: 0.3 }); }
    },
    run(e, t) {
      e.tops.forEach(([x, y, z], i) => once(e, 'fire' + i, 5300 + 70 * i, t, () => { const s = 0.86, f0 = rnd(0, TAU), yy = y + 0.44; X.bit('lamp', { way: 'stay', x, y: yy, z, s: [0.4, 0.4, 0.4], color: '#b8863a', life: 8000 - t, gone: 200, grow: 160, pose(b) { b.q.identity(); } }); X.play('flame', { x, y: yy + 0.05, z, s: 0.01, life: 8050 - t, fadeIn: 0.05, fadeOut: 0.12, up: 1, gain: 0.55, pull: 0.1, er: 0.5, follow(p, k, ms) { p.s = p.s1 = s * smooth(0, 500, ms) * (1 + 0.14 * Math.sin(ms / 150 + f0) + 0.55 * Math.exp(-Math.pow((e.t - 6600) / 380, 2))); } }); X.sparks(20, { x, y: yy + 0.1, z, speed: 2.8, low: 0.6, high: 1.5, life: 0.9, size: 0.026, colors: ['#ffb347', '#ffe0a0'], gain: 2.8 }); }));
      once(e, 'light', 5350, t, () => { const [x, z] = behind(e, 0, 3.6); lit(e, { x, y: 3.6, z, color: '#ffc27a', power: 24, rise: 300, hold: 2000, fade: 1100, flicker: 0.3, reach: 2.6, walls: 1.4 }); glitter(e.x, 2, e.z, 60, 1.6, ['#ffe6b0', '#fff6dc', '#f0c060']); });
      once(e, 'flare', 6500, t, () => { const [x, z] = behind(e, 0, 3.6); for (const [a, y, b] of e.tops) X.sparks(26, { x: a, y: y + 0.6, z: b, r: 0.1, speed: 4.4, low: 0.5, high: 1.5, life: 1.7, size: 0.032, colors: ['#ffb347', '#ffe0a0', '#ff8a30'], gain: 3, streak: 0.035 }); lit(e, { x, y: 4, z, color: '#ffbf70', power: 34, rise: 120, hold: 200, fade: 900, flicker: 0.2, reach: 3, walls: 1.8 }); });
      // as each block goes, it goes to dust
      for (const b of e.stones) { if (b.dusted || X.now - b.born < b.life - 150) continue; b.dusted = true; X.play('mist', { x: b.x, y: b.y - 0.2, z: b.z, s: 0.26, s1: 0.6, life: 1800, f0: 1.5, tint: e.dust, a: 0.66, fadeOut: 0.7, pull: 0.3, vy: -0.5 }); fling('chip', 9, b.x, b.y, b.z, { up: 1.4, out: 1.4, r: 0.3, ry: 0.3, s0: 0.02, s1: 0.085, color: [b.color, '#8c8070'], life: 1900 }); if (every(e, 'rumble', 120, t)) shake(0.02); }
    },
  };
  function thud(e, x, y, z, r) { if (e.calm !== undefined) return; shake(0.022); for (let i = X.count(3); i > 0; i--) { const g = rnd(0, TAU); X.play('mist', { x: x + Math.cos(g) * r * 0.9, y: y - 0.08, z: z + Math.sin(g) * r * 0.9, vx: Math.cos(g) * 0.7, vz: Math.sin(g) * 0.7, drag: 2, s: 0.1, s1: 0.24, life: 900, f0: 2, tint: e.dust, a: 0.5, fadeOut: 0.7, pull: 0.3 }); } fling('chip', 4, x, y, z, { up: 1, out: 1.5, r, s0: 0.012, s1: 0.035, color: e.dust, life: 1500 }); }

  // ------------------------------------------------------------------ Chocolate Fountain
  // Three golden fountains rise out of the table behind the board. Chocolate wells up, falls from dish to dish and runs round
  // the board until it stands in a lake; gold leaf comes down, and a crown of chocolate goes up round the winner.
  W.melt = { films: ['wisp', 'mist'],
    start(e) {
      e.at = [[0, 6.75, 5.2, 0], [-0.64, 6.55, 3.3, 240], [0.64, 6.55, 3.3, 380]].map(([a, r, h, d]) => { const [x, z] = behind(e, a, r); return { x, z, h, delay: 150 + d }; });
      X.fountain({ list: e.at, rise: 1050, pour: 2000, life: 9600, sink: 1100 });
      const [x, z] = behind(e, 0, 3.4); X.flash({ x, y: 4.2, z, color: '#ffd9a8', power: 16, rise: 900, hold: 6200, fade: 2000, reach: 2.6 });
    },
    run(e, t, dt) {
      const S = [Math.cos(e.back), -Math.sin(e.back)];
      // they come up through the table with a shower of gold
      e.at.forEach((f, i) => { if (t > f.delay && t < f.delay + 1100) for (let n = per(e, 'up' + i, 90, dt); n > 0; n--) { const g = rnd(0, TAU), r = f.h * 0.3; X.spark(f.x + Math.cos(g) * r, TABLE + 0.05, f.z + Math.sin(g) * r, Math.cos(g) * rnd(0.3, 1.6), rnd(1, 4), Math.sin(g) * rnd(0.3, 1.6), rnd(0.7, 1.5), 0.028, pick(GOLD), { g: 5, drag: 0.6, twinkle: 0.8, streak: 0.02, gain: 2.6 }); } once(e, 'stand' + i, f.delay + 900, t, () => { shake(0.02); glitter(f.x, TABLE + f.h * 0.6, f.z, 30, f.h * 0.3, GOLD); }); });
      // the lake: round both sides of the board, closing before it
      once(e, 'lake', 2850, t, () => X.puddle({ x: 0, z: 0, y: TABLE, r: 7.9, color: '#4a230d', rough: 0.08, life: 6700, dry: 1500, sheen: '#2c1408', mirror: 2.6, lake: { half: 5.1, out: 7.5, from: e.back, run: 2500 } }));
      // it bubbles and spits
      if (t > 3600 && t < 8000) for (let i = per(e, 'spit', 7, dt); i > 0; i--) { const g = rnd(0, TAU), [x, z] = rim(rnd(0, 1), rnd(5.7, 6.6)); X.trace('ring', { x, z, y: TABLE + 0.012, r: 0.5, life: 700, grow: 640, c0: '#8a5a34', fadeIn: 20, fadeOut: 420, a: 0.5 }); fling('drop', 7, x, TABLE + 0.02, z, { up: 3.1, out: 0.7, r: 0.06, s0: 0.02, s1: 0.055, way: 'fall', color: COCOA, life: 900 }); }
      if (t > 2200 && t < 8200 && every(e, 'steam', 360, t)) { const f = pick(e.at); X.play('wisp', { x: f.x + rnd(-0.3, 0.3), y: TABLE + f.h * 0.3, z: f.z + rnd(-0.3, 0.3), s: 0.5, s1: 0.95, life: 2600, a: 0.24, tint: '#f4e6d4', up: 1, fadeIn: 0.25, fadeOut: 0.55, er: 0.6, pull: 0.3 }); }
      if (t > 2600 && t < 8400) for (let i = per(e, 'gold', 62, dt); i > 0; i--) { const g = rnd(0, TAU), r = 7 * Math.sqrt(Math.random()), s2 = rnd(0.08, 0.16); X.bit('foil', { x: Math.cos(g) * r, y: 5.6, z: Math.sin(g) * r, vx: rnd(-0.4, 0.4), vz: rnd(-0.4, 0.4), s: [s2, s2 * rnd(0.8, 1.3), s2], way: 'flutter', color: pick(GOLD), spin: rnd(4, 9), life: 9900 - t, gone: 500 }); }
      if (t > 1500 && t < 8800) for (let i = per(e, 'gl', 30, dt); i > 0; i--) { const u = rnd(-7, 7), [x, z] = behind(e, 0, rnd(4.6, 7.4)); X.spark(x + S[0] * u, rnd(0, 4.6), z + S[1] * u, rnd(-0.1, 0.1), rnd(-0.4, 0), rnd(-0.1, 0.1), rnd(0.7, 1.5), 0.028, '#ffe2a0', { g: 0.3, streak: 0, twinkle: 1.5, gain: 2.4 }); }
      once(e, 'crown', 7150, t, () => { X.puddle({ x: e.x, z: e.z, r: 1.5, blobs: Array.from({ length: 9 }, (_, i) => { const g = i / 8 * TAU, r = i ? 0.46 : 0; return { x: Math.cos(g) * r, z: Math.sin(g) * r, r: i ? rnd(0.16, 0.26) : 0.44, delay: 20 * i, grow: 420 }; }), color: '#4a230d', rough: 0.08, life: 2400, dry: 900, sheen: '#2c1408' }); fling('drop', 60, e.x, 0.05, e.z, { r: 0.45, up: 4.6, out: 1.8, s0: 0.02, s1: 0.07, way: 'splat', color: COCOA, life: 1900 }); fling('foil', 70, e.x, 0.6, e.z, { ry: 0.5, r: 0.3, up: 5.4, out: 2.8, s0: 0.08, s1: 0.16, way: 'flutter', color: GOLD, life: 2700 }); lit(e, { x: e.x, y: 2.4, z: e.z, color: '#ffdca4', power: 26, rise: 60, hold: 120, fade: 1300, reach: 2 }); X.sparks(70, { x: e.x, y: 1.2, z: e.z, r: 0.3, speed: 4.2, life: 1.8, size: 0.032, colors: GOLD, twinkle: 1, gain: 2.8, g: 4, drag: 1.2, streak: 0.01 }); halo(e.x, e.z, 4.4, { c0: '#ffce7a', a: 0.5 }); });
    },
  };

  // ------------------------------------------------------------------ Blizzard
  // Driven snow, rime that grows in from the edge of the board, ice that springs up all round it, and then every crystal
  // bursts into glitter.
  const ICY = ['#bfe3ff', '#9fd4ff', '#d2edff'];
  W.freeze = { films: ['mist'],
    start(e) {
      e.s0 = rimOf(e.kx, e.kz); e.ice = []; e.fire = 6900; const n = X.count(112);
      X.trace('rime', { r: 5.06, y: LIP, life: 9700, grow: 3600, from: 0, to: 0.9, c0: '#ffffff', c1: '#9fd0f4', fadeIn: 200, fadeOut: 1700, a: 0.94 }); { const [x, z] = behind(e, 0, 4); X.flash({ x, y: 2.8, z, color: '#a8d4ff', power: 18, rise: 1400, hold: 5000, fade: 1800, reach: 3 }); }
      // a palisade of ice all round, high behind the board and low before it
      for (let i = 0; i < n; i++) {
        const s = (i + rnd(0.1, 0.9)) / n, k = apart(s, e.s0), u = Math.pow(rnd(0, 1), 0.8), [x, z] = rim(s, 5.5 + 1.25 * u), back = smooth(-5, 6, depth(e, x, z)), H = lerp(0.26, 3.5, back) * (0.34 + 0.66 * Math.pow(rnd(0, 1), 1.1)) * lerp(0.66, 1.1, u) * (0.78 + 0.32 * Math.sin(s * TAU * 6 + 1)), w = 0.06 + H * rnd(0.12, 0.2), g = Math.atan2(z, x) + rnd(-0.9, 0.9), at = 300 + 2500 * k + rnd(0, 260);
        const c = X.bit('crystal', { x, y: TABLE - 0.04, z, s: [w, H, w], way: 'stay', delay: at, grow: 520, color: pick(ICY), life: e.fire + 900 * k - at, gone: 40 }); c.q.copy(qOf(V(Math.sin(g), 0, -Math.cos(g)), -rnd(-0.06, 0.42))).multiply(qOf(UP, rnd(0, TAU))); c.big = H > 0.9; e.ice.push(c);
      }
    },
    run(e, t, dt) {
      const S = [Math.cos(e.back), -Math.sin(e.back)];
      if (t < 7600) for (let i = per(e, 'snow', 330 * smooth(0, 900, t) * (1 - smooth(6600, 7600, t)), dt); i > 0; i--) { const u = rnd(-11, 2), v = rnd(-7, 8), y = rnd(0.5, 6), w = rnd(3, 6); X.spark(S[0] * u + Math.sin(e.back) * v, y, S[1] * u + Math.cos(e.back) * v, S[0] * w, rnd(-1.5, -0.5), S[1] * w, rnd(1.3, 2.4), rnd(0.02, 0.05), '#eaf5ff', { g: 0, drag: 0.05, flutter: 0.25, streak: 0.006, gain: 1.1, white: 1 }); }
      if (t < 6800 && every(e, 'mist', 120, t)) { const u = rnd(-8, 3), v = rnd(-3, 7.5); X.play('mist', { x: S[0] * u + Math.sin(e.back) * v, y: TABLE - 0.1, z: S[1] * u + Math.cos(e.back) * v, vx: S[0] * 2.2, vz: S[1] * 2.2, drag: 0.1, s: 0.26, s1: 0.66, life: 2600, f0: 2, fps: 7, a: 0.36, tint: '#e4f2ff', fadeIn: 0.3, fadeOut: 0.6, pull: 0.3 }); }
      // each crystal cracks the air as it springs up, and at the end it bursts
      for (const b of e.ice) { const ms = X.now - b.born; if (ms > 0 && !b.up2) { b.up2 = true; if (b.big) { X.sparks(12, { x: b.x, y: TABLE + 0.1, z: b.z, r: 0.1, speed: 2.6, life: 1, size: 0.026, colors: ['#ffffff', '#cfe9ff'], g: 4, twinkle: 1, gain: 2.6 }); X.play('mist', { x: b.x, y: TABLE - 0.1, z: b.z, s: 0.16, s1: 0.4, life: 1100, f0: 2, a: 0.34, tint: '#e4f2ff', fadeOut: 0.7, pull: 0.3 }); } } if (b.broke || ms < b.life - 45) continue; b.broke = true; fling('crystal', b.big ? 3 : 1, b.x, TABLE + b.s[1] * 0.4, b.z, { ry: b.s[1] * 0.3, up: 3.2, out: 2.2, s0: 0.05, s1: 0.16, color: ICY, life: 1700 }); X.sparks(b.big ? 20 : 5, { x: b.x, y: TABLE + b.s[1] * 0.5, z: b.z, ry: b.s[1] * 0.5, speed: 3.4, low: -0.1, high: 1.4, life: 2.2, size: 0.03, colors: ['#ffffff', '#cfe9ff', '#a8d4ff'], g: 1.8, drag: 1.3, streak: 0.006, twinkle: 1, gain: 2.8 }); }
      once(e, 'break', e.fire, t, () => { lit(e, { x: 0, y: 3, z: 0, color: '#d4ebff', power: 36, rise: 40, hold: 120, fade: 1300, reach: 3, walls: 1.6 }); shake(0.035); halo(e.x, e.z, 5, { life: 1200, grow: 1100, c0: '#a8d4ff', fadeOut: 600 }); });
      if (t > 7100 && t < 9300) for (let i = per(e, 'dust', 110, dt); i > 0; i--) X.spark(rnd(-6, 6), rnd(1.5, 5), rnd(-6, 6), rnd(-0.2, 0.2), rnd(-0.5, -0.1), rnd(-0.2, 0.2), rnd(1.2, 2.2), 0.028, '#ffffff', { g: 0, flutter: 0.2, streak: 0, twinkle: 2, gain: 2.8, white: 1 });
    },
  };

  // ------------------------------------------------------------------ fireworks
  // Three nights. Diwali (form 'diwali'): a rangoli of coloured powder is laid on the table, marigolds are strung along the
  // board and oil lamps lit one by one; fountains of sparks and wheels of fire, and shells in gold, pink and green. Harvest
  // ('harvest'): sheaves of wheat and pumpkins stand round the board, autumn leaves come down, and willows of gold hang over
  // it. Nile night ('nile'): the table is the river, dark and still; boats with a light on board sail round the board, and every
  // burst is seen twice, in the air and in the water.
  const AMBER = ['#ffd890', '#ffb347', '#fff0c4'], RIPE = ['#ff9a2e', '#ffb648', '#ff7a1a', '#ffc870'];
  // things on the table round the board: outside its foot, and not over the table's edge
  const onTable = (x, z, near, far) => { const m = Math.max(Math.abs(x), Math.abs(z)), k = Math.max(1, (near || 5.45) / m); x *= k; z *= k; const r = Math.hypot(x, z), f = Math.min(1, (far || 7.4) / r); return [x * f, z * f]; };
  function stars(x, y, z, n, c, q) { X.sparks(n, Object.assign({ x, y, z, r: 0.05, ball: true, even: true, speed: 6.4, drag: 1.9, g: 1.7, life: 1.9, size: 0.088, streak: 0.1, gain: 3.6, colors: c, white: 0.55, bounce: 0.2 }, q)); }
  function shell(e, a, r, y, type, c) { const [x, z] = behind(e, a, r), T = 560 + 70 * y, k = 0.9; e.shells.push({ x: x * k, z: z * k, tx: x, tz: z, y, at: e.t, T, type, c }); X.sparks(14, { x: x * k, y: TABLE + 0.05, z: z * k, speed: 2.6, low: 0.1, high: 0.9, life: 0.5, size: 0.03, colors: AMBER }); }
  function open(e, s) {
    const { tx: x, y, tz: z, c, type } = s;
    if (type === 'peony') { stars(x, y, z, 190, [c[0]]); stars(x, y, z, 80, [c[1]], { speed: 3.3, streak: 0.05, life: 1.6, size: 0.075 }); }
    else if (type === 'chrys') { stars(x, y, z, 170, [c[0]], { speed: 7, streak: 0.24, life: 2.1, size: 0.075, twinkle: 0.25 }); stars(x, y, z, 60, [c[1]], { speed: 2.6, streak: 0.03, life: 1.5, twinkle: 0.8 }); }
    else if (type === 'brocade' && e.kind === 'harvest') stars(x, y, z, 230, RIPE, { speed: 5.4, drag: 1.2, g: 1.6, life: 3.4, size: 0.064, streak: 0.38, twinkle: 0.5, gain: 2.3, white: 0.06 });
    else if (type === 'brocade') stars(x, y, z, 210, [c[0], c[0], '#fff0c8'], { speed: 5.2, drag: 1.2, g: 1.5, life: 3.2, size: 0.062, streak: 0.34, twinkle: 0.7, gain: 3.4, white: 0.3 });
    else if (type === 'ring') { const q = qOf(V(rnd(-1, 1), rnd(-0.3, 0.3), rnd(-1, 1)).normalize(), rnd(0.5, 1.1)); for (let j = 0; j < 2; j++) for (let i = X.count(j ? 40 : 76), m = i; i > 0; i--) { const v = V(Math.cos(i / m * TAU), 0, Math.sin(i / m * TAU)).applyQuaternion(q).multiplyScalar(j ? 4 : 7); X.spark(x, y, z, v.x, v.y, v.z, rnd(1.7, 2), 0.09, c[j], { g: 1.7, drag: 1.9, streak: 0.09, gain: 3.8, white: 0.5 }); } stars(x, y, z, 60, [c[2] || '#ffffff'], { speed: 2.2, streak: 0.03, life: 1.7, twinkle: 0.8, size: 0.07 }); }
    else if (type === 'palm') for (let i = X.count(13), m = i; i > 0; i--) { const w = i / m * TAU + rnd(-0.2, 0.2), v = rnd(5, 6), u = rnd(0.35, 1.1); for (let j = 0; j < 4; j++) X.spark(x, y, z, Math.cos(w) * Math.cos(u) * v, Math.sin(u) * v, Math.sin(w) * Math.cos(u) * v, rnd(2, 2.5), 0.1 - j * 0.015, c[0], { g: 3, drag: 1, streak: 0.3, gain: 3.4, white: 0.4, delay: j * 0.07 }); }
    // stars that fly a little way and split in four
    else if (type === 'cross') for (let i = X.count(18), m = i; i > 0; i--) { const u = 1 - 2 * (i - 0.5) / m, w = i * 2.399963, q = Math.sqrt(1 - u * u), v = 5.4, T = 0.5, d = 1.6, f = (1 - Math.exp(-d * T)) / d, a = [Math.cos(w) * q * v, u * v, Math.sin(w) * q * v]; X.spark(x, y, z, ...a, T + 0.03, 0.09, c[0], { g: 1.8, drag: d, streak: 0.18, gain: 3.6 }); const ax = V(...a).normalize(), s1 = V(-ax.z, 0.01, ax.x).normalize(), s2 = ax.clone().cross(s1); for (let j = 0; j < 4; j++) { const g = j / 4 * TAU + 0.6, k = 2.9; X.spark(x + a[0] * f, y + a[1] * T - 0.9 * T * T, z + a[2] * f, (s1.x * Math.cos(g) + s2.x * Math.sin(g)) * k, (s1.y * Math.cos(g) + s2.y * Math.sin(g)) * k, (s1.z * Math.cos(g) + s2.z * Math.sin(g)) * k, rnd(0.9, 1.15), 0.075, c[1], { g: 1.6, drag: 1.8, streak: 0.16, gain: 3.6, delay: T }); } }
    else { stars(x, y, z, 130, [c[0], c[1]], { speed: 5.4, life: 1.4 }); for (let d = 0; d < 3; d++) glitter(x, y - 0.1 - 0.15 * d, z, 60, 2.2, ['#fff6dc', c[0]], { size: 0.085, delay: 0.4 + 0.3 * d }); }
    X.spark(x, y, z, 0, 0, 0, 0.2, 1.3, c[0], { g: 0, streak: 0, gain: 1.9, white: 0.6 });
    for (let i = 0; i < 2; i++) X.play('mist', { x: x + rnd(-0.6, 0.6), y: y + rnd(-0.5, 0.4), z: z + rnd(-0.6, 0.6), up: -1, s: 0.55, s1: 1.25, life: 2600, f0: 2, fps: 7, a: 0.2, tint: '#' + tone('#8d8378').clone().lerp(tone(c[0]), 0.3).getHexString(), fadeIn: 0.12, fadeOut: 0.7, pull: 0.1, vx: 0.15, vy: 0.1 });
    lit(e, { x: x * 0.72, y: Math.max(2, y - 0.8), z: z * 0.72, color: c[0], power: 46, rise: 24, hold: 60, fade: 820, reach: 3, walls: 2.1 });
  }
  // a light that burns where it stands: a flame with a glow round it; at(ms) gives its place if it moves
  function lamp(x, y, z, s, at, life, move) { const f0 = rnd(0, TAU); X.play('flame', { x, y, z, s: 0.01, life: life - at, delay: at, fadeIn: 0.02, fadeOut: 0.08, up: 1, gain: 0.66, pull: 0.1, er: 0.4, follow(p, k, ms) { if (move) { const q = move(ms + at); p.x = q[0]; p.y = q[1]; p.z = q[2]; } p.s = p.s1 = s * smooth(0, 260, ms) * (1 + 0.12 * Math.sin(ms / 140 + f0)); } }); if (!move) X.spark(x, y + s * 0.35, z, 0, 0, 0, (life - at) / 1000, s * 1.7, '#ff9a3c', { g: 0, drag: 0, streak: 0, gain: 0.2, white: 0, delay: at / 1000 }); }
  const SKY = {
    // [when, how far to the side, how far out, how high, which burst, its colour]
    diwali: [[300, -0.42, 6.2, 3.5, 'peony', 0], [1000, 0.5, 6.4, 3.9, 'chrys', 1], [1700, -0.8, 6.4, 3.2, 'ring', 3], [2400, 0.05, 6.6, 4.1, 'brocade', 0], [3200, 0.82, 6.4, 3.3, 'cross', 2], [3900, -0.4, 6.6, 3.9, 'crackle', 0], [4600, 0.42, 6.4, 3.6, 'peony', 3], [5300, -0.72, 6.4, 3.7, 'chrys', 0], [5950, 0.15, 6.6, 3.8, 'ring', 1]],
    harvest: [[300, 0.4, 6.4, 3.8, 'brocade', 0], [1150, -0.5, 6.4, 3.6, 'palm', 3], [2000, 0.1, 6.6, 4, 'chrys', 2], [2850, -0.75, 6.4, 3.6, 'brocade', 1], [3700, 0.7, 6.4, 3.5, 'palm', 0], [4500, -0.2, 6.6, 3.9, 'peony', 2], [5250, 0.45, 6.4, 3.7, 'brocade', 0], [5950, -0.55, 6.4, 3.6, 'crackle', 1]],
    nile: [[300, -0.35, 6, 3.7, 'chrys', 0], [1100, 0.48, 6.2, 3.6, 'ring', 1], [1900, -0.75, 6.2, 3.3, 'peony', 2], [2700, 0.1, 6.4, 4, 'brocade', 0], [3500, 0.78, 6.2, 3.4, 'cross', 1], [4300, -0.3, 6.4, 3.8, 'peony', 1], [5100, 0.4, 6.2, 3.6, 'chrys', 2], [5850, -0.6, 6.2, 3.5, 'ring', 0]],
  };
  W.fireworks = { films: ['flame', 'mist'],
    start(e) {
      const own2 = e.form === 'harvest' ? ['#ffb85a', '#ffe0a8', '#ff7a2a', '#ff5a5a'] : e.form === 'nile' ? ['#ffd27a', '#4aa0ff', '#8af0e0'] : ['#ffcf62', '#ff5a8a', '#7ac8ff', '#8affb0'], c = e.c = e.form === 'nile' ? own2 : cols(e, own2), n = c.length, kind = SKY[e.form] ? e.form : 'diwali', up = e.tall ? 1.5 : 0;
      e.kind = kind; e.shells = []; e.s0 = rimOf(e.kx, e.kz); const k = (i) => [c[i % n], c[(i + 1) % n], c[(i + 2) % n]];
      const fin = kind === 'harvest' ? 'brocade' : kind === 'nile' ? 'chrys' : 'peony'; e.plan = SKY[kind].concat([[6500, -0.62, 6.4, 3.4, fin, 0], [6620, 0.62, 6.4, 3.4, fin, 1], [6900, 0, 6.6, 4.1, 'ring', 2], [7150, -0.9, 6.4, 3.6, 'crackle', 1], [7300, 0.9, 6.4, 3.6, 'crackle', 0], [7600, 0, 6.8, 4, 'brocade', 0]]).map(([t, a, r, y, type, i]) => [t, a, r, y + up, type, k(i)]);
      (kind === 'diwali' ? lamps : kind === 'harvest' ? sheaves : river)(e);
      X.flash({ x: 0, y: 2.4, z: 0, color: kind === 'nile' ? '#9fc0ff' : '#ffc07a', power: 7, rise: 1500, hold: 6000, fade: 1900, flicker: 0.15, reach: 2 });
    },
    run(e, t, dt) {
      e.plan.forEach(([at, a, r, y, type, c], i) => once(e, 's' + i, at, t, () => shell(e, a, r, y, type, c)));
      for (let i = e.shells.length - 1; i >= 0; i--) { const s = e.shells[i], k = (t - s.at) / s.T; if (k >= 1) { e.shells.splice(i, 1); open(e, s); continue; } const f = 1 - Math.pow(1 - k, 1.8), x = lerp(s.x, s.tx, f), y = lerp(TABLE, s.y, f), z = lerp(s.z, s.tz, f); for (let j = per(e, 'tr', 170, dt); j > 0; j--) X.spark(x + rnd(-0.03, 0.03), y, z + rnd(-0.03, 0.03), rnd(-0.3, 0.3), rnd(-1.8, -0.2), rnd(-0.3, 0.3), rnd(0.35, 0.8), 0.034, pick(AMBER), { g: 2, streak: 0.03, gain: 2.4 }); X.spark(x, y, z, 0, 0, 0, 0.05, 0.16, '#ffe6b0', { g: 0, streak: 0, gain: 3 }); }
      // fountains beside and behind the board, in turns
      [[-1.5, 6.3], [1.5, 6.3], [-0.68, 6.7], [0.68, 6.7]].forEach(([a, r], j) => { const on = 600 + 420 * j, lf = bell((t - on) / 4200); if (t <= on || t >= on + 4200) return; const [x, z] = onTable(...behind(e, a, r)), fan = e.kind === 'harvest' ? 2.1 : 1, c = e.kind === 'nile' ? ['#9fd0ff', '#ffffff', '#4aa0ff'] : e.kind === 'harvest' ? RIPE : [e.c[0], '#ffe6b0', '#ffc46a']; for (let i = per(e, 'f' + j, 190 * Math.pow(lf, 0.5), dt); i > 0; i--) { const w = rnd(0, TAU), v = rnd(0.15, 1) * fan; X.spark(x, TABLE + 0.12, z, Math.cos(w) * v, rnd(4.2, 7.6) * (0.5 + 0.5 * lf), Math.sin(w) * v, rnd(0.9, 1.6), 0.052, pick(c), { g: 7.5, drag: 0.4, streak: 0.07, twinkle: 0.4, gain: e.kind === 'harvest' ? 2.1 : 3, white: e.kind === 'harvest' ? 0.1 : undefined }); } });
      // wheels of fire on the table
      if (e.kind === 'diwali' && t > 4300 && t < 7200) for (const sd of [-1, 1]) { const [x, z] = onTable(...behind(e, sd * 1.05, 6.3)), k = bell((t - 4300) / 2900), g = t / 1000 * 17 * sd; for (let i = per(e, 'w' + sd, 240 * k, dt); i > 0; i--) { const w = g + (i % 3) * TAU / 3 + rnd(-0.15, 0.15), v = rnd(2.2, 3.8); X.spark(x + Math.cos(w) * 0.16, TABLE + 0.06, z + Math.sin(w) * 0.16, -Math.sin(w) * v * sd, rnd(0.1, 0.9), Math.cos(w) * v * sd, rnd(0.35, 0.7), 0.034, pick([e.c[1] || e.c[0], e.c[0], '#fff2c8']), { g: 3, drag: 1, streak: 0.08, gain: 2.8 }); } }
      if (e.kind === 'harvest' && t < 7400) for (let i = per(e, 'leaf', 26, dt); i > 0; i--) { const g = rnd(0, TAU), r = 7.2 * Math.sqrt(Math.random()), s = rnd(0.24, 0.46); X.bit('maple', { x: Math.cos(g) * r, y: rnd(4.4, 5.8), z: Math.sin(g) * r, vx: rnd(-0.6, 0.6), vz: rnd(-0.6, 0.6), s: [s, s, s], way: 'flutter', color: pick(LEAVES), shade: rnd(0.8, 1.15), spin: rnd(2, 6), life: 9700 - t + rnd(-700, 0), gone: 600 }); }
      if (e.lake) { X.sea(0.75 * smooth(700, 2200, t) * smooth(9300, 8000, t)); if (every(e, 'drip', 300, t) && t < 8200) { const [x, z] = onTable(...behind(e, rnd(-2.6, 2.6), rnd(5.6, 7))); X.ripple(e.lake, x, z, rnd(0.08, 0.2)); } }
      if (t > 7000 && t < 9300) for (let i = per(e, 'gold', 110, dt); i > 0; i--) { const [x, z] = behind(e, rnd(-1.3, 1.3), rnd(3, 8)); X.spark(x, rnd(2, 5), z, rnd(-0.3, 0.3), rnd(-0.9, -0.2), rnd(-0.3, 0.3), rnd(1, 2), 0.03, '#ffe6b0', { g: 0.5, drag: 0.5, flutter: 0.1, streak: 0.02, twinkle: 1.4, gain: 2.4 }); }
    },
    end() { X.sea(0); },
  };
  // Diwali: marigolds along the board's edge, lamps between the petals of the rangoli
  function lamps(e) {
    X.trace('rangoli', { x: 0, z: 0, y: TABLE, r: 7.7, half: 5.06, start: Math.atan2(-e.kz, e.kx), petals: 20, grow: 2200, life: 9700, c0: e.c[1] || '#ff5a8a', c1: '#ff8a1e', fadeIn: 60, fadeOut: 900 });
    for (let n = X.count(122), i = 0; i < n; i++) { const s = (i + 0.5) / n, [x, z] = rim(s, RIM + 0.03 * Math.sin(i * 2.4)), at = apart(s, e.s0) * 2100 + rnd(0, 90), k = rnd(0.31, 0.37), b = X.bit('marigold', { way: 'stay', x, y: LIP + 0.1, z, s: [k, k, k], color: Math.floor(i / 3) % 2 ? '#ffb300' : '#ff6a08', shade: rnd(0.9, 1.1), delay: at, grow: 320, life: 9600 - at + rnd(-500, 0), gone: 420 }); b.q.copy(qOf(UP, rnd(0, TAU))).multiply(qOf(XX, rnd(-0.5, 0.5))); }
    for (let n = Math.min(26, X.count(26)), i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU, [x, z] = onTable(Math.cos(a) * 5.9, Math.sin(a) * 5.9, 5.5, 7.35), at = apart(rimOf(x, z), e.s0) * 1900 + 200, g = Math.atan2(z, x), b = X.bit('lamp', { way: 'stay', x, y: TABLE, z, s: [0.3, 0.3, 0.3], color: '#ffffff', shade: rnd(0.88, 1.08), life: 9600, gone: 500, grow: 260, delay: at }); b.q.copy(qOf(UP, -g)); lamp(x + Math.cos(g) * 0.36, TABLE + 0.2, z + Math.sin(g) * 0.36, 0.4, at + 260, 9300); }
  }
  // Harvest: a sheaf of wheat at each corner of the board, pumpkins about the table
  const LEAVES = ['#d8481a', '#ee8a1e', '#f4b63a', '#a8321a', '#c96a18'];
  function sheaves(e) {
    for (let c = 0; c < 4; c++) { const [x, z] = rim(c / 4, 4.55), far = depth(e, x, z) > 0, k = far ? 1.55 : 0.85, at = apart(c / 4, e.s0) * 1800; for (let n = X.count(20), i = 0; i < n; i++) { const g = i * 2.399963, r = Math.sqrt(i / n), b = X.bit('wheat', { way: 'stay', x: x + Math.cos(g) * 0.17 * r, y: LIP, z: z + Math.sin(g) * 0.17 * r, s: [k * rnd(1.1, 1.3), k * rnd(0.86, 1.06), k * rnd(1.1, 1.3)], color: '#ffffff', shade: rnd(0.85, 1.12), delay: at + 20 * i, life: 9500 - at, gone: 500, pose(q, ms) { const u = Math.min(1, ms / 620), up = 1 - Math.pow(1 - u, 3) * Math.cos(u * 9); q.q.copy(qOf(UP, -g)).multiply(qOf(V(0, 0, 1), -(0.05 + 0.34 * r) * up + 0.025 * Math.sin(X.now / 500 + i))); q.s[1] = Math.max(0.01, q.h * up); } }); b.h = b.s[1]; } }
    const P = [[-0.62, 0.98], [-0.5, 0.6], [0.58, 1.08], [0.72, 0.66], [1.28, 0.8], [-1.3, 0.86], [-1.42, 0.56], [1.42, 0.5], [2.4, 0.62], [-2.35, 0.66]]; P.forEach(([a, k], i) => { const [x, z] = onTable(...behind(e, a, 6.4 + 0.3 * (i % 3)), 5.5 + k * 0.46, 7.3), at = 250 + 190 * i, b = X.bit('pumpkin', { way: 'stay', x, y: TABLE - 0.01, z, s: [k, k, k], color: pick(['#f07a14', '#e8690e', '#f59a2a']), shade: rnd(0.9, 1.08), delay: at, life: 9600 - at, gone: 500, pose(q, ms) { const u = Math.min(1, ms / 520), v = 1 - Math.pow(1 - u, 2) * Math.cos(u * 8), w = 0.12 * Math.sin(u * 15) * (1 - u); q.s[0] = q.s[2] = k * v * (1 + w); q.s[1] = k * v * (1 - w); } }); b.q.copy(qOf(UP, rnd(0, TAU))).multiply(qOf(XX, rnd(-0.08, 0.08))); });
  }
  // The Nile: still, dark water round the board, lights on it
  function river(e) {
    e.lake = X.puddle({ x: 0, z: 0, y: TABLE, r: 7.9, color: '#04202f', rough: 0.03, life: 9700, dry: 1200, sheen: '#0b3348', mirror: 0.4, clear: 1, sky: ['#02101f', '#1b5a80'], lake: { half: 5.1, out: 7.5, from: Math.atan2(e.kx, e.kz * -1) * 1, run: 1500, still: 0.74 } });
    for (let i = 0; i < 4; i++) { const k = rnd(1.45, 1.7), at = 900 + 260 * i, g0 = e.back + (i - 1.5) * 1.02, sp = 0.105, path = (ms) => { const g = g0 + sp * (ms - 5000) / 1000, [x, z] = onTable(Math.sin(g) * 6.3, Math.cos(g) * 6.3, 5.75, 6.95); return [x, z, g]; };
      X.bit('boat', { way: 'stay', s: [k, k, k], color: '#ffffff', delay: at, grow: 700, life: 9300 - at, gone: 700, pose(q, ms) { const [x, z] = path(ms + at), [x2, z2] = path(ms + at + 60), rock = 0.05 * Math.sin(ms / 420 + i); q.x = x; q.z = z; q.y = TABLE - 0.06 * k + 0.015 * Math.sin(ms / 510 + i); q.q.copy(qOf(UP, Math.atan2(-(z2 - z), x2 - x))).multiply(qOf(XX, rock)); } });
      lamp(0, 0, 0, 0.26, at + 500, 9200, (ms) => { const [x, z] = path(ms), [x2, z2] = path(ms + 60), l = Math.hypot(x2 - x, z2 - z) || 1, u = 0.44 * k; return [x + (x2 - x) / l * u, TABLE + 0.33 * k, z + (z2 - z) / l * u]; }); }
  }

  // ------------------------------------------------------------------ Spark Forge
  // Two torches weld round the edge of the board from the fallen king and meet on the winner's side, a hammer blow at each
  // corner; then a curtain of sparks falls behind the board and the torches draw a crown of light round the winning king.
  const STEEL = ['#ffd27a', '#ffb347', '#fff2c8', '#ff9430'];
  W.weld = { films: ['wisp'],
    start(e) { e.s0 = rimOf(e.kx, e.kz); e.go = 3300; X.trace('seam', { r: 5, half: RIM, y: LIP, start: e.s0, grow: e.go, life: 9300, cool: 0.62, c0: '#15100c', c1: '#ffa43c', fadeIn: 10, fadeOut: 1200 }); },
    run(e, t, dt) {
      const torch = (x, y, z, n, key) => { X.spark(x, y, z, 0, 0, 0, 0.04, 0.34, '#a9c4ff', { g: 0, streak: 0, gain: 1.7, white: 0.4 }); X.spark(x, y, z, 0, 0, 0, 0.05, 0.11, '#ffffff', { g: 0, streak: 0, gain: 8, white: 1 }); for (let i = per(e, key, n, dt); i > 0; i--) { const w = rnd(0, TAU), v = rnd(1, 4.4); X.spark(x, y, z, Math.cos(w) * v, rnd(0.4, 4.6), Math.sin(w) * v, rnd(0.6, 1.4), rnd(0.018, 0.036), pick(STEEL), { gain: 3.4, streak: 0.045, bounce: 0.5 }); } };
      if (t < e.go) {
        const k = t / e.go / 2; for (const sd of [-1, 1]) { const [x, z] = rim(e.s0 + sd * k, RIM); torch(x, 0.11, z, 260, 't' + sd); if (sd > 0 && every(e, 'lit', 110, t)) X.flash({ x, y: 1.1, z, color: Math.random() < 0.5 ? '#dfe9ff' : '#ffd9a0', power: 12, rise: 45, fade: 200, reach: 1.8 }); }
        for (let c = 0; c < 4; c++) once(e, 'c' + c, apart(c / 4, e.s0) * e.go, t, () => { const [x, z] = rim(c / 4, RIM); X.sparks(110, { x, y: 0.1, z, r: 0.1, speed: 7, low: 0, high: 1.3, life: 1.4, size: 0.034, colors: STEEL, gain: 3.4, streak: 0.05, bounce: 0.5 }); lit(e, { x: x * 0.9, y: 1.4, z: z * 0.9, color: '#ffc27a', power: 32, rise: 16, hold: 20, fade: 440, reach: 2 }); shake(0.04); });
      }
      once(e, 'meet', e.go, t, () => { const [x, z] = rim(e.s0 + 0.5, RIM); X.sparks(190, { x, y: 0.12, z, r: 0.15, speed: 8, low: 0.1, high: 1.5, life: 1.9, size: 0.036, colors: STEEL, gain: 3.4, streak: 0.05, bounce: 0.5 }); lit(e, { x: x * 0.8, y: 2, z: z * 0.8, color: '#fff0d8', power: 46, rise: 18, hold: 60, fade: 800, reach: 2.6, walls: 1.6 }); halo(x, z, 4.6, { life: 900, grow: 840, c0: '#ffb050', fadeIn: 20, fadeOut: 420, a: 0.7 }); shake(0.06); });
      // the curtain, from one side to the other and off again
      if (t > 3700 && t < 7600) { const S = [Math.cos(e.back), -Math.sin(e.back)], B = [Math.sin(e.back) * 5.9, Math.cos(e.back) * 5.9], a = lerp(-6.4, 6.4, smooth(3700, 4700, t)), b = lerp(-6.4, 6.4, smooth(6500, 7600, t)); for (let i = per(e, 'curtain', 560 * clamp01((a - b) / 9), dt); i > 0; i--) { const u = rnd(b, a); X.spark(B[0] + S[0] * u, 5.9, B[1] + S[1] * u, rnd(-0.25, 0.25), rnd(-2, -0.4), rnd(-0.25, 0.25), rnd(1.25, 1.8), rnd(0.02, 0.036), pick(STEEL), { g: 5.2, drag: 0.25, streak: 0.055, bounce: 0.42, gain: 2.9 }); } if (every(e, 'clit', 260, t)) X.flash({ x: B[0] * 0.75 + S[0] * rnd(b, a) * 0.5, y: 2.2, z: B[1] * 0.75 + S[1] * rnd(b, a) * 0.5, color: '#ffb45a', power: 14, rise: 120, hold: 60, fade: 320, reach: 2.6 }); }
      // the crown
      if (t > 5900 && t < 7500) { const k = (t - 5900) / 1600, y = lerp(0.15, e.top + 0.1, ease(k)), r = lerp(0.62, 0.3, k); for (const sd of [0, Math.PI]) { const g = k * 15 + sd; torch(e.x + Math.cos(g) * r, y, e.z + Math.sin(g) * r, 90, 'k' + sd); } }
      once(e, 'done', 7550, t, () => { X.sparks(170, { x: e.x, y: e.top + 0.1, z: e.z, r: 0.1, speed: 6, low: 0.3, high: 1.5, life: 2, size: 0.032, colors: STEEL, gain: 3.2, streak: 0.045, bounce: 0.4 }); glitter(e.x, e.top + 0.3, e.z, 70, 1.4, ['#fff2c8', '#ffd27a']); lit(e, { x: e.x, y: e.top + 1, z: e.z, color: '#fff0d0', power: 36, rise: 30, hold: 80, fade: 1200, reach: 2.4 }); });
      if (t > 7700 && t < 9300) for (let i = per(e, 'rest', 34, dt); i > 0; i--) { const [x, z] = rim(rnd(0, 1), RIM); ember(x, 0.06, z, 0.024, 1.2, 1.6); }
    },
  };

  // ------------------------------------------------------------------ Ink Vortex, and Sandstorm Finale (form 'sand')
  // how far along its length a curve is at the parameter t
  const arc = (c, t) => { const L = c.getLengths(200), i = t * 200, a = Math.floor(i); return lerp(L[a], L[Math.min(200, a + 1)], i - a) / L[200]; };
  // Ink spreads over the table round the board and turns, clouds of it wind round the table, everything is drawn up into one dark
  // point over the winning king, and that bursts into stars. Sand: the table stands in the calm eye of a great dust storm that
  // turns round it; then it drops, and the air is gold.
  W.vortex = { films: ['mist', 'puff'],
    start(e) {
      e.sand = e.form === 'sand'; const S2 = e.sand;
      if (S2) {
        X.whirl({ y: TABLE, h: 7.4, r0: 6.8, r1: 9.2, flare: 1.3, sway: 0.5, spin: 0.2, a: 0.84, twist: 1.6, open: 1, c0: '#f0d6a6', c1: '#b48a4c', life: 7600, fadeIn: 1300, fadeOut: 1500 });
        X.whirl({ y: TABLE, h: 5.2, r0: 5.6, r1: 7.2, flare: 1.5, sway: 0.3, spin: 0.34, a: 0.42, twist: 2.2, open: 1, c0: '#ecd0a0', c1: '#a87c40', life: 7200, fadeIn: 1700, fadeOut: 1400 });
        for (let c = 0; c < 4; c++) { const [x, z] = rim(c / 4, 4.3), [x2, z2] = rim(c / 4 + 0.125, 5.9); X.trace('powder', { x, z, y: LIP, r: 1.5, life: 9800, c0: '#e0c08a', fadeIn: 3600, fadeOut: 1600, a: 0.92, delay: 300 * c }); X.trace('powder', { x: x2, z: z2, y: TABLE, r: 2.4, life: 9800, c0: '#d9b67c', fadeIn: 3000, fadeOut: 1600, a: 0.9, delay: 200 * c }); } X.flash({ x: 0, y: 4, z: 0, color: '#ffd9a0', power: 7, rise: 1500, hold: 4600, fade: 1600, reach: 2.4 }); return;
      }
      // the table turns into a black mirror, and a great brush writes round the board: strokes that start where the king fell, sweep
      // up behind the pieces and hang in the air, until all of them run into one point over the winner
      const end = [e.x, 3.3, e.z], a0 = Math.atan2(e.kx, e.kz), B = e.back; e.lake = X.puddle({ x: 0, z: 0, y: TABLE, r: 7.9, color: '#020104', rough: 0.05, life: 8300, dry: 1300, sheen: '#0a0618', mirror: 0.55, clear: 1, sky: ['#030208', '#120c30'], lake: { half: 5.1, out: 7.5, from: Math.atan2(e.kx, -e.kz), run: 1700, still: 0.8 } });
      X.flash({ x: 0, y: 2.6, z: 0, color: '#a99bea', power: 9, rise: 1400, hold: 4600, fade: 900, reach: 2.6 });
      const P = (a, r, y) => [Math.sin(B + a) * r, y, Math.cos(B + a) * r], K = ((a0 - B + Math.PI * 3) % TAU) - Math.PI;
      // [when, half its width, points: how far to the side of straight behind (radians), how far out, how high]
      e.ink = [[250, 0.52, [[K, Math.hypot(e.kx, e.kz) + 0.4, 0.5], [lerp(K, 1.5, 0.5), 5.9, 0.5], [1.55, 6.3, 1.3], [0.9, 6.5, 2.4], [0.2, 6.6, 1.5], [-0.5, 6.6, 1.1], [-1.1, 6.4, 2.2]]],
        [1000, 0.72, [[-1.75, 6.1, 0.1], [-1.2, 6.3, 1.9], [-0.55, 6.6, 3.1], [0.15, 6.8, 2.6], [0.6, 6.7, 1.3], [1.05, 6.5, 1.7]]],
        [1800, 0.44, [[1.9, 6, 0], [1.35, 6.2, 2.1], [0.75, 6.4, 3.5], [0.1, 6.6, 3.9], [-0.45, 6.6, 3.2], [-0.35, 6.3, 2.2], [0.1, 6.2, 2.2]]],
        [2700, 0.62, [[0.35, 6.9, 0.2], [-0.1, 6.9, 1.9], [-0.7, 6.7, 2.7], [-1.3, 6.3, 1.6], [-1.75, 6, 2.4], [-2.1, 5.8, 1.2]]],
        [3600, 0.38, [[-2.3, 5.9, 0], [-1.6, 6.1, 1.2], [-0.9, 6.3, 0.9], [-0.1, 6.4, 0.7], [0.7, 6.3, 1.1], [1.4, 6.1, 0.8], [2, 5.9, 1.5]]]].map(([at, w, L], i) => {
        const path = L.map(([a, r, y]) => P(a, r, y)), z = path[path.length - 1], up = e.tall ? 1.2 : 1; for (const p of path) p[1] *= up; path.push([lerp(z[0], end[0], 0.4) + 0.8 * Math.cos(i * 2), lerp(z[1], 4.3, 0.6), lerp(z[2], end[2], 0.4) + 0.8 * Math.sin(i * 2)], [lerp(z[0], end[0], 0.8), 3.9, lerp(z[2], end[2], 0.8)], end);
        const draw = 950 + 50 * L.length, go = 5350 + 90 * i - at, c = X.stroke({ path, w, seed: i * 1.7 + 0.3, delay: at, life: 7080 - at, c0: '#030206', c1: '#1c1444', head: (ms) => lerp(c ? c.rest : 0.6, 1, smooth(go, go + 1150, ms)) * (1 - Math.pow(1 - clamp01(ms / draw), 1.7)), tail: (ms) => Math.pow(clamp01((ms - go - 250) / (6950 - at - go - 250)), 1.6) });
        // how far along the path its written part reaches: the rest is the way to the winner
        const m = path.length - 1; c.rest = c.curve.getUtoTmapping ? arc(c.curve, (L.length - 1) / m) : (L.length - 1) / m; return { c, at, draw }; });
    },
    run(e, t, dt) {
      if (e.sand) {
        const k = smooth(200, 1600, t) * (1 - smooth(6600, 7600, t));
        for (let i = per(e, 'gr', 330 * k, dt); i > 0; i--) { const a = e.back + rnd(-1.9, 1.9), r = rnd(5, 8.4), sp = rnd(4, 7), y = rnd(-0.3, 5); X.spark(Math.sin(a) * r, y, Math.cos(a) * r, Math.cos(a) * sp, rnd(-0.3, 0.5), -Math.sin(a) * sp, rnd(0.4, 0.9), 0.014, pick(GRAIN), { g: 0, drag: 0.1, streak: 0.06, gain: 1, white: 0 }); }
        if (k > 0.1 && every(e, 'm', 150, t)) { const g0 = e.back + rnd(-2, 1.2), r = rnd(5.4, 8), y = rnd(-0.3, 2.6); X.play('mist', { up: -1, s: 0.35, s1: 0.8, life: 2200, f0: 3, fps: 6, a: 0.4, tint: pick(['#dcb880', '#c9a063', '#ead0a0']), fadeIn: 0.3, fadeOut: 0.5, pull: 0.1, follow(p, q) { const g = g0 + q * 1.5; p.x = Math.sin(g) * r; p.z = Math.cos(g) * r; p.y = y + 0.4 * q; } }); }
        once(e, 'gold', 7000, t, () => { lit(e, { x: 0, y: 5, z: 0, color: '#ffdf9a', power: 30, rise: 500, hold: 900, fade: 1500, reach: 3.4, walls: 1.6 }); for (let i = X.count(240); i > 0; i--) { const g = rnd(0, TAU), r = rnd(0, 8); X.spark(Math.cos(g) * r, rnd(1, 6), Math.sin(g) * r, -Math.sin(g) * 1.2, rnd(-0.6, 0), Math.cos(g) * 1.2, rnd(1.4, 2.8), 0.02, pick(['#ffe6b0', '#ffd890', '#fff6dc']), { g: 0.7, drag: 0.6, flutter: 0.12, streak: 0.01, twinkle: 1.5, gain: 2.6, delay: rnd(0, 0.6) }); } });
        return;
      }
      // drops fly off the brush while it writes, and fall into the mirror
      for (const q of e.ink) { const k = (t - q.at) / q.draw; if (k <= 0 || k >= 1) continue; const u = q.c.rest * (1 - Math.pow(1 - k, 1.7)), p = q.c.curve.getPointAt(clamp01(u)), v = q.c.curve.getTangentAt(clamp01(u)), sp = 7 * (1 - k); for (let i = per(e, 'dr' + q.at, 46, dt); i > 0; i--) { const s = rnd(0.018, 0.06); X.bit('drop', { x: p.x, y: p.y, z: p.z, vx: v.x * sp + rnd(-1, 1), vy: v.y * sp * 0.6 + rnd(-0.6, 1.4), vz: v.z * sp + rnd(-1, 1), g: 9, s: [s, s, s], way: 'splat', color: pick(['#050409', '#120c26']), life: 2200 }); } for (let i = per(e, 'au' + q.at, 40, dt); i > 0; i--) X.spark(p.x + rnd(-0.2, 0.2), p.y + rnd(-0.2, 0.2), p.z + rnd(-0.2, 0.2), v.x * sp * 0.3 + rnd(-0.5, 0.5), rnd(-0.2, 0.8), v.z * sp * 0.3 + rnd(-0.5, 0.5), rnd(0.8, 1.8), 0.032, pick(['#ffd98a', '#ffe9b8', '#c8a0ff']), { g: 1.2, drag: 1.4, flutter: 0.08, streak: 0.01, twinkle: 1.2, gain: 2.6 }); }
      if (t < 6600 && every(e, 'rp', 330, t)) { const [x, z] = onTable(...behind(e, rnd(-2.8, 2.8), rnd(5.6, 7))); X.ripple(e.lake, x, z, rnd(0.1, 0.26)); }
      if (t > 1400 && t < 7000) for (let i = per(e, 'gl', 34, dt); i > 0; i--) { const g = rnd(0, TAU), r = rnd(4.8, 7.2); X.spark(Math.cos(g) * r, rnd(0, 3), Math.sin(g) * r, Math.sin(g) * 0.5, rnd(-0.2, 0.3), -Math.cos(g) * 0.5, rnd(0.8, 1.8), 0.028, pick(['#9a86ff', '#ffe0a0', '#ffd98a']), { g: 0.1, drag: 0.4, flutter: 0.1, streak: 0.01, twinkle: 1.2, gain: 2.2 }); }
      if (t > 6000 && t < 7100) { const k = smooth(6000, 7050, t); X.spark(e.x, 3.3, e.z, 0, 0, 0, 0.05, 0.2 + 0.55 * k, '#7a62ff', { g: 0, streak: 0, gain: 0.7 + k, white: 0.1 }); }
      once(e, 'stars', 7120, t, () => { burstOf(e.x, 3.3, e.z, 190, ['#c8bcff', '#9a86ff', '#ffe9b8', '#ffffff'], { speed: 7, life: 2.3, g: 1, drag: 1.5, twinkle: 0.8, size: 0.04 }); glitter(e.x, 3, e.z, 110, 3.6, ['#ffffff', '#ffe9b8', '#a9c0ff']); lit(e, { x: e.x, y: 3.4, z: e.z, color: '#cfc4ff', power: 44, rise: 30, hold: 90, fade: 1500, reach: 3.2, walls: 1.8 }); X.trace('ring', { x: e.x, z: e.z, r: 5, life: 1100, grow: 1000, c0: '#8a74ff', fadeIn: 20, fadeOut: 560, a: 0.7 }); fling('drop', 110, e.x, 3.3, e.z, { up: 3, out: 7, s0: 0.02, s1: 0.075, way: 'splat', color: ['#0a0812', '#1a1236'], life: 1900 }); shake(0.05); });
    },
  };

  // ------------------------------------------------------------------ Gold Confetti, and Desert Wind (form 'sand')
  // Cannons at the corners of the board throw gold leaf and paper streamers over the table, and gold goes on raining. Desert
  // Wind: gusts of sand blow across the table one after another; then it clears and the light turns gold.
  W.burst = { films: ['mist', 'puff'],
    start(e) {
      e.sand = e.form === 'sand'; e.c = cols(e, ['#e3b25a', '#d2466f', '#f4ebe3', '#c8a27a']); if (!e.sand) return; e.gale = e.back + 1.3;
      X.dunes({ back: e.back, wind: e.gale, high: 1.5, life: 9500, come: 2900, go: 2300 }); const S = [Math.sin(e.gale), Math.cos(e.gale)], B = [Math.sin(e.back), Math.cos(e.back)];
      // a low sun from the side the wind blows to, so that every crest and ripple throws its shade
      X.flash({ x: S[0] * 9 + B[0] * 3.5, y: 1.9, z: S[1] * 9 + B[1] * 3.5, color: '#ffbd6e', power: 30, rise: 2400, hold: 4700, fade: 2100, flicker: 0.05, reach: 5, walls: 0.8 });
      for (let c = 0; c < 4; c++) { const [x, z] = rim(c / 4, 4.3); X.trace('powder', { x, z, y: LIP, r: 1.5, life: 9300, c0: '#e6c088', fadeIn: 3400, fadeOut: 1600, a: 0.95, delay: 300 * c }); const [x2, z2] = rim(c / 4 + 0.125, 4.1); X.trace('powder', { x: x2, z: z2, y: LIP, r: 1.5, life: 9300, c0: '#dfb67a', fadeIn: 4200, fadeOut: 1600, a: 0.8, delay: 400 * c }); }
    },
    run(e, t, dt) {
      if (e.sand) {
        const S = [Math.sin(e.gale), Math.cos(e.gale)], B = [-S[1], S[0]], gust = Math.max(bell((t - 100) / 3000), 0.55 * bell((t - 3000) / 1900), 0.55 * bell((t - 4700) / 1900), bell((t - 6900) / 2500));
        // grains fly over the table, thickest close to the ground
        for (let i = per(e, 'gr', 480 * gust, dt); i > 0; i--) { const u = rnd(-9, 3), v = rnd(-7.5, 7.5), sp = rnd(6, 10), y = Math.pow(Math.random(), 2) * 3.4; X.spark(S[0] * u + B[0] * v, TABLE + 0.25 + y, S[1] * u + B[1] * v, S[0] * sp, rnd(-0.2, 0.7), S[1] * sp, rnd(0.5, 1.1), 0.02, pick(GRAIN), { g: 0.5, drag: 0.05, flutter: 0.05, streak: 0.05, gain: 1.15, white: 0 }); }
        if (gust > 0.2 && every(e, 'm', 70, t)) { const u = rnd(-9, -1), v = rnd(-3, 7.5) * (S[1] * Math.cos(e.back) > 0 ? 1 : 1), sp = rnd(4, 7), p = [S[0] * u + B[0] * v, S[1] * u + B[1] * v]; if (depth(e, p[0], p[1]) > -4.5) X.play('mist', { x: p[0], y: TABLE + rnd(0.2, 1.7), z: p[1], vx: S[0] * sp, vz: S[1] * sp, drag: 0.15, up: -1, s: 0.45, s1: 1.1, life: rnd(1500, 2300), f0: rnd(2, 6), fps: 7, a: 0.46 * gust, tint: pick(['#ffe0a8', '#f4cc8c', '#fff0cc']), fadeIn: 0.25, fadeOut: 0.5, pull: 0.1 }); }
        // sand smokes off the crests
        for (let i = per(e, 'cr', 150 * (1 - 0.6 * gust), dt); i > 0; i--) { const g = rnd(0, TAU), r = rnd(5.4, 7.2), x = Math.cos(g) * r, z = Math.sin(g) * r, y = X.duneAt(x, z); if (y < 0.34) continue; const sp = rnd(1.5, 3.4); X.spark(x, TABLE + y + 0.02, z, S[0] * sp, rnd(0.2, 0.7), S[1] * sp, rnd(0.5, 1), 0.02, pick(GRAIN), { g: 1.6, drag: 0.3, flutter: 0.04, streak: 0.04, gain: 1.25, white: 0 }); }
        if (gust > 0.3) for (let i = per(e, 'bits', 40 * gust, dt); i > 0; i--) { const v = rnd(-5, 5); X.bit('chip', { x: S[0] * -7 + B[0] * v, y: rnd(0.2, 2), z: S[1] * -7 + B[1] * v, vx: S[0] * rnd(6, 10), vz: S[1] * rnd(6, 10), vy: rnd(0, 2), g: 4, s: rnd(0.01, 0.028), color: pick(GRAIN), life: 2600 }); }
        once(e, 'gold', 6900, t, () => { lit(e, { x: 0, y: 5, z: 0, color: '#ffdf9a', power: 30, rise: 500, hold: 1000, fade: 1500, reach: 3.4, walls: 1.6 }); for (let i = X.count(260); i > 0; i--) X.spark(rnd(-8, 8), rnd(0.5, 5.6), rnd(-8, 8), S[0] * rnd(0.3, 1.2), rnd(-0.3, 0.2), S[1] * rnd(0.3, 1.2), rnd(1.4, 2.8), 0.032, pick(['#ffe6b0', '#ffd890', '#fff6dc']), { g: 0.25, drag: 0.3, flutter: 0.15, streak: 0, twinkle: 1.5, gain: 2.6, delay: rnd(0, 0.7) }); });
        return;
      }
      // the corners as the eye sees them: the far two first
      if (!e.guns) e.guns = [0, 1, 2, 3].map((c) => rim(c / 4, 5.7)).sort((p, q) => depth(e, ...q) - depth(e, ...p));
      [[150, 0], [650, 1], [1250, 2], [1800, 3], [3300, 0], [3420, 1], [5400, 2], [5520, 3], [5640, 0], [5760, 1]].forEach(([at, c], i) => once(e, 'g' + i, at, t, () => cannon(e, ...e.guns[c], i)));
      if (t > 1600 && t < 8200) for (let i = per(e, 'rain', 74, dt); i > 0; i--) { const g = rnd(0, TAU), r = 7 * Math.sqrt(Math.random()); foil(e, Math.cos(g) * r, rnd(5, 6), Math.sin(g) * r, rnd(-0.5, 0.5), rnd(-0.6, 0), rnd(-0.5, 0.5)); }
      if (t < 8800) for (let i = per(e, 'gl', 46, dt); i > 0; i--) { const g = rnd(0, TAU), r = rnd(1, 6.5); X.spark(Math.cos(g) * r, rnd(0.5, 4.6), Math.sin(g) * r, rnd(-0.2, 0.2), rnd(-0.7, 0), rnd(-0.2, 0.2), rnd(0.6, 1.3), 0.03, '#ffe29a', { g: 0.4, streak: 0, twinkle: 1.6, gain: 2.6 }); }
    },
  };
  function foil(e, x, y, z, vx, vy, vz) { const s = rnd(0.13, 0.25), gold = Math.random() < 0.62; X.bit('foil', { x, y, z, vx, vy, vz, s: [s, s * rnd(0.55, 1.2), s], way: 'flutter', color: gold ? pick(GOLD) : pick(e.c), shade: rnd(0.85, 1.15), spin: rnd(5, 12), life: Math.max(1500, 9900 - e.t + rnd(-900, 300)), gone: 600 }); }
  function cannon(e, x, z, i) {
    const l = Math.hypot(x, z), dx = -x / l, dz = -z / l, y = TABLE + 0.2; for (let n = X.count(72); n > 0; n--) { const v = rnd(3.5, 12), w = rnd(-0.55, 0.55), c = Math.cos(w), s = Math.sin(w), k = rnd(0.25, 0.75); foil(e, x, y, z, (dx * c - dz * s) * v * k, v * 1.25, (dz * c + dx * s) * v * k); }
    for (let n = X.count(7); n > 0; n--) { const v = rnd(5.5, 10), w = rnd(-0.6, 0.6), c = Math.cos(w), s = Math.sin(w), q = rnd(0.5, 0.95); X.bit('streamer', { x, y, z, vx: (dx * c - dz * s) * v * 0.55, vy: v * 1.3, vz: (dz * c + dx * s) * v * 0.55, s: [q * 0.9, q, q * 0.9], way: 'flutter', color: pick(e.c), spin: rnd(2, 5), life: Math.max(1500, 9900 - e.t + rnd(-900, 300)), gone: 600 }); }
    X.sparks(64, { x, y, z, r: 0.08, dx: dx * 2.2, dz: dz * 2.2, speed: 6.4, low: 0.7, high: 1.5, life: 1.3, size: 0.03, colors: GOLD, gain: 3, streak: 0.04 }); cloud(x, y - 0.1, z, 3, { film: 'mist', s: 0.16, s1: 0.45, r: 0.1, speed: 0.8, tint: '#e6dccb', a: 0.42, life: 1500, f0: 2 }); lit(e, { x: x * 0.85, y: 1.6, z: z * 0.85, color: '#ffdb92', power: 30, rise: 24, hold: 30, fade: 620, reach: 2, walls: 1.4 }); shake(0.025);
  }

  // ------------------------------------------------------------------ Rose Garden, and Lotus Shower (form 'lotus')
  // A vine grows round the edge of the board from the fallen king, puts out leaves and buds, and the roses open one after
  // another. Lotus: lotus flowers come down through the air, open as they fall, and rings of light run out where they land.
  // One flower. q: { kind, rings, x, y, z, size, tilt, turn, colours, bud, open (ms), life, place(ms) gives its place }
  function flower(q) {
    const tilt = q.tilt || new THREE.Quaternion(), P = V(q.x || 0, q.y || 0, q.z || 0), lean = new THREE.Quaternion(), out = V(0, 0, 0), petals = []; let at = -1;
    const where = (ms) => { if (q.place && ms !== at) { at = ms; q.place(P, tilt, ms); } };
    q.rings.forEach(([n, r, k, far, wide], j) => { for (let i = 0; i < n; i++) {
      const g = (i + (j % 2) * 0.5 + rnd(-0.06, 0.06)) / n * TAU + j * 0.37 + (q.turn || 0), turn = qOf(UP, Math.PI / 2 - g), late = (q.rings.length - 1 - j) * 0.14, c = Math.cos(g), s = Math.sin(g), sway = rnd(0, TAU), len = k * rnd(0.94, 1.05) * q.size, rose = q.kind === 'rosette';
      petals.push(X.bit(q.kind, { way: 'stay', s: [0.01, 0.01, 0.01], color: q.colours[Math.min(j, q.colours.length - 1)], shade: rnd(0.9, 1.08), delay: q.delay || 0, life: q.life + rnd(-250, 250), gone: 500, pose(b, ms) {
        where(ms); const bud = smooth(0, q.bud, ms), w = smooth(late, 0.66 + late, clamp01((ms - q.bud * 0.8) / q.open)), L = len * (0.25 + 0.75 * bud) * (0.72 + 0.28 * w), ang = lerp(rose ? -0.03 : -0.08, far, w) + 0.02 * Math.sin(X.now / 420 + sway), rr = r * q.size * lerp(0.5, 1.05, w);
        out.set(c * rr, 0, s * rr).applyQuaternion(tilt); b.x = P.x + out.x; b.y = P.y + out.y; b.z = P.z + out.z; b.q.copy(tilt).multiply(turn).multiply(lean.setFromAxisAngle(XX, ang)); b.s[1] = L * bud; b.s[0] = L * wide * (rose ? lerp(0.55, 1.05, w) : 1) * bud; b.s[2] = L * (rose ? lerp(-0.3, 1.15, w) : lerp(0.8, 1.2, w)) * bud; if (rose) b.q.multiply(lean.setFromAxisAngle(UP, 0.5 * (1 - w)));
      } })); } });
    return petals;
  }
  const c2 = (e) => e.c[1] || '#ffffff';
  const GARDEN = [[3, 0.05, 0.78, 0.02, 0.92], [5, 0.12, 0.9, 0.24, 1.02], [5, 0.19, 0.98, 0.52, 1.08], [6, 0.26, 1.0, 0.92, 1.12]], WATER = [[5, 0.12, 0.72, 0.14, 1.0], [7, 0.2, 0.9, 0.52, 1.0], [8, 0.28, 1.0, 0.96, 1.02]];
  // Lotus Shower: the table is a pond, still and green. Pads open on it, lotus buds come up between them and flower, and more of them
  // come down through the air and settle on the water, each with its ring.
  function pond(e, c) {
    X.flash({ x: 0, y: 4, z: 0, color: '#cfe6ff', power: 8, rise: 1400, hold: 5600, fade: 2000, reach: 2.4 }); e.falls = []; e.up = [];
    e.lake = X.puddle({ x: 0, z: 0, y: TABLE, r: 7.9, color: '#021c1c', rough: 0.03, life: 9700, dry: 1300, sheen: '#0b3c38', mirror: 0.3, clear: 1, sky: ['#021a1e', '#1c6a68'], lake: { half: 5.1, out: 7.5, from: Math.atan2(e.kx, -e.kz), run: 1500, still: 0.86 } });
    const taken = [], free = (r, far) => { for (let i = 0; i < 40; i++) { const a = rnd(-Math.PI, Math.PI), [x, z] = onTable(...behind(e, a, rnd(5.5, 7.1)), 5.2 + r * 0.8, 7.35 - r * 0.6), d = depth(e, x, z); if ((far && d < -2.5) || taken.some((q) => Math.hypot(q[0] - x, q[1] - z) < (q[2] + r) * 1.02)) continue; taken.push([x, z, r]); return [x, z]; } return null; }, float = (x, z) => 0.012 * Math.sin(X.now / 520 + x * 3 + z * 2);
    const water = (q) => flower(Object.assign({ kind: 'lily', rings: WATER, bud: 700, open: 2400 }, q)), heart = (x, z, s, at, place) => X.bit('heart', { way: 'stay', x, y: TABLE, z, s: [s, s, s], color: '#ffffff', delay: at, grow: 900, life: 9300 - at, gone: 500, pose(b, ms) { if (place) { const p = place(ms); b.x = p.x; b.y = p.y + 0.03; b.z = p.z; } else b.y = TABLE + 0.03 + float(x, z); b.q.identity ? b.q.identity() : 0; } });
    // on the water from the start: big flowers, and pads about them
    for (let i = 0; i < 8; i++) { const s = rnd(0.66, 0.9), p = free(s * 0.74, i < 6); if (!p) continue; const at = 700 + i * 330, [x, z] = p; water({ size: s, colours: i % 3 === 1 ? ['#ff9fc0', '#ffc2d6', '#ffe6ee'] : i % 3 === 2 ? [c[2] || '#ffffff', c[1], c[0]] : ['#ffd0de', '#fff0f4', '#ffffff'], delay: at, life: 9300 - at, turn: rnd(0, TAU), place(P) { P.set(x, TABLE + 0.03 + float(x, z), z); } }); heart(x, z, s * 0.8, at + 900); e.up.push([at, x, z]); }
    for (let i = 0; i < 20; i++) { const r = rnd(0.3, 0.62), p = free(r, i % 4); if (!p) continue; const at = 500 + i * 110, [x, z] = p, g = rnd(0, TAU), b = X.bit('pad', { way: 'stay', x, y: TABLE + 0.04, z, s: [r, r, r], color: '#ffffff', shade: rnd(0.8, 1.25), delay: at, grow: 700, life: 9400 - at, gone: 600, pose(q, ms) { q.y = TABLE + 0.04 + float(x, z); q.q.copy(qOf(UP, g + 0.05 * Math.sin(ms / 1400 + i))).multiply(qOf(XX, 0.02 * Math.sin(ms / 700 + i))); } }); if (b) e.up.push([at, x, z]); }
    // out of the air
    for (let i = 0, n = Math.min(10, X.count(10)); i < n; i++) { const s = rnd(0.5, 0.7), p = free(s * 0.5, i < 8); if (!p) continue; const [x, z] = p, at = 250 + i * 420, T = 2700 + rnd(-200, 300), y0 = rnd(5, 6.2) + (e.tall ? 1.5 : 0), g0 = rnd(0, TAU), dr = rnd(0.4, 0.9), where = (ms, P) => { const k = clamp01(ms / T), f = 1 - Math.pow(1 - k, 1.5), up = 1 - f; return P.set(x + Math.sin(ms / 700 + g0) * dr * up, lerp(y0, TABLE + 0.03, f) + (k >= 1 ? float(x, z) : 0), z + Math.cos(ms / 830 + g0) * dr * up); }, hp = V(0, 0, 0);
      water({ size: s, colours: i % 2 ? [c[2] || '#ffffff', c[1], c[0]] : ['#ffc2d6', '#ffe6ee', '#ffffff'], bud: 500, open: 2300, delay: at, life: 9300 - at, place(P, tilt, ms) { where(ms, P); tilt.setFromAxisAngle(UP, ms / 2600 + g0).multiply(qOf(XX, 0.3 * Math.sin(ms / 640 + g0) * (1 - clamp01(ms / T)))); } }); heart(x, z, s * 0.8, at + 500, (ms) => where(ms + 500, hp)); e.falls.push([at + T - 120, x, z]); }
  }
  W.bloom = { films: [], end() { X.sea(0); },
    start(e) {
      e.lotus = e.form === 'lotus'; const c = e.c = cols(e, e.lotus ? ['#6a8ae8', '#b8c8ff', '#ffffff', '#f3d38a'] : ['#d2466f', '#ff8fb0', '#b0204a', '#ffd0dc']);
      if (e.lotus) { pond(e, c); return; }
      e.s0 = rimOf(e.kx, e.kz); const G = 3100, green = ['#3f6b2a', '#4f7f34', '#2f5320', '#5c8a3c'], p = V(0, 0, 0), p2 = V(0, 0, 0); X.grow({ start: e.s0, grow: G, life: 9700, fadeOut: 800 }); X.flash({ x: 0, y: 4, z: 0, color: '#ffd0c0', power: 7, rise: 1500, hold: 5400, fade: 2000, reach: 2 });
      // when the tip of the vine comes by
      const when = (s) => { const d = apart(s, e.s0) / 1.1; let lo = 0, hi = 1; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (ease(m) < d) lo = m; else hi = m; } return lo * G; };
      for (let n = X.count(104), i = 0; i < n; i++) { const s = (i + rnd(0.1, 0.9)) / n, at = when(s) + rnd(60, 200), sz = rnd(0.22, 0.36), sd = i % 2 ? 1 : -1; X.vinePath(s, i % 2, p); const g = Math.atan2(p.z, p.x) + sd * rnd(0.3, 1.5), q = qOf(UP, Math.PI / 2 - g).multiply(qOf(XX, rnd(0.5, 1.35))), b = X.bit('leaf', { way: 'stay', x: p.x, y: p.y, z: p.z, s: [sz, sz, sz], color: pick(green), shade: rnd(0.85, 1.15), delay: at, grow: 500, life: 9500 - at + rnd(-500, 0), gone: 500 }); b.q.copy(q); }
      const R = Math.min(20, X.count(20)); for (let i = 0; i < R; i++) { const s = (i + 0.5 + rnd(-0.16, 0.16)) / R, at = when(s) + 250; X.vinePath(s, 0, p); X.vinePath(s + 0.01, 0, p2); const g = Math.atan2(p.z, p.x), front = depth(e, p.x, p.z) < -2.5, tilt = qOf(V(Math.sin(g), 0, -Math.cos(g)), -rnd(0.15, 0.6)); flower({ kind: 'rosette', rings: GARDEN, x: p.x, y: p.y + 0.03, z: p.z, size: rnd(0.46, 0.64) * (front ? 0.78 : 1), tilt, colours: i % 3 === 2 ? [c[1], c[1], c[3] || c[1]] : [c[2] || c[0], c[0], c[0], c[1]], bud: 800, open: 1700, delay: at, life: 9450 - at }); (e.roses = e.roses || []).push([at + 1500, p.x, p.y + 0.3, p.z]); }
    },
    run(e, t, dt) {
      if (e.lotus) {
        for (const f of e.up) if (t >= f[0] && !f[3]) { f[3] = true; X.ripple(e.lake, f[1], f[2], 0.16); }
        for (const f of e.falls) if (t >= f[0] && !f[3]) { f[3] = true; X.ripple(e.lake, f[1], f[2], 0.55); X.sparks(20, { x: f[1], y: TABLE + 0.12, z: f[2], r: 0.15, speed: 2, low: 0.5, high: 1.4, life: 1.1, size: 0.034, colors: ['#ffffff', '#d8f4ff', '#ffe9b0'], g: 5, drag: 0.6, streak: 0.02, gain: 2.2 }); }
        X.sea(0.5 * smooth(600, 2000, t) * smooth(9300, 8000, t));
        if (t < 8600) for (let i = per(e, 'm', 74, dt); i > 0; i--) { const g = rnd(0, TAU), r = rnd(3, 7); X.spark(Math.cos(g) * r, rnd(-0.3, 3.4), Math.sin(g) * r, rnd(-0.15, 0.15), rnd(0.05, 0.4), rnd(-0.15, 0.15), rnd(1.4, 2.8), 0.042, pick(['#fff2c8', '#ffe28a', '#d8ffb0']), { g: -0.05, flutter: 0.25, streak: 0, twinkle: 1.1, gain: 2.2 }); }
        if (t > 1200 && t < 8000) for (let i = per(e, 'pl', 13, dt); i > 0; i--) { const g = rnd(0, TAU), r = 7 * Math.sqrt(Math.random()), s = rnd(0.16, 0.26); X.bit('petal', { x: Math.cos(g) * r, y: rnd(4.4, 5.6), z: Math.sin(g) * r, vx: rnd(-0.5, 0.5), vz: rnd(-0.5, 0.5), s: [s, s * 1.3, s], way: 'flutter', color: pick(['#ffc2d6', '#ffe6ee', c2(e)]), shade: rnd(0.9, 1.1), spin: rnd(1, 4), life: 9500 - t + rnd(-600, 0), gone: 500 }); }
        once(e, 'shine', 6900, t, () => { lit(e, { x: e.x, y: 2.8, z: e.z, color: '#dfe6ff', power: 28, rise: 180, hold: 240, fade: 1700, reach: 2.8, walls: 1.5 }); for (const [, x, z] of e.falls) X.sparks(14, { x, y: TABLE + 0.2, z, r: 0.2, speed: 2.6, low: 0.9, high: 1.5, life: 2.4, size: 0.03, colors: ['#ffe9b0', '#ffffff'], g: -0.3, drag: 0.8, flutter: 0.12, streak: 0, twinkle: 0.8, gain: 2.6 }); halo(e.x, e.z, 5, { life: 1700, grow: 1600, c0: '#9fb4ff', fadeIn: 40, fadeOut: 900, a: 0.6 }); });
        return;
      }
      for (const r of e.roses || []) if (t >= r[0] && !r[4]) { r[4] = true; for (let i = X.count(5); i > 0; i--) X.spark(r[1], r[2], r[3], rnd(-0.5, 0.5), rnd(0.4, 1.4), rnd(-0.5, 0.5), rnd(0.8, 1.6), 0.024, '#ffe9b0', { g: -0.1, drag: 0.8, flutter: 0.15, streak: 0, twinkle: 1.2, gain: 2.3 }); }
      if (t > 1800 && t < 8200) for (let i = per(e, 'p', 24 + 40 * smooth(5200, 6600, t), dt); i > 0; i--) { const g = rnd(0, TAU), r = 7 * Math.sqrt(Math.random()); petal(e, Math.cos(g) * r, rnd(4.6, 6), Math.sin(g) * r, rnd(-0.6, 0.6), rnd(-0.3, 0.2), rnd(-0.6, 0.6)); }
      if (t < 8600) for (let i = per(e, 'g', 34, dt); i > 0; i--) { const [x, z] = rim(rnd(0, 1), rnd(4.2, 5.2)); X.spark(x, rnd(0.1, 0.9), z, rnd(-0.2, 0.2), rnd(0.2, 0.8), rnd(-0.2, 0.2), rnd(1, 2), 0.022, '#ffe9c0', { g: -0.08, flutter: 0.18, streak: 0, twinkle: 1.3, gain: 2 }); }
      once(e, 'shine', 6300, t, () => { lit(e, { x: e.x, y: 2.8, z: e.z, color: '#ffc8c0', power: 24, rise: 200, hold: 240, fade: 1700, reach: 2.6, walls: 1.4 }); for (let i = X.count(60); i > 0; i--) petal(e, e.x + rnd(-0.3, 0.3), rnd(0.3, 2), e.z + rnd(-0.3, 0.3), rnd(-4, 4), rnd(3, 8), rnd(-4, 4)); });
    },
  };

  // ------------------------------------------------------------------ the blow that fells the king
  // q: { obj, x, z, H (how tall he stands), dx, dz (away from the winner), colours, form, el, key }. Gives { skin, mode(k): how far it has
  // taken hold of him }. He gets up again afterwards, so nothing of him is lost.
  const DO = { fire: ['burn', ['#ff5a14', '#ffc46a'], 0.52], lightning: ['volt', ['#5f8cff', '#dfe9ff'], 1], petals: ['petal', null, 0.7], stone: ['stone', null, 0.9], melt: ['choc', ['#3a190b', '#ffdcb4'], 0.72], freeze: ['frost', ['#f4fbff', '#7fbdf2'], 0.9], fireworks: ['night', ['#3a5fd8', '#ffe2a0', '#8a5ae0'], 1], harvest: ['gilt', ['#ffb648', '#fff0c8'], 1], weld: ['light', ['#ff8a30', '#ffe0a0'], 0.9], vortex: ['ink', ['#07060d', '#6a4fc0'], 0.7], burst: ['gilt', ['#ffc85a', '#fff3d0'], 1], bloom: ['petal', null, 0.7] };
  function smite(kind, q) {
    const a = Object.assign({ x: 0, z: 0, H: 1.7, dx: 0, dz: 1, el: {} }, q), c = cols(a, kind === 'petals' || kind === 'bloom' ? ['#ff9fb8', '#ffc4d4', '#ffe4ec', '#e86a8a'] : ['#ffcf62', '#ff5a7a', '#ffe6b0']), sand = a.form === 'sand', y = a.H * 0.55, at = { x: a.x, y, z: a.z }, e = { t: 0, lastLit: -1e9 };
    const [mode, own2, most] = sand ? ['sand', ['#d9b478', '#b48a4c'], 0.8] : DO[a.form] || DO[kind] || DO.burst, rock = [a.el.stone || '#b8ad9c', '#7d7263', '#ffe6bc'];
    if (kind === 'calm') { X.flash({ x: a.x, y: a.H + 0.5, z: a.z, color: '#ffdf9a', power: 9, rise: 500, hold: 300, fade: 1400, reach: 1.4, walls: 0.4 }); X.trace('glow', { x: a.x, z: a.z, r: 1.1, life: 3200, c0: '#ffcf7a', grow: 500, fadeIn: 420, fadeOut: 1700, a: 0.5 }); return a.obj ? { most: 0.4, skin: X.dress(a.obj, 'light', ['#ffe0c4', '#fff4e6']) } : null; }
    const flash = (color, power, rise, fade) => lit(e, { x: a.x, y: a.H + 0.6, z: a.z, color, power, rise: rise || 24, hold: 60, fade: fade || 620, reach: 1.6, walls: 1.4 });
    if (sand) { X.whirl({ x: a.x, z: a.z, h: a.H * 1.5, r0: 0.34, r1: 0.7, flare: 1.7, sway: 0.1, spin: 1.9, a: 0.6, twist: 3.4, c0: '#ecd0a0', c1: '#b48c50', life: 1300, fadeIn: 240, fadeOut: 500 }); flash('#ffe0a8', 14, 60); cloud(a.x, 0, a.z, 6, { film: 'mist', s: 0.2, s1: 0.5, r: 0.25, speed: 1.6, tint: '#d9b680', a: 0.5, life: 1700, f0: 2 }); }
    else if (kind === 'fire') { X.play('fire', { x: a.x, z: a.z, s: 0.62, s1: 0.7, pull: 0.7, tint: '#5e5047', gain: 0.42, gain1: 0.26, er: 0.85, erFrom: 0.4, a: 0.9 }); for (let i = 0; i < 3; i++) X.play('burn', { x: a.x + rnd(-0.1, 0.1), z: a.z + rnd(-0.1, 0.1), s: a.H * 0.62, s1: a.H * 0.4, life: 1500, fadeIn: 0.1, fadeOut: 0.4, up: 1, a: 0.6, gain: 0.5, pull: 0.3 * i, er: 0.5 }); X.sparks(70, { ...at, r: 0.15, speed: 5.4, low: 0, high: 1.3, life: 1.2, size: 0.032, colors: ['#ffb347', '#ff7a20', '#ffe0a0'], gain: 3, streak: 0.04 }); flash('#ff9a4a', 44); X.trace('scorch', { x: a.x, z: a.z, r: 1.2, life: 6000, heat: 2800, grow: 160, c0: '#0d0806', c1: '#ff6418', fadeOut: 1500 }); }
    else if (kind === 'lightning') { strike(e, a.x, a.H * 0.96, a.z, 0.16); for (let i = 0; i < 7; i++) { const g = rnd(0, TAU), r = rnd(0.8, 1.7); over(V(a.x + Math.cos(g) * 0.2, 0.03, a.z + Math.sin(g) * 0.2), V(a.x + Math.cos(g) * r, 0.03, a.z + Math.sin(g) * r), 0.034, rnd(260, 480), 1); } X.trace('star', { x: a.x, z: a.z, r: 1.1, life: 6000, heat: 1700, grow: 90, c0: '#0c0b10', c1: '#7fa4ff', fadeIn: 60, fadeOut: 1500 }); }
    else if (kind === 'stone') { flash('#ffe6bc', 20, 18, 380); fling('chip', 40, a.x, y, a.z, { ry: a.H * 0.4, r: 0.2, up: 2.4, out: 2.4, s0: 0.012, s1: 0.05, color: [rock[0], rock[1]], life: 2600 }); cloud(a.x, 0, a.z, 7, { film: 'mist', s: 0.18, s1: 0.44, r: 0.2, speed: 1.5, tint: a.el.dust || '#cdbfa8', a: 0.6, life: 1700, f0: 1.5 }); X.trace('cracks', { x: a.x, z: a.z, r: 1, life: 6000, grow: 140, c0: '#120d0a', c1: '#e8dcc4', fadeIn: 30, fadeOut: 1500 }); }
    else if (kind === 'melt') { for (let i = X.count(46); i > 0; i--) { const yy = a.H + rnd(0.6, 3); X.bit('drop', { x: a.x + rnd(-0.06, 0.06), y: yy, z: a.z + rnd(-0.06, 0.06), vy: -6, g: 9, s: rnd(0.045, 0.085), way: 'splat', color: '#3a1a0c', life: rnd(170, 380), gone: 30 }); } fling('drop', 26, a.x, a.H * 0.96, a.z, { up: 1.8, out: 1.6, s0: 0.018, s1: 0.045, way: 'splat', color: COCOA, life: 1500, scatter: 420 }); flash('#ffcf98', 12, 60); X.puddle({ x: a.x, z: a.z, r: 1.6, blobs: Array.from({ length: 8 }, (_, i) => { const g = i / 8 * TAU, r = i ? 0.46 : 0; return { x: Math.cos(g) * r, z: Math.sin(g) * r, r: i ? rnd(0.18, 0.32) : 0.5, delay: 260 + 40 * i, grow: 900 }; }), color: '#321407', rough: 0.07, life: 6200, dry: 1200, sheen: '#241006' }); }
    else if (kind === 'freeze') { flash('#b8deff', 20, 50); X.trace('frost', { x: a.x, z: a.z, r: 1.35, life: 6400, grow: 620, from: 0.1, to: 1.05, c0: '#ffffff', c1: '#9fd0f4', fadeIn: 60, fadeOut: 1500 }); cloud(a.x, -0.05, a.z, 7, { film: 'mist', s: 0.14, s1: 0.36, r: 0.3, speed: 1.8, tint: '#d8edff', a: 0.4, life: 2000, f0: 2 }); X.sparks(50, { ...at, r: 0.3, ry: a.H * 0.4, speed: 2.4, life: 1.5, size: 0.024, colors: ['#ffffff', '#cfe9ff'], g: 2.4, drag: 1.5, streak: 0.006, twinkle: 1, gain: 2.6 }); }
    else if (kind === 'fireworks') { X.sparks(90, { x: a.x, y: 0.08, z: a.z, r: 0.3, speed: 5.4, low: 0.5, high: 1.5, life: 1.3, size: 0.034, colors: c, gain: 3, streak: 0.045 }); burstOf(a.x, a.H + 0.9, a.z, 80, c, { speed: 4.2 }); flash(c[0], 34); cloud(a.x, 0, a.z, 5, { film: 'mist', s: 0.2, s1: 0.5, r: 0.2, speed: 1.4, tint: '#d8cab8', a: 0.42, life: 1900, f0: 2 }); }
    else if (kind === 'weld') { X.sparks(190, { x: a.x - a.dx * 0.25, y: a.H * 0.4, z: a.z - a.dz * 0.25, r: 0.1, speed: 6.4, low: -0.2, high: 1.4, life: 1.5, size: 0.032, colors: STEEL, gain: 3.4, streak: 0.05, bounce: 0.5 }); flash('#ffe0b0', 36); }
    else if (kind === 'vortex') { X.trace('ink', { x: a.x, z: a.z, r: 1.15, life: 2600, grow: 600, from: 0.1, to: 0.95, close: 900, c0: '#04030a', c1: '#38278a', fadeIn: 40, fadeOut: 60 }); flash('#9a86ff', 18, 60, 900); fling('drop', 36, a.x, 0.1, a.z, { r: 0.4, up: 3, out: 1.4, s0: 0.018, s1: 0.045, way: 'splat', color: ['#0a0812', '#1a1236'], life: 1500 }); }
    else if (kind === 'petals' || kind === 'bloom') { const e2 = { c, t: 6500 }; for (let i = X.count(70); i > 0; i--) { const g = rnd(0, TAU), v = rnd(0.6, 2.6), b = petal(e2, a.x + Math.cos(g) * 0.3, rnd(0.1, a.H), a.z + Math.sin(g) * 0.3, Math.cos(g) * v - Math.sin(g) * 2, rnd(0.6, 3.4), Math.sin(g) * v + Math.cos(g) * 2); b.tag = null; b.s = b.s.map((s) => s * 0.72); } flash('#ffc8d4', 14, 60, 900); }
    else { flash('#ffdb92', 28); fling('foil', 60, a.x, y, a.z, { ry: 0.5, r: 0.2, up: 4.4, out: 2.6, s0: 0.05, s1: 0.11, way: 'flutter', color: GOLD, life: 3600 }); X.sparks(60, { ...at, speed: 5, life: 1.3, size: 0.028, colors: GOLD, gain: 3, streak: 0.03, twinkle: 0.6 }); }
    const colours = own2 || (kind === 'stone' ? rock : kind === 'petals' ? [c[0], c[2] || c[0], c[1] || c[0]] : [c[0], '#fff0c8']); shake(0.05);
    return a.obj ? { most, skin: X.dress(a.obj, mode, colours, { plane: [0, y, 0, 0] }) } : null;
  }

  // ------------------------------------------------------------------ for a calmer player: a warm light and slow sparks, nothing that flashes or flies
  W.calm = { films: [], start(e) { const c = e.c = cols(e, GOLD); X.flash({ x: e.x, y: 3.4, z: e.z, color: '#ffdf9a', power: 16, rise: 1600, hold: 3400, fade: 3200, reach: 2.6 }); X.trace('glow', { x: e.x, z: e.z, r: 2.6, life: 8200, c0: '#ffcf7a', grow: 1600, fadeIn: 1400, fadeOut: 3000, a: 0.6 }); for (let i = 0; i < 4; i++) { const [x, z] = rim(i / 4 + 0.125, 3); X.trace('glow', { x, z, r: 3, life: 8600, c0: c[i % c.length], grow: 2400, fadeIn: 2600, fadeOut: 3000, a: 0.22, delay: 400 }); } },
    run(e, t, dt) { if (t < 6400) for (let i = per(e, 'm', 20, dt); i > 0; i--) { const near = Math.random() < 0.4, g = rnd(0, TAU), r = near ? rnd(0.3, 1.6) : 4.4 * Math.sqrt(Math.random()); X.spark((near ? e.x : 0) + Math.cos(g) * r, rnd(0.1, 0.6), (near ? e.z : 0) + Math.sin(g) * r, 0, rnd(0.2, 0.5), 0, rnd(2, 3.2), 0.05, near ? '#ffe6b0' : pick(e.c), { g: 0, flutter: 0.06, streak: 0, gain: 2, white: 0.3 }); } } };

  // ------------------------------------------------------------------ a small cheer
  // For a puzzle solved or a lesson done, for a pawn that becomes a queen: a warm light, sparks, and a few leaves of gold, petals
  // or a little firework, as the player's own win effect has it. q: { k (how big, 1 for the middle of the board), kind, colors, quiet }
  function cheer(x, y, z, q) {
    const k = q.k || 1, kind = q.kind, c = q.colors && q.colors.length ? q.colors : GOLD, e = { c, t: 6700 }, soft = q.quiet;
    X.flash({ x, y: y + 0.7, z, color: '#ffdb92', power: soft ? 7 : 20 * k, rise: soft ? 500 : 40, hold: soft ? 400 : 80, fade: soft ? 1500 : 900, reach: 1.2 + 0.8 * k, walls: k });
    X.trace('ring', { x, z, r: 2.6 * k, life: 1100, grow: 1000, fadeIn: 30, fadeOut: 560, a: 0.55, c0: '#ffd98a' });
    if (soft) { for (let i = X.count(18 * k); i > 0; i--) { const g = rnd(0, TAU), r = 1.4 * k * Math.sqrt(Math.random()); X.spark(x + Math.cos(g) * r, rnd(0.1, 0.7), z + Math.sin(g) * r, 0, rnd(0.2, 0.5), 0, rnd(1.6, 2.8), 0.045, pick(GOLD), { g: 0, flutter: 0.06, streak: 0, gain: 2, white: 0.3, delay: rnd(0, 0.6) }); } return; }
    if (kind === 'fireworks') for (let i = 0; i < (k < 0.8 ? 1 : 3); i++) burstOf(x + [0, -1.7, 1.7][i], y + [1.6, 1, 1.2][i], z + [0, -0.8, 0.6][i], 76, [c[i % c.length], c[(i + 1) % c.length]], { speed: 3.6, delay: 0.42 * i });
    else if (kind === 'petals') for (let i = X.count(90 * k); i > 0; i--) { const g = rnd(0, TAU), v = rnd(1, 8); petal(e, x + rnd(-0.3, 0.3), rnd(0.2, y), z + rnd(-0.3, 0.3), Math.cos(g) * v, rnd(2, 6), Math.sin(g) * v); }
    else if (kind !== 'sparks') for (let i = X.count(96 * k); i > 0; i--) { const g = rnd(0, TAU), v = rnd(1, 9); foil(e, x + rnd(-0.15, 0.15), rnd(0.2, y), z + rnd(-0.15, 0.15), Math.cos(g) * v, rnd(2.5, 7), Math.sin(g) * v); }
    X.sparks(Math.round((kind === 'sparks' ? 120 : 60) * k), { x, y: y * 0.5, z, r: 0.12, speed: 5 * (0.5 + 0.5 * k), low: 0.3, high: 1.5, life: 1.3, size: 0.03, colors: [...c, '#fff0c4'], gain: 3, streak: 0.035, twinkle: 0.5 });
    glitter(x, y + 0.4, z, 34 * k, 0.5 + 0.8 * k, ['#fff2c8', c[0]]);
  }

  return { storms: W, smite, cheer, rim, rimOf };
}
if (typeof module !== 'undefined') module.exports = ChacklateWins;
