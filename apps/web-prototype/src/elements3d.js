// Element effects for the 3D table, in eleven families: fire, lightning, petals, stone, melt, freeze,
// fireworks, weld, vortex, burst and bloom. This file is the director; what the effects are made of
// (films of real fire and smoke, sparks, bolts, chips and petals, a piece's burning or freezing skin,
// its broken parts, traces on the board, flashes of light) is the kit in fx3d.js.
//
// A capture: the taken piece takes the hit. It burns to ash, shatters as stone or ice, melts into a
// puddle, is cut in two by a welder's spark or drawn down into an ink whirlpool, on its own square,
// before the winner steps onto it; then it stands whole again in its tray. Every family leaves its
// trace on the square for a few seconds. How big and how long follows the piece (scene.js, TAKES).
// A win: the same family at room size, for about ten seconds.
//
// Every capture effect in the Collection names its family (`strike`) and has a matching victory
// effect (`storm`); `form` picks a look of its own inside the family (sand, star, lotus). Effects
// without a family use the room's own element.
//
// Nothing dims the screen. Bright flashes come at most twice a second, well under the limit of three
// a second for photosensitive players, and a calmer player (reduced motion) gets one quiet look for all
// of them, `calm`: soft light, and nothing that flashes, flies or shakes.
function ChacklateElements(THREE, o) {
  const X = (typeof ChacklateFx !== 'undefined' ? ChacklateFx : require('./fx3d.js'))(THREE, o);
  const { camera } = o, { TAU, rnd, clamp01, lerp, smooth, tone } = X;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), pick = (l) => l[Math.floor(Math.random() * l.length)], bell = (k) => Math.sin(Math.PI * clamp01(k));
  const cols = (a, def) => (a.colors && a.colors.length ? a.colors : def);
  // `per` times a second, and about every `ms`, both thinned with the detail of the table
  const per = (a, key, perSec, dt) => { const k = (a.acc[key] || 0) + perSec * X.amount() * dt, n = Math.floor(k); a.acc[key] = k - n; return n; };
  const every = (a, key, ms, t) => { if (a.acc[key] === undefined || t - a.acc[key] >= ms) { a.acc[key] = t; return true; } return false; };
  const once = (a, key, at, k, fn) => { if (k >= at && !a.fired.has(key)) { a.fired.add(key); fn(); } };
  const ring = (R) => { const w = rnd(0, TAU), r = R * Math.sqrt(Math.random()); return [Math.cos(w) * r, Math.sin(w) * r]; };
  let shakeNow = 0; const shake = (v) => { shakeNow = Math.max(shakeNow, v); };
  // a soft cloud of dust or smoke: n sprites of the powder film, thrown out from (x, y, z)
  function cloud(x, y, z, n, p) { n = X.count(n); for (let i = 0; i < n; i++) { const w = (i + rnd(0.1, 0.9)) / n * TAU, sp = (p.speed || 0) * rnd(0.6, 1.1); X.play(p.film || 'puff', Object.assign({ x: x + Math.cos(w) * (p.r || 0), y: y + rnd(0, p.ry || 0), z: z + Math.sin(w) * (p.r || 0), vx: Math.cos(w) * sp + (p.dx || 0), vz: Math.sin(w) * sp + (p.dz || 0), drag: 2.2, rot: rnd(-0.3, 0.3), fadeOut: 0.55, a: 0.9 }, p, { s: (p.s || 0.3) * rnd(0.8, 1.2), s1: (p.s1 || p.s || 0.3) * rnd(0.9, 1.25), delay: (p.delay || 0) + rnd(0, p.scatter || 0) })); } }
  // chips, drops, petals: thrown out from a place. p: up, out, along (dx, dz), size...
  function fling(kind, n, x, y, z, p) { n = X.count(n); for (let i = 0; i < n; i++) { const w = rnd(0, TAU), u = rnd(0.35, 1), sp = (p.out || 1) * u, [ox, oz] = ring(p.r || 0.1), s = rnd(p.s0 || 0.03, p.s1 || 0.07); X.bit(kind, Object.assign({}, p, { x: x + ox, y: y + rnd(0, p.ry || 0.1), z: z + oz, vx: Math.cos(w) * sp + (p.dx || 0) * rnd(0.5, 1.3), vy: (p.up || 1.5) * rnd(0.45, 1.1), vz: Math.sin(w) * sp + (p.dz || 0) * rnd(0.5, 1.3), s: p.flat ? [s, s * rnd(0.9, 1.3), s] : s, color: Array.isArray(p.color) ? pick(p.color) : p.color, shade: rnd(0.8, 1.15), life: rnd(0.75, 1.15) * (p.life || 2600), spin: rnd(4, 14), delay: p.scatter ? rnd(0, p.scatter) : 0 })); } }
  // a place on the piece's skin as it stands now (its own points, highest first): k picks the height
  const skinAt = (a, i) => { const q = a.pts[Math.max(0, Math.min(a.pts.length - 1, i | 0))]; return q ? V(q.p.x, q.p.y, q.p.z).applyMatrix4(a.obj.matrixWorld) : V(a.x, a.H / 2, a.z); };

  // ------------------------------------------------------------------ captures
  // Each family has: films (fetched as soon as it is equipped), cut (the piece is broken into parts ahead of
  // time), run (the attacker on its way, carrying the effect), hit (the blow lands), step (k from 0 to 1,
  // until nothing of the piece is left standing) and end. `a` is the capture: the piece (obj, H high, on
  // x, z), which way the blow came (dx, dz), how grand it is (P: a pawn 0.5, the queen 1.5), its colours
  // and the time it has (life, ms).
  const HITS = {};
  const hide = (a) => { if (a.skin) { a.skin.off(); a.skin = null; } a.gone = true; a.obj.visible = false; };
  const mid = (a, k) => V(a.x, a.H * (k === undefined ? 0.5 : k), a.z), blow = (a) => V(a.x - a.dx * 0.28, a.H * 0.55, a.z - a.dz * 0.28);
  const EMBER = ['#ff7a20', '#ffb040', '#ff5210'];
  const ember = (x, y, z, s, up, life) => X.spark(x, y, z, rnd(-0.5, 0.5), rnd(0.3, 1) * up, rnd(-0.5, 0.5), life * rnd(0.5, 1.2), s * rnd(0.6, 1.3), pick(EMBER), { g: -0.5, drag: 1.1, flutter: 0.16, streak: 0, gain: 2.4, twinkle: 0.4, white: 0.3 });

  // Fire: a fireball takes it, it stands charred in climbing flames and falls to ash from the head down; the
  // square keeps a scorch mark whose cracks glow and cool under a thread of smoke.
  HITS.fire = { films: ['fire', 'burn', 'flame', 'puff', 'wisp'],
    run(a, t, dt) {
      const m = a.m, s = 0.3 + 0.14 * a.P;
      if (every(a, 'tail', 55, t)) X.play('flame', { x: m.x + rnd(-0.1, 0.1), y: m.y + 0.04, z: m.z + rnd(-0.1, 0.1), s, s1: s * 0.5, life: 320, fadeIn: 0.15, fadeOut: 0.7, up: 1, a: 0.9, gain: 0.5, pull: 0.25, vy: 0.25, er: 0.5 });
      for (let i = per(a, 'e', 50, dt); i > 0; i--) ember(m.x + rnd(-0.2, 0.2), m.y + rnd(0.1, 0.8), m.z + rnd(-0.2, 0.2), 0.028, 0.8, 0.6);
    },
    hit(a) {
      const s = 0.36 + 0.34 * a.P, b = a.H / 1.1, c = blow(a);
      X.play('fire', { x: a.x, z: a.z, s, s1: s * 1.06, pull: 0.85, tint: '#4a3d35', gain: 0.44, gain1: 0.4, er: 0.85, erFrom: 0.4, a: 0.92 });
      X.play('fire', { x: c.x, y: a.H * 0.12, z: c.z, s: s * 0.72, s1: s * 0.84, rot: rnd(-0.4, 0.4), delay: 25, f0: 2, pull: 0.6, tint: '#3a302a', gain: 0.4, gain1: 0.34, er: 0.85, erFrom: 0.4, a: 0.9 });
      const stay = a.life + 160; for (const [pull, al, ox] of [[0.02, 0.9, 0], [0.5, 0.5, 0.04], [0.42, 0.4, -0.07]]) X.play('burn', { x: a.x + ox, z: a.z, s: b * 1.12, s1: b * 0.62, life: stay, fadeIn: 0.1, fadeOut: 0.3, up: 1, a: al, gain: 0.5, pull, er: 0.35, erFrom: 0.6, tint: '#40342c' });
      X.flash({ x: a.x, y: a.H * 0.7 + 0.25, z: a.z, color: '#ff9a4a', power: 20 + 22 * a.P, rise: 26, hold: 70, fade: 700 + 500 * a.P, flicker: 0.3, walls: 1.2 });
      X.sparks(46 * a.P + 14, { x: c.x, y: c.y, z: c.z, r: 0.15, speed: 4.4 + 1.6 * a.P, low: -0.1, high: 1.2, dx: a.dx * 1.3, dz: a.dz * 1.3, life: 1.1, size: 0.03, colors: ['#ff8a20', '#ff6412', '#ffc060'], gain: 2.3, streak: 0.035 });
      X.trace('scorch', { x: a.x, z: a.z, r: 0.84 + 0.22 * a.P, life: 5600, heat: 2600 + 500 * a.P, grow: 180, c0: '#0d0806', c1: '#ff6418', fadeIn: 180, fadeOut: 1500 });
      a.skin = X.dress(a.obj, 'burn', ['#ff5a14', '#ffc46a']); shake(0.05 * a.P);
    },
    step(a, k, t, dt) {
      const d = smooth(0.36, 0.98, k); if (a.skin) { a.skin.set(smooth(-0.1, 0.34, k), d); if (d > 0.35) a.skin.shadow(false); }
      for (let i = per(a, 'ash', d > 0 && d < 1 ? 150 * a.P + 60 : 0, dt); i > 0; i--) { const p = skinAt(a, (d * 0.94 + rnd(-0.06, 0.06)) * a.pts.length); if (Math.random() < 0.55) X.bit('ash', { x: p.x, y: p.y, z: p.z, vx: rnd(-0.5, 0.5) + a.dx * 0.3, vy: rnd(0.1, 1.1), vz: rnd(-0.5, 0.5) + a.dz * 0.3, s: rnd(0.007, 0.02), way: 'flutter', color: pick(['#15100d', '#2a211b', '#4a4038']), life: rnd(1500, 3600) }); else ember(p.x, p.y, p.z, 0.026, 1.5, 0.9); }
      once(a, 'smoke', 0.3, k, () => { for (let i = 0; i < 2; i++) X.play('wisp', { x: a.x + rnd(-0.12, 0.12), y: 0.02, z: a.z + rnd(-0.12, 0.12), s: 0.62 + 0.2 * a.P, s1: 0.95 + 0.3 * a.P, life: 2900 + 500 * i, a: 0.5, tint: '#57504a', up: 1, fadeIn: 0.2, fadeOut: 0.55, er: 0.5, pull: 0.3, delay: i * 260 }); });
      if (a.L < 3 && every(a, 'flare', 260, t)) X.flash({ x: a.x, y: a.H * 0.5 + 0.2, z: a.z, color: '#ff8430', power: 11 * (1 - k * 0.6), rise: 120, hold: 60, fade: 520, flicker: 0.4 });
    },
    end(a) { hide(a); cloud(a.x, 0.02, a.z, 2, { s: 0.16, s1: 0.3, r: 0.1, speed: 0.3, tint: '#3f3833', a: 0.5, life: 1300, pull: 0.5 }); },
  };

  // Lightning: a bolt as tall as the room, arcs crawl over the piece and out across the board, and it bursts into
  // glowing fragments; a burnt star stays on the square.
  const sky = (a, w, life, br) => X.bolt(V(a.x + rnd(-1.4, 1.4), 7.5, a.z + rnd(-2.2, -0.4)), V(a.x + rnd(-0.05, 0.05), a.H * rnd(0.86, 1), a.z + rnd(-0.05, 0.05)), { width: w, life, branches: br, rough: 0.17, color: a.glow, deep: 6 });
  const crawl = (a, R, w, life) => { const g = rnd(0, TAU), r = R * rnd(0.55, 1), p = V(a.x + Math.cos(g) * 0.18, 0.03, a.z + Math.sin(g) * 0.18), q = V(a.x + Math.cos(g) * r, 0.03, a.z + Math.sin(g) * r); const b = X.bolt(p, q, { width: w, life, branches: 1, rough: 0.24, color: a.glow, deep: 4 }); for (const l of b.lines) for (const v of l.p) v.y = 0.025 + Math.abs(v.y - 0.03) * 0.25; };
  HITS.lightning = { films: ['mist', 'wisp'], cut: true,
    run(a, t) {
      const m = a.m; a.glow = a.glow || tone('#6f97ff');
      if (every(a, 'arc', 75, t)) { const g = rnd(0, TAU), p = V(m.x + Math.cos(g) * 0.14, m.y + rnd(0.4, 0.9), m.z + Math.sin(g) * 0.14); X.bolt(p, V(m.x + Math.cos(g) * rnd(0.3, 0.55), 0.03, m.z + Math.sin(g) * rnd(0.3, 0.55)), { width: 0.022, life: 130, branches: 0, rough: 0.3, color: a.glow, deep: 4 }); }
      if (every(a, 'lit', 240, t)) X.flash({ x: m.x, y: m.y + 0.6, z: m.z, color: '#9db8ff', power: 5, rise: 80, fade: 300 });
    },
    hit(a) {
      a.glow = tone('#6f97ff'); sky(a, 0.13 + 0.03 * a.P, 480, 7); sky(a, 0.07, 360, 4); if (a.L < 3) sky(a, 0.06, 420, 4);
      for (let i = 0; i < 5 + 3 * a.P; i++) crawl(a, 0.9 + 0.55 * a.P, 0.032, rnd(240, 460));
      X.flash({ x: a.x, y: a.H + 0.7, z: a.z, color: '#b4caff', power: 46 + 26 * a.P, rise: 14, hold: 60, fade: 620, walls: 1.8 });
      X.sparks(40 * a.P + 16, { x: a.x, y: a.H, z: a.z, r: 0.1, speed: 5.5, low: -0.5, high: 1.1, life: 0.9, size: 0.026, colors: ['#cfe0ff', '#8fb0ff', '#ffffff'], gain: 3.4, streak: 0.04 });
      X.trace('star', { x: a.x, z: a.z, r: 0.72 + 0.24 * a.P, life: 5600, heat: 1700, grow: 90, c0: '#0c0b10', c1: '#7fa4ff', fadeIn: 60, fadeOut: 1500 });
      a.skin = X.dress(a.obj, 'volt', ['#5f8cff', '#dfe9ff']); shake(0.06 * a.P);
    },
    step(a, k, t) {
      if (a.skin) a.skin.set(smooth(-0.1, 0.12, k), smooth(0.42, 0.62, k) * 0.8);
      if (k < 0.66 && every(a, 'crawl', 34, t)) { const n = a.pts.length, p = skinAt(a, rnd(0, n)), q = skinAt(a, rnd(0, n)); X.bolt(p.sub(mid(a)).multiplyScalar(1.12).add(mid(a)), q.sub(mid(a)).multiplyScalar(1.12).add(mid(a)), { width: 0.02, life: 110, branches: 0, rough: 0.34, color: a.glow, deep: 4 }); if (Math.random() < 0.5) crawl(a, 0.75 + 0.3 * a.P, 0.022, 190); }
      if (a.L < 3) once(a, 'again', 0.34, k, () => sky(a, 0.085, 300, 5));
      once(a, 'burst', 0.62, k, () => {
        const c = mid(a, 0.5); a.parts = X.shatter(a.key, a.obj, { mode: 'volt', k: 0.55, d: 0.1, colors: ['#5f8cff', '#dfe9ff'], raw: { light: '#9fc0ff', dark: '#4a6fd8', glow: '#7ea6ff', heat: 3.4, rough: 0.5, rugged: 0.6 }, life: 2600, gone: 800, posts: a.posts }); hide(a);
        if (a.parts) a.parts.burst({ from: blow(a), mid: V(a.x, a.H * 0.3, a.z), dir: V(a.dx, 0.1, a.dz), drive: 0.9, out: 2.3, up: 2.3, spin: 17, power: 0.8 + 0.2 * a.P });
        X.sparks(54 * a.P + 22, { x: c.x, y: c.y, z: c.z, r: 0.18, ry: a.H * 0.35, speed: 5.2, low: -0.3, high: 1.25, life: 1.2, size: 0.03, colors: ['#ffffff', '#a9c4ff', '#7fa0ff'], gain: 3.4, streak: 0.04 });
        X.flash({ x: a.x, y: a.H * 0.6, z: a.z, color: '#a8c2ff', power: 22 + 8 * a.P, rise: 24, hold: 20, fade: 480 }); X.trace('ring', { x: a.x, z: a.z, r: 1.3 + 0.4 * a.P, life: 460, grow: 420, c0: '#7fa4ff', fadeIn: 20, fadeOut: 200 });
        cloud(a.x, 0.02, a.z, 3, { film: 'mist', s: 0.2, s1: 0.42 + 0.1 * a.P, r: 0.12, speed: 0.7, tint: '#767a88', a: 0.6, life: 1500 });
      });
      if (a.parts) a.parts.heat(3.4 * Math.pow(Math.max(0, 1 - (X.now - a.parts.born) / 1500), 1.6));
    },
    end(a) { hide(a); X.play('wisp', { x: a.x, y: 0.02, z: a.z, s: 0.6, s1: 0.95, life: 2600, a: 0.36, tint: '#8a90a0', up: 1, fadeIn: 0.2, fadeOut: 0.5, er: 0.5, pull: 0.3 }); },
  };

  // Petal Burst: it pales to blossom and comes apart from the head down into petals that whirl up, scatter and lie on
  // the board.
  HITS.petals = { films: [],
    run(a, t, dt) { const m = a.m, c = cols(a, ['#ff9fb8', '#ffc4d4', '#ffe4ec', '#e86a8a']); for (let i = per(a, 'p', 34, dt); i > 0; i--) { const s = rnd(0.06, 0.1); X.bit('petal', { x: m.x + rnd(-0.25, 0.25), y: m.y + rnd(0.1, 0.9), z: m.z + rnd(-0.25, 0.25), vx: rnd(-0.4, 0.4), vy: rnd(0, 0.7), vz: rnd(-0.4, 0.4), s: [s, s * 1.3, s], way: 'flutter', color: pick(c), spin: rnd(3, 8), life: rnd(1500, 2400) }); } },
    hit(a) {
      const c = a.c = cols(a, ['#ff9fb8', '#ffc4d4', '#ffe4ec', '#e86a8a']); a.skin = X.dress(a.obj, 'petal', [c[0], c[2] || c[0], c[1] || c[0]]); a.spun = 0;
      X.flash({ x: a.x, y: a.H * 0.7, z: a.z, color: '#ffc2d2', power: 7 + 2 * a.P, rise: 70, hold: 120, fade: 900 }); X.trace('glow', { x: a.x, z: a.z, r: 0.9 + 0.3 * a.P, life: 1100, c0: c[0], grow: 160, fadeOut: 700, a: 0.5 });
      for (let i = X.count(18 * a.P + 6); i > 0; i--) X.spark(a.x + rnd(-0.3, 0.3), rnd(0.1, a.H), a.z + rnd(-0.3, 0.3), rnd(-0.6, 0.6), rnd(0.2, 1.2), rnd(-0.6, 0.6), rnd(0.6, 1.3), 0.024, '#fff0f4', { g: -0.2, flutter: 0.1, streak: 0, twinkle: 1, gain: 1.8 });
      const R = 0.5 + 0.22 * a.P, born = X.now, tall = a.H * 1.3; a.wind = (b) => { if (b.tag !== a) return; const x = b.x - a.x, z = b.z - a.z, r = Math.hypot(x, z) + 1e-3, e = (X.now - born) / (a.life * 1.25), w = e < 1 ? 1 : Math.max(0, 1 - (e - 1) * 2.2); if (w <= 0) return; const lift = b.y < tall ? 1 : 0.2; b.wx += (-z / r * 5.2 - x / r * (r - R * (0.8 + 0.5 * b.y)) * 5) * w; b.wz += (x / r * 5.2 - z / r * (r - R * (0.8 + 0.5 * b.y)) * 5) * w; b.wy += (2.1 * lift + 1.5) * w; };
    },
    step(a, k, t, dt) {
      const d = smooth(0.1, 1, k); if (a.skin) { a.skin.set(smooth(-0.08, 0.3, k), d); if (d > 0.3) a.skin.shadow(false); }
      const total = X.count(120 * a.P + 60); while (a.spun < total * Math.min(1, d * 1.04)) { const p = skinAt(a, (a.spun++ / total) * 0.98 * a.pts.length + rnd(-6, 6)), x = p.x - a.x, z = p.z - a.z, s = rnd(0.065, 0.12); X.bit('petal', { x: p.x, y: p.y, z: p.z, vx: x * 2.4 - z * 4, vy: rnd(0.3, 1.1), vz: z * 2.4 + x * 4, s: [s, s * rnd(1.15, 1.4), s], way: 'flutter', color: pick(a.c), shade: rnd(0.9, 1.1), spin: rnd(3, 9), life: rnd(3000, 5200), gone: 900, tag: a }); }
    },
    end(a) { hide(a); },
  };

  // Stone: it turns to stone from where it was struck, cracks and shatters; chips skip over the board and a little powder
  // stays.
  const ROCK = (a) => ({ light: a.el.stone || '#a69c8d', dark: tone(a.el.stone || '#a69c8d').clone().multiplyScalar(0.5), dust: a.el.dust || '#cdbfa8' });
  HITS.stone = { films: ['puff', 'mist'], cut: true,
    run(a, t) { const m = a.m; if (every(a, 'dust', 60, t) && m.y < 0.3) X.play('puff', { x: m.x, y: 0.01, z: m.z, s: 0.13, s1: 0.24, life: 620, a: 0.55, tint: ROCK(a).dust, fadeOut: 0.6, f0: 10, vx: rnd(-0.2, 0.2), vz: rnd(-0.2, 0.2), pull: 0.4 }); },
    hit(a) {
      const r = a.r = ROCK(a), c = blow(a), q = V(c.x, c.y, c.z).applyMatrix4(a.obj.matrixWorld.clone().invert()); a.skin = X.dress(a.obj, 'stone', [r.light, r.dark, '#fff0cc'], { plane: [q.x, q.y, q.z, 0] });
      X.flash({ x: c.x, y: c.y + 0.1, z: c.z, color: '#ffe6bc', power: 9 + 5 * a.P, rise: 18, hold: 20, fade: 340 }); fling('chip', 10 * a.P + 5, c.x, c.y, c.z, { up: 1.8, out: 1.7, dx: -a.dx * 0.6, dz: -a.dz * 0.6, s0: 0.014, s1: 0.035, color: [r.light, r.dark] });
      X.sparks(12 * a.P + 6, { x: c.x, y: c.y, z: c.z, speed: 4, life: 0.5, size: 0.022, colors: ['#ffe2a8', '#ffc070'], gain: 2.6 }); shake(0.045 * a.P);
    },
    step(a, k, t) {
      const B = a.L === 3 ? 0.42 : 0.5; if (a.skin) { a.skin.set(smooth(-0.06, B * 0.66, k), smooth(B * 0.5, B, k)); if (k > B * 0.6) a.v.tilt = 0.018 * Math.sin(t / 13); }
      if (k > B * 0.5 && k < B && every(a, 'crumb', 60, t)) { const p = skinAt(a, rnd(0, a.pts.length)); X.bit('chip', { x: p.x, y: p.y, z: p.z, vx: rnd(-0.4, 0.4), vz: rnd(-0.4, 0.4), s: rnd(0.012, 0.03), color: a.r.light }); }
      once(a, 'break', B, k, () => {
        const r = a.r, c = mid(a, 0.4); a.parts = X.shatter(a.key, a.obj, { mode: 'stone', k: 1, d: 1, colors: [r.light, r.dark, '#000000'], raw: { light: r.light, dark: r.dark, rough: 0.95, rugged: 1 }, life: 4200, gone: 900, posts: a.posts }); hide(a);
        if (a.parts) a.parts.burst({ from: blow(a), mid: V(a.x - a.dx * 0.2, a.H * 0.35, a.z - a.dz * 0.2), dir: V(a.dx, 0, a.dz), drive: 1.5, out: 1.25, up: 1.7, spin: 13, power: 0.78 + 0.22 * a.P });
        fling('chip', 42 * a.P + 16, c.x, a.H * 0.15, c.z, { ry: a.H * 0.8, r: 0.2, up: 2.5, out: 2.2, dx: a.dx, dz: a.dz, s0: 0.008, s1: 0.036, color: [r.light, r.light, r.dark], life: 3200 });
        cloud(a.x, 0.0, a.z, 7, { film: 'mist', s: 0.16, s1: 0.34 + 0.12 * a.P, r: 0.16, speed: 1.3 + 0.5 * a.P, tint: r.dust, a: 0.62, life: 1700, f0: 1.5, dx: a.dx * 0.5, dz: a.dz * 0.5, fadeOut: 0.7 }); X.play('mist', { x: a.x, y: a.H * 0.1, z: a.z, s: 0.24 + 0.12 * a.P, s1: 0.42 + 0.16 * a.P, life: 1500, f0: 1, tint: r.dust, a: 0.7, fadeOut: 0.75, pull: 0.5 });
        X.trace('cracks', { x: a.x, z: a.z, r: 0.62 + 0.2 * a.P, life: 5400, grow: 140, c0: '#120d0a', c1: '#e8dcc4', fadeIn: 30, fadeOut: 1400 }); X.trace('powder', { x: a.x + a.dx * 0.12, z: a.z + a.dz * 0.12, r: 0.66 + 0.2 * a.P, life: 5600, c0: r.dust, fadeIn: 500, fadeOut: 1500, a: 0.75 }); shake(0.05 * a.P);
      });
    },
    end(a) { hide(a); },
  };

  // Chocolate Melt: chocolate pours over its head and runs down, it slumps into a glossy puddle with a crown of drops, and
  // steam rises.
  const COCOA = ['#3a1a0c', '#4d2612', '#2a1208'];
  HITS.melt = { films: ['wisp'],
    run(a, t, dt) {
      const m = a.m; for (let i = per(a, 'd', 20, dt); i > 0; i--) X.bit('drop', { x: m.x + rnd(-0.16, 0.16), y: m.y + rnd(0.3, 0.8), z: m.z + rnd(-0.16, 0.16), vx: rnd(-0.3, 0.3), vz: rnd(-0.3, 0.3), s: rnd(0.016, 0.03), way: 'splat', color: pick(COCOA), life: 1200 });
      if (a.left < 210) once(a, 'pour', 0, 1, () => { for (let i = X.count(26); i > 0; i--) { const y = a.H + rnd(0.9, 2.3); X.bit('drop', { x: a.x + rnd(-0.05, 0.05), y, z: a.z + rnd(-0.05, 0.05), vy: -(y - a.H) / 0.2, g: 3, s: rnd(0.04, 0.075), way: 'splat', color: '#3a1a0c', life: rnd(190, 230), gone: 20 }); } });
    },
    hit(a) {
      a.skin = X.dress(a.obj, 'choc', ['#3a190b', '#ffdcb4']); fling('drop', 14 * a.P + 8, a.x, a.H * 0.94, a.z, { up: 1.5, out: 1.3, s0: 0.016, s1: 0.04, way: 'splat', color: COCOA, life: 1500 });
      X.flash({ x: a.x, y: a.H + 0.4, z: a.z, color: '#ffcf98', power: 5 + 3 * a.P, rise: 60, hold: 60, fade: 600 });
      const R = 0.3 + 0.075 * a.P + a.H * 0.05, n = 9, g0 = rnd(0, TAU), grow = a.life * 0.62, at = a.life * 0.36; a.R = R;
      const blobs = [{ x: 0, z: 0, r: R * 1.05, delay: at * 0.7, grow: grow * 1.1 }]; for (let i = 0; i < n; i++) { const g = g0 + (i + rnd(-0.25, 0.25)) / n * TAU, f = rnd(0.62, 1.12); blobs.push({ x0: Math.cos(g) * R * 0.3, z0: Math.sin(g) * R * 0.3, x: Math.cos(g) * R * f, z: Math.sin(g) * R * f, r: R * rnd(0.34, 0.6), delay: at + rnd(0, 0.16) * a.life, grow }); }
      X.puddle({ x: a.x, z: a.z, r: 1.5, blobs, color: '#321407', rough: 0.07, life: a.life + 4800, dry: 1300, sheen: '#241006' });
    },
    step(a, k, t) {
      const m = smooth(0.3, 1.02, k); if (a.skin) { a.skin.set(smooth(-0.05, 0.46, k), m); a.skin.bend(m, 0.25 * m); if (m > 0.3) a.skin.shadow(false); }
      if (k > 0.15 && k < 0.9 && every(a, 'drip', 70, t)) { const p = skinAt(a, rnd(0.1, 0.8) * a.pts.length); X.bit('drop', { x: a.x + (p.x - a.x) * 1.08, y: Math.max(0.05, p.y * (1 - m)), z: a.z + (p.z - a.z) * 1.08, vx: (p.x - a.x) * 1.5, vz: (p.z - a.z) * 1.5, s: rnd(0.014, 0.03), way: 'splat', color: pick(COCOA), life: 900 }); }
      once(a, 'crown', 0.84, k, () => { const n = X.count(13 + 9 * a.P); for (let i = 0; i < n; i++) { const g = i / n * TAU + rnd(-0.4, 0.4), r = a.R * rnd(0.3, 0.95), v = rnd(0.4, 1.3) * (1 + 0.2 * a.P), sz = rnd(0.012, 0.03) * (Math.random() < 0.25 ? 1.7 : 1); X.bit('drop', { x: a.x + Math.cos(g) * r, y: 0.03, z: a.z + Math.sin(g) * r, vx: Math.cos(g) * v, vy: rnd(1.1, 3) + 0.3 * a.P, vz: Math.sin(g) * v, s: sz, way: 'splat', color: pick(COCOA), life: 1500, delay: rnd(0, 170) }); } for (let i = 0; i < 2; i++) X.play('wisp', { x: a.x + rnd(-0.15, 0.15), y: 0.02, z: a.z + rnd(-0.15, 0.15), s: 0.5, s1: 0.85, life: 2600, a: 0.3, tint: '#efe6dc', up: 1, fadeIn: 0.25, fadeOut: 0.55, er: 0.6, pull: 0.3, delay: i * 320 }); });
    },
    end(a) { hide(a); },
  };

  // Deep Freeze: a breath of frost runs over the board and up the piece, crystals grow round its foot, and it breaks as clear
  // ice; mist lies on the square.
  const ICE = { light: '#f0faff', dark: '#86bdec', rough: 0.07, rugged: 0.5, clear: 0.5 };
  HITS.freeze = { films: ['mist'], cut: true,
    run(a, t, dt) {
      const m = a.m; if (every(a, 'mist', 80, t)) X.play('mist', { x: m.x, y: m.y, z: m.z, s: 0.12, s1: 0.22, life: 620, a: 0.3, tint: '#e6f4ff', f0: 3, fadeOut: 0.7, pull: 0.4 });
      for (let i = per(a, 'g', 40, dt); i > 0; i--) X.spark(m.x + rnd(-0.25, 0.25), m.y + rnd(0.1, 0.9), m.z + rnd(-0.25, 0.25), rnd(-0.3, 0.3), rnd(-0.2, 0.4), rnd(-0.3, 0.3), rnd(0.4, 0.9), 0.02, '#cfeaff', { g: 0.6, streak: 0, twinkle: 1, gain: 2, white: 1 });
    },
    hit(a) {
      a.skin = X.dress(a.obj, 'frost', ['#f4fbff', '#7fbdf2']); X.flash({ x: a.x, y: a.H * 0.6, z: a.z, color: '#9fd2ff', power: 6 + 3 * a.P, rise: 60, hold: 100, fade: 800 });
      X.trace('frost', { x: a.x, z: a.z, r: 0.85 + 0.3 * a.P, life: 6000, grow: 620, from: 0.1, to: 1.05, c0: '#ffffff', c1: '#9fd0f4', fadeIn: 60, fadeOut: 1500 }); cloud(a.x, -0.06, a.z, 7, { film: 'mist', s: 0.12, s1: 0.28 + 0.06 * a.P, r: 0.3, speed: 1.7, tint: '#d8edff', a: 0.34, life: 2100, f0: 2, pull: 0.3, fadeIn: 0.12 });
      const n = X.count(11 + 7 * a.P); a.ice = []; for (let i = 0; i < n; i++) { const g = (i + rnd(-0.3, 0.3)) / n * TAU, r = rnd(0.24, 0.5), h = rnd(0.14, 0.34) * (1.25 - r) * (0.8 + 0.3 * a.P), w = rnd(0.05, 0.1), lean = 0.25 + r * 0.9; const q = new THREE.Quaternion().setFromAxisAngle(V(Math.sin(g), 0, -Math.cos(g)), -lean).multiply(new THREE.Quaternion().setFromAxisAngle(UP, rnd(0, TAU))); const b = X.bit('crystal', { x: a.x + Math.cos(g) * r, y: -0.01, z: a.z + Math.sin(g) * r, s: [w, h, w], way: 'stay', grow: a.life * 0.4, delay: rnd(0, 0.2) * a.life, color: pick(['#e6f6ff', '#c2e4ff', '#ffffff']), life: 9000, gone: 260 }); b.q.copy(q); a.ice.push(b); }
    },
    step(a, k, t, dt) {
      if (a.skin) { a.skin.set(smooth(-0.05, 0.5, k), 0); if (k > 0.5) a.v.tilt = 0.012 * Math.sin(t / 11); } for (let i = per(a, 'g', k < 0.62 ? 50 : 0, dt); i > 0; i--) { const p = skinAt(a, rnd(0, a.pts.length)); X.spark(p.x, p.y, p.z, rnd(-0.2, 0.2), rnd(-0.1, 0.3), rnd(-0.2, 0.2), rnd(0.4, 1), 0.022, '#d8efff', { g: 0.5, streak: 0, twinkle: 1, gain: 2.4, white: 1 }); }
      once(a, 'break', 0.64, k, () => {
        const c = mid(a, 0.4); a.parts = X.shatter(a.key, a.obj, { mode: 'frost', k: 1, colors: ['#f4fbff', '#7fbdf2'], raw: ICE, life: 4000, gone: 1000, posts: a.posts }); hide(a);
        if (a.parts) a.parts.burst({ from: blow(a), mid: V(a.x - a.dx * 0.15, a.H * 0.3, a.z - a.dz * 0.15), dir: V(a.dx, 0, a.dz), drive: 1.1, out: 1.7, up: 1.9, spin: 15, power: 0.78 + 0.22 * a.P });
        for (const b of a.ice) { b.life = X.now - b.born + 1; if (Math.random() < 0.8) X.bit('crystal', { x: b.x, y: 0.1, z: b.z, vx: (b.x - a.x) * rnd(2, 5), vy: rnd(1, 2.6), vz: (b.z - a.z) * rnd(2, 5), s: [b.s[0], b.s[1] * 0.6, b.s[2]], color: '#dff2ff', life: 2600 }); }
        fling('crystal', 26 * a.P + 12, c.x, a.H * 0.15, c.z, { ry: a.H * 0.8, r: 0.18, up: 2.4, out: 2, dx: a.dx * 0.7, dz: a.dz * 0.7, s0: 0.018, s1: 0.055, color: ['#e6f6ff', '#bfe2ff', '#ffffff'], life: 2900 });
        X.sparks(44 * a.P + 20, { x: c.x, y: c.y, z: c.z, ry: a.H * 0.4, r: 0.2, speed: 2.6, low: -0.2, high: 1.3, life: 1.5, size: 0.022, colors: ['#ffffff', '#cfe9ff'], g: 3, drag: 1.6, streak: 0.006, twinkle: 1, gain: 2.6 });
        cloud(a.x, -0.05, a.z, 6, { film: 'mist', s: 0.16, s1: 0.34 + 0.08 * a.P, r: 0.2, speed: 1.5, tint: '#e4f2ff', a: 0.42, life: 2300, f0: 1.5, pull: 0.4 }); X.flash({ x: a.x, y: a.H * 0.5, z: a.z, color: '#c8e6ff', power: 4 + 2 * a.P, rise: 30, hold: 20, fade: 420 }); shake(0.04 * a.P);
      });
    },
    end(a) { hide(a); },
  };

  // Caramel Rockets: it shoots up on a trail of sparks and bursts high over the board, and the coloured light falls on the
  // pieces. Starfall (form 'star'): a star comes down on it, and it goes up in starlight.
  const burstOf = (x, y, z, n, c, p) => X.sparks(n, Object.assign({ x, y, z, r: 0.04, ball: true, even: true, speed: 4.4, life: 1.5, g: 2.4, drag: 1.9, size: 0.045, streak: 0.045, gain: 3, colors: c, white: 0.9, bounce: 0.3 }, p));
  const glitter = (x, y, z, n, R, c, p) => { n = X.count(n); for (let i = 0; i < n; i++) { const t = rnd(0, TAU), u = rnd(-1, 1), r = R * Math.cbrt(Math.random()), q = Math.sqrt(1 - u * u); X.spark(x + Math.cos(t) * q * r, y + u * r, z + Math.sin(t) * q * r, rnd(-0.3, 0.3), rnd(-0.2, 0.3), rnd(-0.3, 0.3), rnd(0.5, 1.2), 0.03, pick(c), Object.assign({ g: 1.2, drag: 1, streak: 0, twinkle: 1.4, gain: 3, delay: rnd(0.25, 0.8), white: 1 }, p)); } };
  HITS.fireworks = { films: ['puff', 'mist', 'flame'],
    run(a, t, dt) {
      const m = a.m, c = cols(a, ['#ffb85a', '#ffe0a8', '#ff6a8a']);
      for (let i = per(a, 's', 110, dt); i > 0; i--) X.spark(m.x + rnd(-0.12, 0.12), m.y + rnd(0.02, 0.3), m.z + rnd(-0.12, 0.12), rnd(-1, 1) - a.dx * 1.2, rnd(0.2, 1.6), rnd(-1, 1) - a.dz * 1.2, rnd(0.3, 0.7), 0.026, pick(c), { gain: 2.6 });
      if (a.form !== 'star' || a.left > 460) return;
      // the star on its way down
      const f = clamp01(1 - a.left / 460), s = a.from || (a.from = V(a.x + (a.x > 0 ? -1 : 1) * 3.4, 6.4, a.z - 3.6)), e = V(a.x, a.H * 0.7, a.z), p = s.clone().lerp(e, f * f * 0.35 + f * 0.65), d = e.clone().sub(s).normalize();
      X.spark(p.x, p.y, p.z, 0, 0, 0, 0.05, 0.34, '#fff1c8', { g: 0, streak: 0, gain: 4, white: 1 }); for (let i = X.count(7); i > 0; i--) X.spark(p.x + rnd(-0.06, 0.06), p.y + rnd(-0.06, 0.06), p.z + rnd(-0.06, 0.06), -d.x * rnd(0.4, 2.4) + rnd(-0.35, 0.35), -d.y * rnd(0.4, 2.4) + rnd(-0.35, 0.35), -d.z * rnd(0.4, 2.4) + rnd(-0.35, 0.35), rnd(0.4, 1), 0.04, pick(c), { g: 0.8, streak: 0.03, twinkle: 0.7, gain: 2.8, white: 1 });
      if (every(a, 'lit', 150, t)) X.flash({ x: p.x, y: Math.max(1, p.y - 1), z: p.z, color: '#ffe3a8', power: 8 + 16 * f, rise: 90, fade: 260 });
    },
    hit(a) {
      const c = a.c = cols(a, ['#ffb85a', '#ffe0a8', '#ff6a8a']), star = a.form === 'star'; a.top = star ? 0 : 1.35 + 0.95 * a.P; a.at = star ? 0 : 0.6;
      a.skin = star ? X.dress(a.obj, 'night', ['#3a5fd8', '#ffe9b8', '#8a5ae0']) : X.dress(a.obj, 'light', [c[0], '#ffb45a'], { plane: [0, 0, 0, 0] });
      if (star) {
        const y = a.H * 0.7; X.flash({ x: a.x, y: y + 0.5, z: a.z, color: '#ffe2b0', power: 17 + 10 * a.P, rise: 20, hold: 50, fade: 800, walls: 1.5 }); burstOf(a.x, y, a.z, 60 * a.P + 26, ['#ffe9b8', '#ffffff', '#a9c0ff'], { speed: 4.6, streak: 0.06, life: 0.9 });
        // the splash: stars skid out over the board and lie there twinkling
        X.sparks(70 * a.P + 34, { x: a.x, y: 0.12, z: a.z, r: 0.2, speed: 4.4 + 1.2 * a.P, low: 0.02, high: 0.34, life: 2.3, size: 0.03, colors: ['#ffffff', '#ffe9b8', '#a9c0ff'], g: 7, drag: 2.6, streak: 0.03, twinkle: 1, gain: 3, bounce: 0.3, white: 1 });
        for (let i = 0; i < 3; i++) X.spark(a.x, y, a.z, 0, 0, 0, 0.22 + 0.1 * i, 0.5 + 0.28 * i, i ? '#9db8ff' : '#fff1cc', { g: 0, streak: 0, gain: i ? 0.9 : 2.4, white: i ? 0 : 1 }); X.trace('ring', { x: a.x, z: a.z, r: 1.5 + 0.4 * a.P, life: 620, grow: 560, c0: '#8fa8ff', fadeIn: 20, fadeOut: 320, a: 0.55 }); X.trace('glow', { x: a.x, z: a.z, r: 1.1 + 0.3 * a.P, life: a.life, c0: '#4a6ae0', grow: 200, fadeOut: a.life * 0.5, a: 0.5 }); shake(0.04 * a.P);
      } else {
        X.sparks(40 * a.P + 20, { x: a.x, y: 0.06, z: a.z, r: 0.16, speed: 3.4, low: 0.05, high: 0.5, life: 0.8, size: 0.03, colors: c, gain: 3, streak: 0.04 }); cloud(a.x, 0.0, a.z, 7, { s: 0.11, s1: 0.24 + 0.06 * a.P, r: 0.14, speed: 1.9, tint: '#cdbfae', a: 0.6, life: 1150, f0: 6, fadeOut: 0.75 }); cloud(a.x, 0.0, a.z, 4, { film: 'mist', s: 0.2, s1: 0.5 + 0.1 * a.P, r: 0.2, speed: 1.6, tint: '#d8cab8', a: 0.5, life: 2400, f0: 2 });
        X.flash({ x: a.x, y: 0.5, z: a.z, color: c[0], power: 14 + 6 * a.P, rise: 30, hold: 60, fade: 420 }); X.trace('scorch', { x: a.x, z: a.z, r: 0.42 + 0.1 * a.P, life: 4200, heat: 1100, grow: 120, c0: '#1a120c', c1: c[0], a: 0.7, fadeOut: 1200 });
      }
    },
    step(a, k, t, dt) {
      const c = a.c, v = a.v;
      if (a.form === 'star') {
        const d = smooth(0.3, 1, k); if (a.skin) { a.skin.set(smooth(-0.1, 0.26, k), smooth(0.3, 1, k)); if (d > 0.5) a.skin.shadow(false); }
        for (let i = per(a, 'up', d > 0 ? 300 * a.P + 120 : 40, dt); i > 0; i--) { const p = skinAt(a, (d > 0 ? d * rnd(0.8, 1.05) : Math.random()) * a.pts.length); X.spark(p.x, p.y, p.z, (p.x - a.x) * 1.2, rnd(0.5, 1.9), (p.z - a.z) * 1.2, rnd(0.8, 1.9), 0.03, pick(['#ffffff', '#ffe9b8', '#a9c0ff', '#ffe9b8']), { g: -0.5, drag: 0.9, flutter: 0.12, streak: 0, twinkle: 1.3, gain: 3, white: 0.9 }); }
        if (k > 0.3 && every(a, 'lit', 220, t)) X.flash({ x: a.x, y: a.H * 0.7, z: a.z, color: '#ffe8b8', power: 9 * (1 - k), rise: 90, fade: 320 });
        return;
      }
      if (k < a.at) {
        const r = smooth(0.1, a.at, k), e = Math.pow(clamp01((k - 0.1) / (a.at - 0.1)), 1.9); v.squash = k < 0.1 ? 0.22 * bell(k / 0.1) : -0.16 * bell(r); v.y = a.top * e; v.yaw += dt * 16 * e; if (a.skin) { a.skin.u.uFxP.value.w = 1.5 * smooth(0, 0.16, k) * (0.85 + 0.15 * Math.sin(t / 17)); a.skin.set(0.02 + 0.2 * r * r * r, 0); a.skin.shadow(k < 0.3); }
        once(a, 'flame', 0.06, k, () => { for (const [w, g] of [[0.34, 0.9], [0.2, 1.5]]) X.play('flame', { x: a.x, y: 0, z: a.z, up: -1, rot: Math.PI, s: w, s1: w * 1.15, life: a.life * (a.at - 0.06), fadeIn: 0.12, fadeOut: 0.06, a: 0.9, gain: g * 0.5, pull: 0.3, er: 0, fps: 60, follow(q) { q.x = a.x + rnd(-0.006, 0.006); q.y = a.v.y - w * 0.72; } }); });
        for (let i = per(a, 'jet', 420, dt); i > 0; i--) X.spark(a.x + rnd(-0.07, 0.07), v.y + 0.04, a.z + rnd(-0.07, 0.07), rnd(-0.7, 0.7), rnd(-3.4, -1), rnd(-0.7, 0.7), rnd(0.35, 0.9), 0.032, pick(c), { g: 2.4, gain: 3, streak: 0.045 });
        if (e > 0.02 && every(a, 'smoke', 34, t)) X.play('puff', { x: a.x + rnd(-0.03, 0.03), y: v.y * 0.97, z: a.z + rnd(-0.03, 0.03), s: 0.09, s1: 0.22, life: 1500, f0: 14, a: 0.55, tint: '#d8cab8', fadeOut: 0.7, pull: 0.3, up: -1, vx: rnd(-0.1, 0.1) });
        if (every(a, 'lit', 110, t)) X.flash({ x: a.x, y: v.y + 0.2, z: a.z, color: c[0], power: 9 + 8 * e, rise: 50, fade: 200 }); a.high = v.y + a.H * 0.5;
      }
      once(a, 'burst', a.at, k, () => {
        const y = a.high || a.top + a.H * 0.5; hide(a); a.v.y = 0; burstOf(a.x, y, a.z, 130 * a.P + 60, [c[0], c[1] || c[0]], { speed: 4 + 1.6 * a.P, size: 0.05 }); burstOf(a.x, y, a.z, 50 * a.P + 24, [c[3] || c[2] || c[0]], { speed: 2.4 + 0.8 * a.P, size: 0.05, life: 1.2 }); glitter(a.x, y - 0.2, a.z, 60 * a.P + 26, 1.1 + 0.6 * a.P, ['#fff4d0', c[1] || c[0]]);
        X.play('puff', { x: a.x, y, z: a.z, s: 0.26 + 0.14 * a.P, s1: 0.5 + 0.2 * a.P, up: -1, life: 1700, f0: 4, a: 0.5, tint: '#cfc0b0', fadeOut: 0.7 }); X.spark(a.x, y, a.z, 0, 0, 0, 0.16, 0.9 + 0.3 * a.P, '#fff0d0', { g: 0, streak: 0, gain: 3, white: 1 });
        X.flash({ x: a.x, y: y + 0.1, z: a.z, color: c[0], power: 52 + 40 * a.P, rise: 20, hold: 60, fade: 900, walls: 1.6 }); a.again = c[3] || c[2] || c[1];
      });
      if (a.again && a.L < 3) once(a, 'second', a.at + 0.3, k, () => { X.flash({ x: a.x, y: a.high, z: a.z, color: a.again, power: 24, rise: 60, hold: 30, fade: 620 }); glitter(a.x, a.high - 0.4, a.z, 40, 1.5, [a.again, '#ffffff'], { delay: rnd(0.02, 0.3) }); });
    },
    end(a) { hide(a); },
  };

  // Welder's Sparks: a point of white light runs through it, sparks pour off and skip over the board, and the top slides away
  // along a cut that glows and cools.
  const HOT = ['#ff7418', '#ffd28a'];
  HITS.weld = { films: ['puff', 'wisp'],
    run(a, t, dt) { const m = a.m; for (let i = per(a, 's', 130, dt); i > 0; i--) X.spark(m.x - a.dx * 0.2, 0.03, m.z - a.dz * 0.2, rnd(-1.1, 1.1) - a.dx * rnd(0.5, 3), rnd(0.5, 2.6), rnd(-1.1, 1.1) - a.dz * rnd(0.5, 3), rnd(0.3, 0.8), 0.024, pick(['#ffd27a', '#ffb347', '#fff2c8']), { gain: 3, streak: 0.04 }); if (every(a, 'lit', 130, t)) X.flash({ x: m.x, y: 0.3, z: m.z, color: '#ffc070', power: 6, rise: 50, fade: 200 }); },
    hit(a) {
      // the cut slopes across the view, falling to the side away from the blow
      const s = Math.sign(a.dx * a.eye.z - a.dz * a.eye.x) || 1, side = a.side = V(a.eye.z, 0, -a.eye.x).multiplyScalar(s), n = UP.clone().multiplyScalar(0.87).addScaledVector(side, 0.44).addScaledVector(a.eye, 0.22).normalize(); a.n = n; a.c = V(a.x, a.H * 0.5, a.z);
      const inv = a.obj.matrixWorld.clone().invert(), q = a.c.clone().applyMatrix4(inv), ln = n.clone().transformDirection(inv); a.skin = X.dress(a.obj, 'cut', HOT, { side: 1, plane: [ln.x, ln.y, ln.z, -ln.dot(q)] });
      a.cap = a.obj.clone(); a.obj.parent.add(a.cap); a.hat = X.dress(a.cap, 'cut', HOT, { half: true, side: -1, plane: [ln.x, ln.y, ln.z, -ln.dot(q)] }); a.q0 = a.obj.quaternion.clone(); a.p0 = a.obj.position.clone();
      a.u = V().crossVectors(n, a.eye).normalize(); X.flash({ x: a.x - a.dx * 0.3, y: a.H * 0.6, z: a.z - a.dz * 0.3, color: '#dfe8ff', power: 9 + 4 * a.P, rise: 30, hold: 30, fade: 300 });
    },
    step(a, k, t, dt) {
      const C = 0.42, w = clamp01(k / C); if (!a.skin) return;
      if (k < C) {
        const e = lerp(-1, 1, w * w * (3 - 2 * w)), r = 0.36, p = a.c.clone().addScaledVector(a.u, e * r).addScaledVector(a.eye, Math.sqrt(Math.max(0, 1 - e * e)) * r * 0.9); a.skin.set(w, 0, 0); a.hat.set(w, 0, 0);
        X.spark(p.x, p.y, p.z, 0, 0, 0, 0.04, 0.26, '#a9c4ff', { g: 0, streak: 0, gain: 1.7, white: 0.4 }); X.spark(p.x, p.y, p.z, 0, 0, 0, 0.05, 0.085, '#ffffff', { g: 0, streak: 0, gain: 8, white: 1 });
        for (let i = per(a, 'pour', 420 + 200 * a.P, dt); i > 0; i--) { const g = rnd(0, TAU), sp = rnd(1, 4.6); X.spark(p.x, p.y, p.z, Math.cos(g) * sp * 0.6 + a.eye.x * 1.3 + a.side.x * rnd(0, 2), rnd(-0.6, 3.1), Math.sin(g) * sp * 0.6 + a.eye.z * 1.3 + a.side.z * rnd(0, 2), rnd(0.5, 1.3), rnd(0.016, 0.034), pick(['#ffd27a', '#ffb347', '#fff2c8', '#ff9430']), { gain: 3.4, streak: 0.045, bounce: 0.5 }); }
        if (every(a, 'lit', 75, t)) X.flash({ x: p.x + a.eye.x * 0.3, y: p.y + 0.15, z: p.z + a.eye.z * 0.3, color: Math.random() < 0.5 ? '#dfe9ff' : '#ffd9a0', power: 8 + 3 * a.P, rise: 30, fade: 170 });
        return;
      }
      // the top slides off along the cut, tips over and lands beside
      const f = (k - C) / (1 - C), cool = Math.pow(1 - f, 1.3), d = smooth(0.55, 1, f); once(a, 'slip', 0, 1, () => { a.T = 0; a.vel = a.side.clone().multiplyScalar(0.5).addScaledVector(V(a.dx, 0, a.dz), 0.35); a.vel.y = -0.2; a.spin = 0; a.pos = V(0, 0, 0); });
      a.T += dt; const down = a.side.clone().addScaledVector(a.n, -a.side.dot(a.n)).normalize(), G = 9; if (a.pos.y > -a.H * 0.42) { a.vel.addScaledVector(down, G * 0.55 * dt); if (a.T > 0.13) { a.vel.y -= G * 0.6 * dt; a.spin += dt * (2.5 + a.T * 14); } a.pos.addScaledVector(a.vel, dt); } else { a.pos.y = -a.H * 0.42; a.vel.multiplyScalar(Math.exp(-5 * dt)); a.spin += dt * 2 * Math.exp(-a.T * 2); a.pos.addScaledVector(V(a.vel.x, 0, a.vel.z), dt); once(a, 'thud', 0, 1, () => { X.sparks(20 * a.P + 8, { x: a.x + a.pos.x, y: 0.05, z: a.z + a.pos.z, speed: 2.6, life: 0.7, size: 0.024, colors: ['#ffb347', '#ffd27a'], gain: 3 }); shake(0.03 * a.P); }); }
      const ax = V().crossVectors(UP, a.side).normalize(), turn = new THREE.Quaternion().setFromAxisAngle(ax, Math.min(a.spin, 1.5)), c0 = V(a.x, a.H * 0.62, a.z), o2 = a.p0.clone().sub(c0).applyQuaternion(turn).add(c0).add(a.pos);
      a.cap.position.copy(o2); a.cap.quaternion.copy(turn).multiply(a.q0); a.skin.set(cool, 1, d); a.hat.set(cool, 1, d); if (d > 0.1) { a.skin.shadow(false); a.hat.shadow(false); }
      for (let i = per(a, 'em', d > 0 ? 170 * a.P + 50 : 40, dt); i > 0; i--) { const p = skinAt(a, rnd(0.45, 1) * a.pts.length); ember(p.x, p.y, p.z, 0.022, 1.1, 0.8); if (d > 0) ember(a.x + a.pos.x + rnd(-0.2, 0.2), rnd(0.05, a.H * 0.4), a.z + a.pos.z + rnd(-0.2, 0.2), 0.022, 1.1, 0.8); }
      if (every(a, 'glow', 240, t)) X.flash({ x: a.x, y: a.H * 0.6, z: a.z, color: '#ff8a34', power: 9 * cool, rise: 90, fade: 380 });
    },
    end(a) { if (a.cap && a.cap.parent) { a.hat.off(); a.cap.parent.remove(a.cap); } a.cap = null; hide(a); X.trace('scorch', { x: a.x, z: a.z, r: 0.42 + 0.1 * a.P, life: 3600, heat: 1500, grow: 100, c0: '#17100b', c1: '#ff9434', a: 0.8, fadeOut: 1200 }); X.play('wisp', { x: a.x, y: 0.02, z: a.z, s: 0.5, s1: 0.8, life: 2400, a: 0.34, tint: '#8c857c', up: 1, fadeIn: 0.2, fadeOut: 0.5, er: 0.5, pull: 0.3 }); },
  };

  // Ink Whirlpool: ink spreads under it and climbs it, and the whirl wrings it and draws it down through the board. Sandstorm
  // (form 'sand'): a dust devil wraps it and carries it off grain by grain.
  const swirl = (b, r0, r1, y0, y1, turns, life) => { const g0 = rnd(0, TAU); return (q, t) => { const k = clamp01(t / life), r = lerp(r0, r1, k), g = g0 + turns * TAU * Math.pow(k, 1.5); b.px = b.cx + Math.cos(g) * r; b.pz = b.cz + Math.sin(g) * r; q.x = b.px; q.z = b.pz; q.y = lerp(y0, y1, k); }; };
  const GRAIN = ['#e8c890', '#c89a50', '#f4dcb0', '#a87a40'];
  function grains(a, n, p) { n = X.count(n); for (let i = 0; i < n; i++) { const q = p(i); X.bit('chip', Object.assign({ s: rnd(0.007, 0.016), color: pick(GRAIN), life: rnd(700, 1700), gone: 300, spin: 6, drag: 0.6 }, q)); } }
  HITS.vortex = { films: ['mist'],
    run(a, t, dt) {
      const m = a.m; if (a.form === 'sand') { if (every(a, 'd', 60, t)) X.play('mist', { x: m.x, y: m.y - 0.02, z: m.z, s: 0.14, s1: 0.3, life: 1000, a: 0.6, tint: '#d9b57c', f0: 2.5, fadeOut: 0.65, pull: 0.4 }); grains(a, 70 * dt, () => ({ x: m.x + rnd(-0.2, 0.2), y: m.y + rnd(0, 0.6), z: m.z + rnd(-0.2, 0.2), vx: rnd(-1, 1), vy: rnd(0, 1.4), vz: rnd(-1, 1) })); return; }
      for (let i = per(a, 'd', 26, dt); i > 0; i--) X.bit('drop', { x: m.x + rnd(-0.18, 0.18), y: m.y + rnd(0.2, 0.9), z: m.z + rnd(-0.18, 0.18), vx: rnd(-0.5, 0.5), vz: rnd(-0.5, 0.5), vy: rnd(-0.2, 0.8), s: rnd(0.014, 0.03), way: 'splat', color: '#0b0913', life: 1200 });
    },
    hit(a) {
      if (a.form === 'sand') {
        a.skin = X.dress(a.obj, 'sand', ['#d9b478', '#b48a4c']); X.flash({ x: a.x - a.dx * 0.5, y: a.H + 0.9, z: a.z - a.dz * 0.5, color: '#ffe0a8', power: 9, rise: 60, hold: 80, fade: 700 });
        // the devil: a turning funnel, grains that ride it, and a low skirt of dust where it stands
        X.whirl({ x: a.x, z: a.z, h: a.H * 1.45 + 0.35, r0: 0.3, r1: 0.5 + 0.16 * a.P, flare: 1.7, sway: 0.1, spin: 1.9, a: 0.62, twist: 3.4, c0: '#ecd0a0', c1: '#b48c50', life: a.life * 1.28, fadeIn: a.life * 0.3, fadeOut: a.life * 0.4 });
        const n = X.count(9 + 4 * a.P); for (let i = 0; i < n; i++) { const g0 = rnd(0, TAU), life = rnd(0.7, 1) * a.life; X.play('mist', { up: -1, s: 0.12, s1: 0.3 + 0.06 * a.P, life, delay: rnd(0, a.life * 0.6), f0: rnd(2, 7), fps: 5, a: 0.42, tint: pick(['#dcb880', '#c9a063', '#ead0a0']), fadeIn: 0.25, fadeOut: 0.5, pull: 0.15, follow(q, k) { const r = 0.34 + 0.34 * k, g = g0 + k * 7; q.x = a.x + Math.cos(g) * r; q.z = a.z + Math.sin(g) * r; q.y = 0.1 + 0.16 * k; } }); }
        X.trace('powder', { x: a.x, z: a.z, r: 0.75 + 0.2 * a.P, life: a.life + 4600, c0: '#dcbc86', fadeIn: a.life * 0.6, fadeOut: 1500, a: 0.85 }); return;
      }
      a.skin = X.dress(a.obj, 'ink', ['#07060d', '#6a4fc0']); X.flash({ x: a.x, y: a.H * 0.8, z: a.z, color: '#9a86ff', power: 9 + 3 * a.P, rise: 80, hold: 120, fade: 900 });
      a.pool = X.trace('ink', { x: a.x, z: a.z, r: 0.78 + 0.16 * a.P, life: a.life + 1500, grow: a.life * 0.45, from: 0.1, to: 0.92, c0: '#04030a', c1: '#38278a', fadeIn: 40, fadeOut: 60, close: 900 });
      const n = X.count(26 * a.P + 14); for (let i = 0; i < n; i++) { const g0 = rnd(0, TAU), r0 = rnd(0.45, 0.95), y0 = rnd(0.1, 1.1) * a.H, life = rnd(0.5, 0.9) * a.life, s = rnd(0.014, 0.04); X.bit('drop', { s: [s, s, s], way: 'stay', life, gone: 120, grow: 90, delay: rnd(0, 0.45) * a.life, color: pick(['#0a0812', '#15102a']), pose(b, t) { const k = t / life, r = r0 * Math.pow(1 - k, 0.8), g = g0 + 8 * k * k + 2 * k; b.x = a.x + Math.cos(g) * r; b.z = a.z + Math.sin(g) * r; b.y = y0 * (1 - k * k) + 0.02; } }); }
    },
    step(a, k, t, dt) {
      if (a.form === 'sand') {
        const d = smooth(0.14, 0.96, k), g = t / 190; if (a.skin) { a.skin.u.uFxP.value.set(Math.cos(g), 0, Math.sin(g), 0); a.skin.set(smooth(-0.1, 0.3, k), d); a.skin.bend(0, 1.2 * k * k, 0, 0.06 * k); if (d > 0.3) a.skin.shadow(false); }
        grains(a, (420 * a.P + 160) * dt * bell(k * 0.9 + 0.1), () => { const p = skinAt(a, rnd(0, a.pts.length)), x = p.x - a.x, z = p.z - a.z; return { x: a.x + x * 1.1, y: p.y, z: a.z + z * 1.1, vx: -z * 9 + x * 2, vz: x * 9 + z * 2, vy: rnd(1, 2.8), g: 3.5 }; });
        // finer than the grains: dust that goes round with it and glints in the lamp
        for (let i = per(a, 'glint', 420 * bell(k * 0.95 + 0.05), dt); i > 0; i--) { const g2 = rnd(0, TAU), y = a.H * 1.5 * Math.random(), r = 0.26 + 0.3 * y / a.H * rnd(0.7, 1.2), sp = rnd(2.6, 4.2); X.spark(a.x + Math.cos(g2) * r, y, a.z + Math.sin(g2) * r, -Math.sin(g2) * sp, rnd(0.2, 1.5), Math.cos(g2) * sp, rnd(0.16, 0.34), 0.011, pick(GRAIN), { g: 0, drag: 0.2, streak: 0.055, gain: 0.9, white: 0 }); } return;
      }
      const s = smooth(0.34, 1, k); if (a.skin) { a.skin.set(smooth(-0.06, 0.4, k), 0); a.skin.bend(0, -(0.4 * smooth(0.1, 0.5, k) + 7.5 * s * s), s); if (s > 0.25) a.skin.shadow(false); }
      if (k > 0.2 && every(a, 'wet', 120, t)) X.flash({ x: a.x, y: a.H * 0.6, z: a.z, color: '#8d78ff', power: 5 * (1 - k), rise: 60, fade: 200 });
      once(a, 'plop', 0.95, k, () => { const n = X.count(12 * a.P + 9); for (let i = 0; i < n; i++) { const g = i / n * TAU + rnd(-0.2, 0.2); X.bit('drop', { x: a.x + Math.cos(g) * 0.08, y: 0.03, z: a.z + Math.sin(g) * 0.08, vx: Math.cos(g) * rnd(0.4, 1.1), vy: rnd(1.8, 3.4), vz: Math.sin(g) * rnd(0.4, 1.1), s: rnd(0.016, 0.04), way: 'splat', color: '#0a0812', life: 1400 }); } X.trace('ring', { x: a.x, z: a.z, r: 1 + 0.3 * a.P, life: 620, grow: 560, c0: '#5a44b8', fadeIn: 30, fadeOut: 300 }); });
    },
    end(a) { hide(a); if (a.form === 'sand') { cloud(a.x, 0.0, a.z, 7, { film: 'mist', s: 0.2, s1: 0.5, r: 0.25, speed: 1.5, tint: '#d9b680', a: 0.5, life: 2000, f0: 2 }); grains(a, 70 * a.P + 30, () => { const g = rnd(0, TAU), s = rnd(0.8, 2.4); return { x: a.x + Math.cos(g) * 0.3, y: rnd(0.1, a.H), z: a.z + Math.sin(g) * 0.3, vx: Math.cos(g) * s - Math.sin(g) * s, vz: Math.sin(g) * s + Math.cos(g) * s, vy: rnd(0, 1), life: rnd(1400, 3200) }; }); } },
  };

  // Cocoa Burst: it turns into a dusted truffle whose shell cracks open in a cloud of cocoa, with chips of chocolate and leaves
  // of gold. Desert Gust (form 'sand'): a wind from the attacker's side blows it away.
  const SHELL = { light: '#6b3c20', dark: '#2c1409', rough: 0.5, rugged: 0.55 }, CHOC = ['#4a2412', '#6a3a1e', '#331708', '#7a4826'], GOLD = ['#ffcf62', '#f4b63e', '#ffe29a'];
  HITS.burst = { films: ['puff', 'mist'], cut: (a) => a.form !== 'sand',
    run(a, t) { const m = a.m, sand = a.form === 'sand'; if (every(a, 'd', 60, t)) X.play('mist', { x: m.x, y: m.y - 0.02, z: m.z, s: 0.15, s1: 0.32, life: 1000, a: sand ? 0.6 : 0.8, tint: sand ? '#dfbd86' : '#8a5a36', f0: 2, fadeOut: 0.65, pull: 0.4, vx: sand ? a.dx * 1.4 : 0, vz: sand ? a.dz * 1.4 : 0 }); },
    hit(a) {
      const c = blow(a);
      if (a.form === 'sand') {
        const inv = a.obj.matrixWorld.clone().invert(), w = V(a.dx, 0, a.dz).transformDirection(inv); a.skin = X.dress(a.obj, 'sand', ['#dcb87c', '#b98e50'], { plane: [-w.x / 0.34, 0, -w.z / 0.34, 0] }); X.flash({ x: c.x, y: a.H + 0.8, z: c.z, color: '#ffe4b0', power: 10, rise: 60, hold: 60, fade: 600 });
        const n = X.count(13 + 6 * a.P); for (let i = 0; i < n; i++) { const o2 = rnd(-0.5, 0.5), sp = rnd(2.6, 4.4); X.play('mist', { x: a.x - a.dx * 1 - a.dz * o2, y: rnd(0.02, a.H * 0.7), z: a.z - a.dz * 1 + a.dx * o2, vx: a.dx * sp, vz: a.dz * sp, vy: rnd(0.05, 0.4), drag: 0.9, up: -1, s: 0.2, s1: 0.5 + 0.1 * a.P, life: rnd(900, 1600), delay: rnd(0, a.life * 0.8), f0: rnd(1.5, 7), fps: 7, a: 0.55, tint: pick(['#e2c28c', '#cfa566', '#f0d8ac']), fadeIn: 0.2, fadeOut: 0.6, pull: 0.3 }); }
        X.trace('powder', { x: a.x + a.dx * 0.45, z: a.z + a.dz * 0.45, r: 0.95 + 0.25 * a.P, life: a.life + 4800, c0: '#dfbf88', fadeIn: a.life * 0.7, fadeOut: 1500, a: 0.85 }); return;
      }
      const q = V(c.x, c.y, c.z).applyMatrix4(a.obj.matrixWorld.clone().invert()); a.skin = X.dress(a.obj, 'stone', ['#6a3d21', '#4a2612', '#ffcf80'], { plane: [q.x, q.y, q.z, 0] }); X.play('mist', { x: c.x, y: c.y - 0.2, z: c.z, s: 0.2, s1: 0.4 + 0.1 * a.P, life: 1100, f0: 2, tint: '#7d5235', a: 0.8, fadeOut: 0.7 }); X.flash({ x: c.x, y: c.y + 0.2, z: c.z, color: '#ffd59a', power: 9 + 3 * a.P, rise: 20, hold: 30, fade: 360 }); shake(0.035 * a.P);
    },
    step(a, k, t, dt) {
      if (a.form === 'sand') {
        const d = smooth(0.1, 0.95, k); if (a.skin) { a.skin.set(smooth(-0.1, 0.2, k), d); if (d > 0.3) a.skin.shadow(false); } a.v.bow = 0;
        grains(a, (620 * a.P + 260) * dt * bell(k * 0.85 + 0.15), () => { const p = skinAt(a, rnd(0, a.pts.length)), s = rnd(1.6, 5); return { x: p.x, y: p.y, z: p.z, vx: a.dx * s + rnd(-0.4, 0.4), vz: a.dz * s + rnd(-0.4, 0.4), vy: rnd(-0.1, 1.3), g: 3, life: rnd(900, 2400) }; }); return;
      }
      const B = 0.4; if (a.skin) { a.skin.set(smooth(-0.06, B * 0.7, k), smooth(B * 0.5, B, k)); if (k > B * 0.5) a.v.tilt = 0.022 * Math.sin(t / 12); }
      once(a, 'burst', B, k, () => {
        const c = mid(a, 0.4); a.parts = X.shatter(a.key, a.obj, { mode: 'stone', k: 1, d: 1, colors: ['#6a3d21', '#4a2612', '#000000'], raw: SHELL, life: 4000, gone: 900, posts: a.posts }); hide(a);
        if (a.parts) a.parts.burst({ from: blow(a), mid: V(a.x, a.H * 0.35, a.z), dir: V(a.dx, 0, a.dz), drive: 0.6, out: 2.3, up: 2.5, spin: 15, power: 0.78 + 0.22 * a.P });
        for (const [s, d2, y] of [[1, 0, 0], [0.7, 30, a.H * 0.22]]) X.play('puff', { x: a.x, y, z: a.z, s: (0.20 + 0.13 * a.P) * s, s1: (0.34 + 0.18 * a.P) * s, delay: d2, life: 900, f0: 2, tint: '#74492f', a: 0.82, fadeOut: 0.8, pull: 0.5, er: 0.9, erFrom: 0.1 }); cloud(a.x, 0.0, a.z, 7, { film: 'mist', s: 0.18, s1: 0.42 + 0.1 * a.P, r: 0.2, speed: 2, tint: '#7d5235', a: 0.62, life: 1900, f0: 2 });
        fling('chip', 32 * a.P + 14, c.x, a.H * 0.2, c.z, { ry: a.H * 0.6, r: 0.18, up: 2.9, out: 2.1, s0: 0.014, s1: 0.05, color: CHOC, life: 3400 }); fling('foil', 30 * a.P + 14, c.x, a.H * 0.4, c.z, { ry: a.H * 0.5, r: 0.15, up: 3.4, out: 2.2, s0: 0.035, s1: 0.085, way: 'flutter', color: GOLD, life: 4200 });
        X.sparks(20 * a.P + 10, { x: c.x, y: c.y, z: c.z, speed: 3, life: 1.1, size: 0.022, colors: GOLD, streak: 0.01, twinkle: 1, gain: 2.4, g: 4, drag: 1.4 }); X.flash({ x: a.x, y: a.H * 0.8 + 0.3, z: a.z, color: '#ffdca4', power: 7 + 4 * a.P, rise: 20, hold: 40, fade: 620 }); X.trace('powder', { x: a.x, z: a.z, r: 0.85 + 0.3 * a.P, life: 5600, c0: '#6e4226', fadeIn: 400, fadeOut: 1500, a: 0.9 }); shake(0.05 * a.P);
      });
    },
    end(a) { hide(a); },
  };

  // Ruby Rose and Lotus Bloom: big petals rise round it and close like a bud, then the flower opens ring by ring and nothing
  // is inside but light.
  // rings, from the heart out: petals, how far their feet stand from the middle, how long (of the bud's height), how far they
  // lean out when it is open, and how wide for their length; a rose has green sepals round its foot
  const ROSE = { kind: 'rose', rings: [[4, 0.17, 0.96, 0.16, 1.0], [5, 0.21, 1.0, 0.50, 1.06], [6, 0.25, 0.94, 0.92, 1.1]], sepals: [5, 0.27, 0.46, 1.25, 0.9] }, LOTUS = { kind: 'lotus', rings: [[6, 0.18, 0.92, 0.22, 1.0], [8, 0.24, 1.02, 0.62, 1.0], [9, 0.30, 0.96, 1.04, 1.02]] };
  HITS.bloom = { films: [],
    run(a, t, dt) { const m = a.m, c = cols(a, ['#d2466f', '#ff8fb0', '#b0204a', '#ffd0dc']); for (let i = per(a, 'p', 26, dt); i > 0; i--) { const s = rnd(0.07, 0.11); X.bit('petal', { x: m.x + rnd(-0.25, 0.25), y: m.y + rnd(0.1, 0.8), z: m.z + rnd(-0.25, 0.25), vx: rnd(-0.4, 0.4), vy: rnd(0, 0.6), vz: rnd(-0.4, 0.4), s: [s, s * 1.3, s], way: 'flutter', color: pick(c), spin: rnd(3, 8), life: rnd(1400, 2200) }); } },
    hit(a) {
      const lotus = a.form === 'lotus', F = lotus ? LOTUS : ROSE, c = a.c = cols(a, ['#d2466f', '#ff8fb0', '#b0204a', '#ffd0dc']), h = lotus ? a.H * 1.16 + 0.1 : Math.min(a.H * 1.16 + 0.1, 1.24 + 0.12 * a.P); a.open = 0; a.shut = 0; a.leaf = []; a.lotus = lotus;
      a.skin = X.dress(a.obj, 'light', [lotus ? '#a9bcff' : '#ff9a8a', '#ffe9c0'], { plane: [0, 0, lotus ? 0 : 1, 0] }); X.flash({ x: a.x, y: a.H * 0.5 + 0.3, z: a.z, color: lotus ? '#b8c8ff' : '#ff90a8', power: 7, rise: 80, hold: 80, fade: 700 });
      const tint = lotus ? [c[2], c[1], c[0]] : [c[0], c[0], c[2] || c[0]], big = (lotus ? 0.62 : 0.56) + 0.04 * a.P;
      F.rings.concat(F.sepals ? [F.sepals] : []).forEach(([n, r, k, out, wide], j) => { const green = j > 2; for (let i = 0; i < n; i++) {
        const g = (i + (j % 2) * 0.5 + rnd(-0.05, 0.05)) / n * TAU + 0.3 + j * 0.37, hh = h * k * rnd(0.95, 1.03), b = X.bit(F.kind, { x: a.x, y: 0, z: a.z, s: [hh, hh, hh], way: 'stay', life: 99999, gone: 800, color: green ? '#3d6b2c' : tint[j], shade: rnd(0.92, 1.06) }), turn = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI / 2 - g), lean = new THREE.Quaternion(), curl = new THREE.Quaternion(), ax = V(1, 0, 0), late = j * 0.14 + rnd(0, 0.06), sway = rnd(0, TAU);
        // hinged at its foot: shut, it leans in over the piece; open, it is smaller and lies out round the square
        b.pose = (q) => {
          const late2 = green ? 0 : (2 - j) * 0.16, s = smooth(late * 0.5, 0.78 + late * 0.5, a.shut), w = smooth(late2, 0.68 + late2, a.open), len = Math.max(0.02, s) * lerp(1, big / h, w), ang = lerp(lerp(1.15, lotus ? -0.10 - 0.05 * j : green ? 0.05 : -0.04, s), out, w) + 0.018 * Math.sin(X.now / 300 + sway), rr = lerp(r * (0.45 + 0.55 * s), 0.34 + 0.05 * j, w);
          lean.setFromAxisAngle(ax, ang); q.q.copy(turn).multiply(lean); q.x = a.x + Math.cos(g) * rr; q.y = 0.012; q.z = a.z + Math.sin(g) * rr; q.s[1] = hh * len;
          if (lotus) { q.s[0] = hh * len * wide; q.s[2] = hh * len * lerp(0.8, 1.25, w); return; }
          // a rose's bud: each petal is wrapped round the heart, one edge under its neighbour, and bends in to a point; as it opens it unrolls and its lip turns back
          q.s[0] = lerp(0.7 * Math.max(0.1, s), hh * len * 1.06, w) * wide; q.s[2] = hh * len * lerp(-Math.max(0.12, (rr - (green ? -0.05 : 0.05) * hh) / (0.34 * hh)), 1.3, w); q.q.multiply(curl.setFromAxisAngle(UP, 0.5 * (1 - w) * (green ? 0 : 1))).multiply(curl.setFromAxisAngle(V(0, 0, 1), 0.16 * (1 - w) * (green ? 0 : 1)));
        }; a.leaf.push(b); } });
      if (lotus) X.trace('ring', { x: a.x, z: a.z, r: 1.3 + 0.3 * a.P, life: 900, grow: 840, c0: c[0], fadeIn: 30, fadeOut: 420, a: 0.6 });
    },
    step(a, k, t, dt) {
      a.shut = smooth(0, 0.42, k); a.open = clamp01((k - 0.54) / 0.46); if (a.skin) { a.skin.set(smooth(0.04, 0.4, k), a.lotus ? smooth(0.34, 0.54, k) : smooth(0.24, 0.5, k)); if (k > 0.3) a.skin.shadow(false); }
      const c = a.c; once(a, 'open', 0.56, k, () => { if (a.skin) hide(a); X.flash({ x: a.x, y: a.H * 0.6, z: a.z, color: a.lotus ? '#dfe6ff' : '#ffc0a8', power: 10 + 4 * a.P, rise: 140, hold: 100, fade: 900 }); X.trace('glow', { x: a.x, z: a.z, r: 0.95 + 0.25 * a.P, life: 1500, c0: a.lotus ? '#9fb4ff' : '#ff7a90', grow: 200, fadeOut: 900, a: 0.42 }); });
      if (k > 0.54) for (let i = per(a, 'dust', 110 * a.P + 60, dt); i > 0; i--) X.spark(a.x + rnd(-0.14, 0.14), rnd(0.05, 0.4), a.z + rnd(-0.14, 0.14), rnd(-0.5, 0.5), rnd(0.7, 2.1), rnd(-0.5, 0.5), rnd(0.8, 1.7), 0.024, pick(['#ffe9b0', '#fff6dc', c[3] || c[1]]), { g: -0.15, drag: 0.9, flutter: 0.16, streak: 0, twinkle: 1.2, gain: 2.4, white: 0.8 });
    },
    // the flower lies open round the winner's foot for a while, then its petals let go one by one
    end(a) { hide(a); a.open = 1; a.shut = 1; for (const b of a.leaf) { b.life = X.now - b.born + rnd(1500, 2700); b.gone = 420; const pose = b.pose; b.pose = (q, t, dt) => { pose(q, t, dt); if (!b.let && q.life - t < q.gone) { b.let = true; const g = Math.atan2(q.z - a.z, q.x - a.x); for (let i = 0; i < 2; i++) { const s = rnd(0.08, 0.12); X.bit('petal', { x: q.x + Math.cos(g) * rnd(0.05, 0.3), y: rnd(0.15, 0.45), z: q.z + Math.sin(g) * rnd(0.05, 0.3), vx: Math.cos(g) * rnd(0.3, 1), vy: rnd(0.2, 0.9), vz: Math.sin(g) * rnd(0.3, 1), s: [s, s * 1.3, s], way: 'flutter', color: q.color, spin: rnd(3, 8), life: rnd(1600, 2800) }); } } }; } },
  };

  // For a calmer player, whatever the effect: the piece goes in soft light, from the head down, while a few sparks rise
  // slowly from it. Nothing flashes, flies or shakes.
  const bright = (c) => { const q = tone(c); return 0.3 * q.r + 0.6 * q.g + 0.1 * q.b > 0.16; };
  HITS.calm = { films: [],
    hit(a) {
      const own = cols(a, []).filter(bright), c = a.c = own.length ? own : ['#ffdf9a', '#fff3cf'];
      X.flash({ x: a.x, y: a.H * 0.7 + 0.2, z: a.z, color: c[0], power: 8 + 3 * a.P, rise: 420, hold: 240, fade: 1300, reach: 1.2, walls: 0.4 });
      X.trace('glow', { x: a.x, z: a.z, r: 0.85 + 0.15 * a.P, life: 3000, c0: c[0], grow: 500, fadeIn: 420, fadeOut: 1700, a: 0.6 });
      a.skin = X.dress(a.obj, 'light', ['#ffe0c4', '#fff4e6'], { plane: [0, 0, 1, 0] });
    },
    step(a, k, t, dt) {
      const d = smooth(0.22, 1, k); if (a.skin) { a.skin.set(0.85 * smooth(0, 0.4, k), d); if (d > 0.5) a.skin.shadow(false); }
      if (d > 0 && d < 1) for (let i = per(a, 's', 42 + 30 * a.P, dt); i > 0; i--) { const p = skinAt(a, (d * 0.94 + rnd(-0.05, 0.05)) * a.pts.length); X.spark(p.x, p.y, p.z, rnd(-0.06, 0.06), rnd(0.12, 0.34), rnd(-0.06, 0.06), rnd(0.9, 1.9), 0.022, pick(a.c), { g: -0.05, drag: 0.6, flutter: 0.05, streak: 0, gain: 2, white: 0.3 }); }
    },
    end(a) { hide(a); },
  };

  // ------------------------------------------------------------------ wins
  const WINS = (typeof ChacklateWins !== 'undefined' ? ChacklateWins : require('./wins3d.js'))(X, { V, UP, pick, bell, cols, per, every, once, cloud, fling, shake, ember, burstOf, glitter, floorY: o.floorY || (() => 0), COCOA, GRAIN });
  const STORM_MS = 10000, STORMS = WINS.storms, blown = [];

  // ------------------------------------------------------------------ driving it
  // captures run the kit at twice its pace (small things move fast), wins at its own
  const acts = [], shows = [], sizes = new WeakMap(), BRISK = 2;
  const wants = (kind, form) => { const H = HITS[kind]; if (!H) return { films: [], cut: false }; return { films: H.films, cut: typeof H.cut === 'function' ? H.cut({ form }) : !!H.cut }; };
  // how tall the piece stands, from its own shape (once for each)
  function heightOf(obj) { let g = null; obj.traverse((m) => { if (!g && m.isMesh) g = m.geometry; }); if (!g) return 1; if (!sizes.has(g)) { obj.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(obj); sizes.set(g, (b.max.y - b.min.y) / (obj.scale.y || 1)); } return sizes.get(g); }
  // A capture by this family. q: { obj, key (what to cut, and where it is kept), m (the attacker: x, y, z), x, z, dx, dz, P, L,
  // colors, form, el (the room's element), life (ms from the blow until the piece is gone), posts }. The scene calls
  // run(left) on the attacker's way (left: ms to the blow), hit(), step(k), walk(x, z) as the attacker steps on, and end().
  // pose: what the effect does to the piece, for the scene to place it.
  // ------------------------------------------------------------------ the rehearsal
  // Plays the capture and the win once ahead of time, unseen and with next to nothing in them, so that everything
  // they draw with exists and its shaders can be compiled before the first piece is taken. A generator: it gives way
  // every few steps. The real thing starting meanwhile ends it (`halt`).
  // q: { strike, form, storm, stormForm, trail (the trail's data), cheer (the kind of small cheer), obj (any piece), el }
  let stage = null;
  function halt() { if (!stage) return; stage = null; for (const e of shows) if (e.S.end) e.S.end(e); shows.length = acts.length = blown.length = 0; shakeNow = 0; TRAILS.clear(); X.practice.off(); }
  function* rehearse(q) {
    if (acts.length || shows.length || TRAILS.active() || X.active()) return false;
    const me = stage = {}, home = new THREE.Group(); let n = 0; X.practice.on();
    const copy = () => { const c = q.obj.clone(); c.position.set(0, 0, 0); c.visible = true; home.add(c); return c; };
    function* run(ms, step, each) { for (let t = 0; t <= ms; t += step) { if (each) each(t / ms); X.practice.tick(step / 1000); if (++n % 5 === 0) { yield; if (stage !== me) return false; } } return true; }
    if (q.strike && HITS[q.strike]) {
      const t = act(q.strike, { obj: copy(), key: null, m: { x: 1, y: 0, z: 0 }, x: 0, z: 0, dx: -1, dz: 0, P: 1.5, L: 1, life: 1300, el: q.el, form: q.form, posts: [] });
      t.run(400); if (!(yield* run(450, 45))) return false;
      t.hit(); if (!(yield* run(1300, 45, (k) => t.step(k)))) return false;
      t.end(); t.arrive(0.5); if (!(yield* run(300, 60))) return false; t.arrive(1); t.drop(); X.clear();
    }
    if (q.storm && STORMS[q.storm]) {
      const d = q.storm !== 'calm' && WINS.smite(q.storm, { obj: copy(), x: 1, z: -2, H: 1.5, form: q.stormForm, el: q.el }); if (d && d.skin) { d.skin.set(0.5, 0); d.skin.off(); }
      show(q.storm, 0, 0, { form: q.stormForm, el: q.el, men: [{ x: 1, z: 1, h: 0.8, own: true }, { x: -1, z: 1, h: 1, own: false }] });
      if (!(yield* run(STORM_MS - 200, 90))) return false;
    }
    if (q.trail) {
      const t = TRAILS.follow(q.trail.style, q.trail.colors, 1); if (!(yield* run(300, 20, (k) => t.at(4 * k - 2, 0, k)))) return false;
      t.land(); if (!(yield* run(900, 90))) return false;
    }
    WINS.cheer(0, 1, 0, { kind: q.cheer }); if (!(yield* run(600, 60))) return false;
    if (stage === me) halt();
    return true;
  }

  function act(kind, q) {
    const H = HITS[kind]; if (!H || !q.obj) return null; const w = wants(kind, q.form);
    const a = Object.assign({ kind, acc: {}, fired: new Set(), t: 0, k: 0, P: 1, L: 2, life: 700, left: 1e4, dx: 0, dz: 1, el: {}, state: 0, v: { y: 0, yaw: 0, tilt: 0, bow: 0, squash: 0 }, m: { x: q.x, y: 0, z: q.z }, eye: V(0, 0, 1) }, q);
    a.H = heightOf(q.obj); a.pts = X.pointsOn(q.obj, 320); for (const f of w.films) X.film(f).want(); if (w.cut && a.key) X.prepare(a.key, q.obj);
    acts.push(a); X.pace = BRISK; o.wake();
    return {
      pose: a.v, get gone() { return !!a.gone; },
      run(left) { a.left = left; },
      hit() { if (a.state) return; a.state = 1; a.t = 0; a.eye.set(camera.position.x - a.x, 0, camera.position.z - a.z).normalize(); H.hit(a); o.wake(); },
      step(k) { a.k = k; },
      walk(x, z, r) { if (a.parts) a.parts.walker = { x, z, r: r || 0.3 }; },
      end() { const i = acts.indexOf(a); if (i >= 0) acts.splice(i, 1); if (a.state === 1) { a.state = 2; H.end(a); } if (a.skin) hide(a); },
      // and it stands whole again, in its tray: put together out of light, from the foot up
      arrive(k) { if (k < 1 && !a.back) { a.back = X.dress(a.obj, 'light', ['#ffdf9a', '#fff3cf']); } if (!a.back) return; if (k >= 1) { a.back.off(); a.back = null; return; } a.back.set((1 - k) * 0.8, 1 - k); },
      drop() { const i = acts.indexOf(a); if (i >= 0) acts.splice(i, 1); if (a.skin) { a.skin.off(); a.skin = null; } if (a.cap && a.cap.parent) { a.hat.off(); a.cap.parent.remove(a.cap); } a.cap = null; if (a.back) { a.back.off(); a.back = null; } for (const b of a.leaf || []) b.life = Math.min(b.life, X.now - b.born + 300); },
    };
  }
  const TRAILS = (typeof ChacklateTrails !== 'undefined' ? ChacklateTrails : require('./trails3d.js'))(THREE, X, o);
  X.onTick = (dt) => {
    X.winds.length = 0; shakeNow *= Math.exp(-dt * 9);
    for (const a of acts) { const H = HITS[a.kind]; a.t += dt * 1000; if (!a.state) H.run && H.run(a, a.t, dt); else if (a.state === 1) H.step(a, a.k, a.t, dt); if (a.wind) X.winds.push(a.wind); }
    for (const a of blown) X.winds.push(a);
    TRAILS.step(dt);
    for (let i = shows.length - 1; i >= 0; i--) {
      const e = shows[i]; e.t += dt * 1000; if (e.t >= STORM_MS || e.calm !== undefined) { shows.splice(i, 1); if (e.S.end) e.S.end(e); continue; }
      e.S.run(e, e.t, dt); if (e.wind) X.winds.push(e.wind);
    }
  };
  function show(kind, x, z, opt) {
    for (const e of shows) e.calm = 1; const S = STORMS[kind]; if (!S) return null;
    const e = Object.assign({ kind, S, x: x || 0, z: z || 0, kx: -(x || 0), kz: -(z || 0), top: 1.7, men: [], t: 0, lastLit: -1e9, back: Math.atan2(-camera.position.x, -camera.position.z), acc: {}, fired: new Set(), el: {} }, opt || {}); for (const f of S.films || []) X.film(f).want(); shows.push(e); X.pace = 1; if (S.start) S.start(e); o.wake();
    return e;
  }
  const shakeV = { x: 0, y: 0, z: 0 };
  return {
    kit: X, wants, height: heightOf,
    // a capture about to happen: q { obj, key, m (the attacker), x, z, dx, dz, P, L, life, el, form, colors, posts }
    take(kind, q) { halt(); return act(kind, q); },
    // a win: the storm of the family, centred on the winner's king (x, z); colors, form as for a capture
    storm(kind, x, z, opt) { halt(); return show(kind, x, z, opt); },
    // A piece sets off with a trail: trail(style, colours, P) gives { at(x, y, z), land() } (trails3d.js). P: 1 for a king or a
    // queen, less for the others.
    trail(style, colors, P) { halt(); const t = TRAILS.follow(style, colors, P); return { at(x, y, z) { if (!acts.length && !shows.length) X.pace = 1; t.at(x, y, z); }, land: t.land }; },
    // A small cheer at (x, y, z), for a puzzle solved or a new queen: q { k (how big), kind, colors }.
    cheer(x, y, z, q) { halt(); if (!acts.length && !shows.length) X.pace = 1; WINS.cheer(x, y, z, Object.assign({ quiet: !!(o.calm && o.calm()) }, q)); o.wake(); },
    // The blow that fells the beaten king: q { obj, x, z, H, dx, dz, colors, form, el }.
    smite(kind, q) { halt(); return WINS.smite(kind, q); },
    // ahead of time: the films a capture, a win and a trail play, and the rehearsal
    films: (strike, form, storm, trail) => [...new Set(wants(strike, form).films.concat((STORMS[storm] && STORMS[storm].films) || [], storm ? ['mist', 'wisp'] : [], trail ? TRAILS.films(trail) : []))], rehearse, halt,
    // Calms a storm early (a tap on the table): nothing new is made and what is there fades within half a second.
    calm() { if (stage || !shows.length) return false; for (const e of shows) e.calm = 1; X.calm(500); return true; },
    // Everything gone at once (a new game, the home screen).
    clear() { halt(); for (const e of shows) if (e.S.end) e.S.end(e); shows.length = 0; acts.length = 0; blown.length = 0; shakeNow = 0; TRAILS.clear(); X.clear(); },
    storming: () => !stage && shows.some((e) => e.calm === undefined),
    active: () => !stage && (acts.length > 0 || shows.length > 0 || TRAILS.active() || X.active()),
    step: (now) => { X.work(5); X.step(now); return acts.length > 0 || shows.length > 0 || TRAILS.active() || X.active(); },
    light: X.light, slow: X.slow, get moved() { return X.moved; },
    shake() { const s = shakeNow < 0.002 ? 0 : shakeNow; shakeV.x = (Math.random() - 0.5) * 2 * s; shakeV.y = (Math.random() - 0.5) * s; shakeV.z = (Math.random() - 0.5) * 2 * s; return shakeV; },
  };
}
// Each room's element: the capture strike, the win storm and their colours.
ChacklateElements.ROOMS = {
  salon: { strike: 'fire', storm: 'petals', petals: ['#d2466f', '#ff8fb0', '#ffd9e4', '#f4c08a'] },
  library: { strike: 'lightning', storm: 'lightning' },
  marble: { strike: 'stone', storm: 'petals', petals: ['#ffffff', '#ffe8ee', '#f8d0dc', '#e8c06a'], dust: '#d8d2c8', stone: '#e4e0d8' },
  harvest: { strike: 'fire', storm: 'fire' },
  nile: { strike: 'stone', storm: 'fire', dust: '#d8b880', stone: '#d0b080' },
  athens: { strike: 'lightning', storm: 'lightning' },
  roma: { strike: 'fire', storm: 'fire' },
  mughal: { strike: 'stone', storm: 'petals', petals: ['#c8203a', '#e8506a', '#ff9aa8', '#ffd0d8'], dust: '#e8dcd0', stone: '#f0ece4' },
  ming: { strike: 'fire', storm: 'petals', petals: ['#ffb7c8', '#ffd4de', '#fff0f4', '#f290aa'] },
  venice: { strike: 'fire', storm: 'petals', petals: ['#f4d27a', '#ffe8b0', '#e89a6a', '#fff4dc'] },
  winter: { strike: 'lightning', storm: 'lightning' },
  deco: { strike: 'lightning', storm: 'fire' },
  paris: { strike: 'stone', storm: 'petals', petals: ['#c8a0e0', '#e8c8f4', '#ffd4e4', '#f4e8ff'], dust: '#d8ccb8', stone: '#ddd2c0' },
  tokyo: { strike: 'lightning', storm: 'petals', petals: ['#ffc4d4', '#ffdbe4', '#fff0f4', '#f4a0b8'] },
  brussels: { strike: 'fire', storm: 'petals', petals: ['#f4d27a', '#e8b860', '#6a3a1e', '#fff0d0'] },
  reef: { strike: 'stone', storm: 'petals', petals: ['#ffffff', '#f4e8f0', '#ff9a8a', '#8ae0e8'], dust: '#d8e8f0', stone: '#f0d8d0' },
  amber: { strike: 'fire', storm: 'petals', petals: ['#ff9a20', '#ffc840', '#e84a2a', '#ffe08a'] },
  mysore: { strike: 'fire', storm: 'petals', petals: ['#ff9a20', '#ffc840', '#e8502a', '#fff0b0'] },
  greatwall: { strike: 'stone', storm: 'lightning', dust: '#b8aa90', stone: '#a89a84' },
  swiss: { strike: 'stone', storm: 'petals', petals: ['#ffffff', '#f4f8ff', '#e8eef8', '#dce6f4'], dust: '#eef2f8', stone: '#e8e4dc' },
  dubai: { strike: 'stone', storm: 'fire', dust: '#e8c890', stone: '#e0c088' },
  crystal: { strike: 'lightning', storm: 'petals', petals: ['#ffffff', '#d8f0ff', '#f0e0ff', '#fff8d8'] },
  aurora: { strike: 'lightning', storm: 'lightning' },
  castle: { strike: 'lightning', storm: 'petals', petals: ['#e8506a', '#ff9ab0', '#ffffff', '#f4c860'] },
  stonehenge: { strike: 'stone', storm: 'lightning', dust: '#a8a490', stone: '#9a968a' },
  indus: { strike: 'stone', storm: 'fire', dust: '#c89a6a', stone: '#b8784a' },
  inca: { strike: 'stone', storm: 'lightning', dust: '#b8b4a8', stone: '#8a867e' },
  norse: { strike: 'fire', storm: 'fire' },
  sounion: { strike: 'lightning', storm: 'lightning' },
  saturn: { strike: 'lightning', storm: 'petals', petals: ['#ffffff', '#d8ecff', '#f4e0b0', '#a8c8ff'] },
  burj: { strike: 'fire', storm: 'petals', petals: ['#f4d27a', '#ffe8b0', '#ffffff', '#e8c06a'] },
  observatory: { strike: 'lightning', storm: 'petals', petals: ['#ffffff', '#c8d0ff', '#ffe8a0', '#b8a0ff'] },
  rift: { strike: 'fire', storm: 'lightning' },
  clocktower: { strike: 'stone', storm: 'fire', dust: '#c8a070', stone: '#b88a4a' },
  neonroof: { strike: 'lightning', storm: 'petals', petals: ['#ff3ab8', '#3ae0ff', '#b85aff', '#ffd040'] },
  citadel: { strike: 'lightning', storm: 'petals', petals: ['#ffffff', '#fff0c0', '#c8a0ff', '#7a3aff'] },
  twinrealms: { strike: 'lightning', storm: 'fire' },
  skyisles: { strike: 'petals', storm: 'petals', petals: ['#ffd84a', '#ffffff', '#8ab0ff', '#c890ff'] },
  starbridge: { strike: 'lightning', storm: 'lightning' },
  dinoval: { strike: 'stone', storm: 'fire', dust: '#a89070', stone: '#6a5a48' },
  forest: { strike: 'lightning', storm: 'petals', petals: ['#8af0ff', '#ff9ae8', '#e8ff8a', '#ffffff'] },
  fjord: { strike: 'stone', storm: 'petals', petals: ['#ffffff', '#f4f8ff', '#e8eef8', '#dce6f4'], dust: '#e8eef4', stone: '#7a8490' },
  longhouse: { strike: 'fire', storm: 'lightning' },
  studio: { strike: 'stone', storm: 'petals', petals: ['#ffffff', '#f2eee6', '#e8c06a', '#d8d4cc'], dust: '#f0ece4', stone: '#e8e4dc' },
  keep: { strike: 'lightning', storm: 'petals', petals: ['#3a5ad8', '#8aa8ff', '#ffffff', '#e8c46a'] },
  admiral: { strike: 'fire', storm: 'lightning' },
  emeraldhall: { strike: 'lightning', storm: 'petals', petals: ['#18a066', '#7cc4a0', '#ffe8a0', '#ffffff'] },
  pavilion: { strike: 'fire', storm: 'petals', petals: ['#f4b8c8', '#ffd8e0', '#ffffff', '#e86a8a'] },
};
// every family has a capture strike and a win storm
ChacklateElements.FAMILIES = ['fire', 'lightning', 'petals', 'stone', 'melt', 'freeze', 'fireworks', 'weld', 'vortex', 'burst', 'bloom'];
ChacklateElements.STRIKE_MS = 3000;
ChacklateElements.STORM_MS = 10000;
if (typeof module !== 'undefined') module.exports = ChacklateElements;
