'use strict';
// People, horses and gear drawn from the side, for vases, wall paintings and mosaics.
//   const F = figures(P);   P: pen.js' helpers.   F.person(c, x, y, s, pose, look): x, y the ground, s a head's height
// A figure looks to the right; a negative s turns it round. Angles are degrees from straight down, forward positive.
//   pose { lean, neck, head, legs: [near, far] of [thigh, knee, foot], arms: [near, far] of [arm, elbow, 'fist'|'open'|'point'], sit, lift }
//   look { skin, ink, w (width of the drawn lines, in dots), hair, beard, band, tunic|gown|mantle|cape|armour: colour, trim, helmet, crest,
//          shield: { arm, r, col, rim, draw(c, r) }, hold: [near, far] of { spear|staff|draw }, shade }
function figures(P) {
  const { TAU, shape, line, disc } = P, RAD = Math.PI / 180, dir = (a) => [Math.sin(a * RAD), Math.cos(a * RAD)], add = (a, b, k) => [a[0] + b[0] * (k === undefined ? 1 : k), a[1] + b[1] * (k === undefined ? 1 : k)], mix = (a, b, t) => a + (b - a) * t, mid = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
  const tab = (T, t, k) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < t) i++; const a = T[i], b = T[i + 1], u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), s = u * u * (3 - 2 * u); return mix(a[k], b[k], s); };
  // a bent rod: joints J, widths W: [t along it, toward the front, toward the back]
  // pre: how much of its beginning lies inside the body it grows from; the widths count from there
  function rod(J, W, n, pre) {
    const pts = [], seg = []; pre = pre || 0;
    for (let i = 0; i < J.length - 1; i++) seg.push(Math.hypot(J[i + 1][0] - J[i][0], J[i + 1][1] - J[i][1]));
    const all = seg.reduce((a, b) => a + b, 0), at = (d) => { let i = 0; while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; } return mid(J[i], J[i + 1], d / seg[i]); }, soft = 0.09 * all;
    for (let i = 0; i <= n; i++) { const d = all * i / n, a = at(Math.max(0, d - soft)), b = at(d), e = at(Math.min(all, d + soft)); pts.push([(a[0] + 2 * b[0] + e[0]) / 4, (a[1] + 2 * b[1] + e[1]) / 4]); }
    pts[0] = J[0]; pts[n] = J[J.length - 1];
    const nor = pts.map((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
    const T = (i) => (all * i / n - pre) / (all - pre), wide = (i, k) => { const t = T(i); return tab(W, Math.max(0, t), k) * (t < 0 ? 0.55 + 0.45 * i / n * all / pre : 1); }, side = (k) => pts.map((q, i) => add(q, nor[i], (k === 1 ? 1 : -1) * wide(i, k))), from = Math.ceil(pre / all * n);
    return { pts, from, front: side(1), back: side(2), at: (t, k) => { const i = Math.min(n, Math.round((t * (all - pre) + pre) / all * n)); return add(pts[i], nor[i], k > 0 ? k * tab(W, t, 1) : k * tab(W, t, 2)); } };
  }
  const LEG = [[0, 0.30, 0.42], [0.10, 0.40, 0.45], [0.28, 0.36, 0.31], [0.44, 0.23, 0.21], [0.51, 0.235, 0.17], [0.58, 0.18, 0.20], [0.70, 0.155, 0.305], [0.86, 0.115, 0.16], [0.95, 0.10, 0.115], [1, 0.12, 0.13]];
  const ARM = [[0, 0.19, 0.20], [0.12, 0.225, 0.23], [0.34, 0.185, 0.165], [0.52, 0.125, 0.15], [0.64, 0.165, 0.135], [0.86, 0.095, 0.09], [1, 0.085, 0.08]];
  const BODY = [[-0.10, 0.33, 0.44], [0.04, 0.37, 0.50], [0.20, 0.35, 0.42], [0.38, 0.33, 0.31], [0.58, 0.44, 0.38], [0.76, 0.52, 0.47], [0.90, 0.46, 0.47], [1, 0.24, 0.30]];
  const FOOT = [[-0.13, -0.10], [-0.17, 0.08], [-0.22, 0.20], [-0.13, 0.275], [0.12, 0.262], [0.32, 0.245], [0.56, 0.275], [0.80, 0.275], [0.88, 0.215], [0.80, 0.145], [0.52, 0.075], [0.26, -0.03], [0.13, -0.12]];
  const FACE = [[0.12, 0.52], [0.18, 0.455], [0.30, 0.455], [0.345, 0.40], [0.325, 0.318], [0.352, 0.272], [0.335, 0.235], [0.365, 0.19], [0.348, 0.135], [0.435, 0.105], [0.452, 0.066], [0.405, -0.07], [0.362, -0.20], [0.330, -0.34], [0.20, -0.46], [0, -0.505], [-0.24, -0.45], [-0.40, -0.26], [-0.42, 0.0], [-0.34, 0.20], [-0.25, 0.32], [-0.23, 0.52]];
  const rot = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; }, put = (pts, o, a, k) => pts.map((p) => { const q = rot([p[0] * (k || 1), p[1] * (k || 1), p[2]], a || 0); return [q[0] + o[0], q[1] + o[1], q[2]]; });

  function draw(c, s, k) {      // the pen for one figure: widths in dots whatever its size
    const w = (k.w || 2) / Math.abs(s), ink = k.ink || 'k';
    const fill = (pts, col, o) => {
      o = o || {}; const bare = o.bare || o.open, p = shape(c, pts, col, Object.assign({ line: bare ? 0 : w, edge: o.edge || ink }, k.how, o));
      if (k.shade && o.open) { const g = c.g, d = o.deep || 0.16; g.save(); g.clip(p); g.filter = `blur(${Math.max(1, d * 0.42 * Math.abs(s))}px)`; g.lineCap = 'butt'; for (const [i, col, m] of [[1, `rgba(48,16,6,${k.shade * 1.1})`, 1.5], [0, `rgba(255,240,210,${k.shade * 0.55})`, 0.9]]) { g.strokeStyle = col; g.lineWidth = d * m; g.stroke(P.asPath(o.open[i], true)); } g.restore(); }
      else if (k.shade && !o.plain) { const g = c.g, d = (o.deep || 0.16); g.save(); g.clip(p); g.filter = `blur(${Math.max(1, d * 0.45 * Math.abs(s))}px)`; g.lineWidth = d * 1.7; g.save(); g.translate(d * 0.55 * Math.sign(s || 1) * (k.sun || 1), -d * 0.55); g.strokeStyle = `rgba(48,16,6,${k.shade})`; g.stroke(p); g.restore(); g.translate(-d * 0.6 * Math.sign(s || 1) * (k.sun || 1), d * 0.5); g.strokeStyle = `rgba(255,240,210,${k.shade * 0.62})`; g.lineWidth = d; g.stroke(p); g.restore(); g.lineWidth = w; if (!bare) { g.strokeStyle = P.C[o.edge || ink] || o.edge || ink; g.stroke(p); } }
      if (o.open) for (const q of o.open) line(c, q, o.edge || ink, w, { flush: k.flush !== false });
      return p;
    };
    return { w, ink, fill, ln: (pts, m, col, o) => line(c, pts, col || ink, w * (m || 0.7), o || { flush: k.flush !== false }) };
  }

  function person(c, x, y, s, pose, look) {
    const p = Object.assign({ lean: 0, neck: 0, head: 0, legs: [[6, 4, 0], [-12, 6, 0]], arms: [[12, 24, 'fist'], [-14, 20, 'fist']], turn: 0.3 }, pose), k = Object.assign({ skin: 'c', hair: 'k' }, look), { w, fill, ln } = draw(c, s, k);
    const LT = 1.95, LS = 1.88, AU = 1.42, AF = 1.18;
    const legs = p.legs.map(([a, b, f], i) => { const h = [i ? 0.05 : -0.05, 0], kn = add(h, dir(a), LT), an = add(kn, dir(a - b), LS); return { h, kn, an, f: -(f || 0) * RAD, shin: a - b, rod: rod([add(h, [Math.sin(p.lean * RAD) * 0.5, -0.5]), h, kn, an], LEG, 34, 0.5) }; });
    const low = p.sit ? null : Math.max(...legs.map((l) => Math.max(...put(FOOT, l.an, l.f).map((q) => q[1])))), up = p.sit ? -p.sit : -low - (p.lift || 0);
    const spine = (t) => { const a = p.lean * RAD, b = (p.bow || 0) * RAD * t; return [Math.sin(a + b * 0.5) * 2.42 * t, -Math.cos(a + b * 0.5) * 2.42 * t]; };
    const across = (t, o) => { const a = p.lean * RAD + (p.bow || 0) * RAD * t, q = spine(t); return [q[0] + Math.cos(a) * o, q[1] + Math.sin(a) * o]; };
    const wide = p.front ? 1.34 : 1, trunk = (g) => { const f = [], b = []; for (let i = 0; i <= 14; i++) { const t = -0.10 + 1.10 * i / 14, m = 1 + (wide - 1) * Math.max(0, Math.min(1, (t - 0.35) * 2.2)); f.push(across(t, tab(BODY, t, 1) * m + (g || 0))); b.unshift(across(t, -tab(BODY, t, 2) * m - (g || 0))); } return f.concat(b); };
    const sh = [across(0.90, p.front ? -0.62 : -0.20 + p.turn * 0.2), across(0.90, p.front ? 0.60 : p.turn)], arms = p.arms.map(([a, b, h, m], i) => { const e = add(sh[i], dir(a), AU), q = add(e, dir(a + b), AF); return { sh: sh[i], e, q, a: a + b, h: h || 'fist', m, rod: rod([sh[i], e, q], ARM, 26) }; });
    const nk = across(1.0, 0.02), ha = p.neck + p.lean * 0.5 + (p.bow || 0) * 0.6, hc = add(nk, [Math.sin(ha * RAD), -Math.cos(ha * RAD)], 0.70), hr = (p.head || 0) * RAD, HD = (pts, g) => put(pts, hc, hr, g || 1);
    const box0 = { hc, hr, sh, arms, legs, spine, across };
    c.save(); c.at(x, y, s, Math.abs(s)); for (const g of [c.g, c.m]) g.translate(0, up);

    const foot = (l, col) => { fill(put(FOOT, l.an, l.f), col, { deep: 0.08 }); if (k.boots) { const b = put(FOOT, l.an, l.f, 1.06); fill(b, k.boots, { deep: 0.08 }); } else if (k.sandals) for (const q of [[[0.42, 0.06], [0.30, 0.25]], [[0.62, 0.11], [0.52, 0.26]], [[-0.18, 0.05], [0.14, -0.06]]]) ln(put(q, l.an, l.f), 1.6, k.sandals); else ln(put([[0.66, 0.19], [0.80, 0.235], [0.86, 0.235]], l.an, l.f), 0.6); };
    const leg = (l, far) => {
      const r = l.rod, col = far && k.skin2 ? k.skin2 : k.skin; fill(r.front.concat(r.back.slice().reverse()), col, { deep: 0.17, open: [r.front.slice(r.from + 2), r.back.slice(r.from - 1)] }); foot(l, col);
      if (!k.greaves) { ln([r.at(0.60, -0.15), r.at(0.72, -0.30), r.at(0.86, 0.05)], 0.65); ln([r.at(0.60, 0.45), r.at(0.75, 0.28), r.at(0.90, 0.2)], 0.55); }
      ln([r.at(0.47, 0.35), r.at(0.50, -0.05), r.at(0.545, 0.35)], 0.7); ln([r.at(0.16, 0.10), r.at(0.30, 0.42), r.at(0.43, 0.55)], 0.6);
      if (k.greaves) { const f = [], b = []; for (let i = 0; i <= 12; i++) { const t = mix(0.485, 0.955, i / 12); f.push(r.at(t, 1.12)); b.unshift(r.at(t, -1.10)); } fill(f.concat(b), k.greaves, { deep: 0.11 }); ln([r.at(0.56, 0.5), r.at(0.70, 0.62), r.at(0.90, 0.3)], 0.7); ln([r.at(0.56, -0.25), r.at(0.70, -0.55), r.at(0.85, -0.2)], 0.7); }
    };
    const hand = (a, far) => {
      const o = a.q, r = -a.a * RAD, col = far && k.skin2 ? k.skin2 : k.skin, G = (pts, e) => put(pts.map(([u, v, q]) => [a.m ? -u : u, v, q]), o, r, e || 0.92);
      if (a.h === 'open') { fill(G([[-0.09, -0.04], [-0.12, 0.18], [-0.10, 0.38], [-0.07, 0.66], [-0.01, 0.72], [0.05, 0.68], [0.11, 0.62], [0.13, 0.34], [0.20, 0.42], [0.27, 0.38], [0.20, 0.18], [0.10, 0.02]]), col, { deep: 0.06 }); for (const u of [-0.05, 0.03]) ln(G([[u, 0.64], [u + 0.01, 0.36]]), 0.5); }
      else if (a.h === 'point') { fill(G([[-0.09, -0.04], [-0.13, 0.18], [-0.09, 0.32], [-0.10, 0.66], [-0.03, 0.70], [0.01, 0.34], [0.14, 0.36], [0.17, 0.20], [0.10, 0.02]]), col, { deep: 0.06 }); ln(G([[0.02, 0.33], [0.05, 0.22], [0.13, 0.22]]), 0.5); }
      else { fill(G([[-0.09, -0.04], [-0.17, 0.12], [-0.17, 0.30], [-0.07, 0.38], [0.10, 0.36], [0.17, 0.24], [0.15, 0.10], [0.09, -0.02]]), col, { deep: 0.06 }); for (const v of [0.16, 0.24, 0.31]) ln(G([[-0.16, v], [-0.02, v + 0.01]]), 0.5); }
    };
    const add0 = (r) => [add(r.pts[0], r.pts[1], 0) && r.at(0, -0.9), add(r.pts[0], [r.pts[0][0] - r.pts[1][0], r.pts[0][1] - r.pts[1][1]], 1.2), r.at(0, 0.9)];      // the round of the shoulder
    const held = (i) => { const h = k.hold && k.hold[i]; if (!h) return; const a = arms[i], o = add(a.q, dir(a.a), 0.20); if (h.spear !== undefined) { const L = h.len || 9, b = h.at === undefined ? 0.45 : h.at, d = dir(h.spear), A = add(o, d, -L * b), B = add(o, d, L * (1 - b)), n = [d[1], -d[0]]; ln([A, B], 2.6, h.col || k.wood || 'd'); if (h.tip !== 0) fill([[...add(B, d, 0.62), 1], add(add(B, d, 0.18), n, 0.10), [...add(B, n, 0.035), 1], [...add(B, n, -0.035), 1], add(add(B, d, 0.18), n, -0.10)], h.metal || k.metal || 'y', { deep: 0.04 }); } if (h.draw) { c.save(); for (const g of [c.g, c.m]) { g.translate(...o); } h.draw(c, a, { fill, ln, w }); c.restore(); } };
    const arm = (i) => { const a = arms[i], r = a.rod, col = i && k.skin2 ? k.skin2 : k.skin; if (k.behind !== i) held(i); fill(add0(r, a).concat(r.front.slice(1), r.back.slice(1).reverse()), col, { deep: 0.13, open: [r.front.slice(2), r.back.slice(1)] }); hand(a, i); ln([r.at(0.10, -0.2), r.at(0.22, 0.25), r.at(0.32, -0.25)], 0.55); ln([r.at(0.60, 0.2), r.at(0.78, 0.35)], 0.55); if (k.sleeve) { const f = [], b = []; for (let j = 0; j <= 8; j++) { const t = mix(-0.02, k.sleeve[1], j / 8); f.push(r.at(Math.max(0, t), 1.18 + j * 0.03)); b.unshift(r.at(Math.max(0, t), -1.18 - j * 0.03)); } fill(f.concat(b), k.sleeve[0], { deep: 0.10 }); } if (k.cuffs) for (const t of [0.92, 0.965]) ln([r.at(t, 1.05), r.at(t, -1.05)], 1.6, k.cuffs); };
    const shield = () => {
      const S = k.shield, a = arms[S.arm || 0], o = S.at ? S.at : mid(a.e, a.q, 0.42), R = S.r || 1.75, q = S.turn === undefined ? 1 : S.turn; c.save(); for (const g of [c.g, c.m]) { g.translate(o[0], o[1]); g.scale(q, 1); }
      fill(disc(0, 0, R), S.rim || 'y', { deep: 0.2 }); fill(disc(0, 0, R * 0.86), S.col || 'k', { deep: 0.3 }); if (S.dots !== 0) for (let i = 0; i < 28; i++) shape(c, disc(Math.cos(i / 28 * TAU) * R * 0.93, Math.sin(i / 28 * TAU) * R * 0.93, R * 0.022), S.ink || k.ink || 'k'); if (S.draw) { c.save(); if (s < 0) for (const g of [c.g, c.m]) g.scale(-1, 1); S.draw(c, R * 0.80); c.restore(); } c.restore();
    };
    // ---- clothes --------------------------------------------------------------------------------------------
    const skirt = (len, col, o) => {      // from the belt to `len` down the legs: over the legs it follows, with folds
      o = o || {}; const lead = legs.slice().sort((a, b) => (add(b.h, dir(p.legs[legs.indexOf(b)][0]), 1)[0]) - (add(a.h, dir(p.legs[legs.indexOf(a)][0]), 1)[0])), F = lead[0], B = lead[1], g = o.flare === undefined ? 0.16 : o.flare, wT = o.from === undefined ? 0.34 : o.from;
      const f = [], b = []; for (let i = 0; i <= 5; i++) { const t = mix(wT, 0.02, i / 5), m = o.loose || 0.05; f.push(across(t, tab(BODY, t, 1) + m)); b.push(across(t, -tab(BODY, t, 2) - m)); }
      for (let i = 1; i <= 8; i++) { const t = len * i / 8, fl = 1 + g * 3.2 * t / Math.max(0.3, len) * 0.5; f.push(add(F.rod.at(t, fl), [g * t * 1.5, 0])); b.push(add(B.rod.at(t, -fl), [-g * t * 1.5 + (o.fly || 0) * -t * t * 2.4, 0])); }
      const e0 = f[f.length - 1], e1 = b[b.length - 1], hem = [], n = o.n || 9; for (let i = 0; i <= n * 2; i++) { const t = i / (n * 2), q = mid(e0, e1, t); hem.push([q[0], q[1] + (i % 2 ? 0.10 : -0.02) * (o.zig === undefined ? 1 : o.zig) + Math.sin(t * Math.PI) * (o.sag || 0.05), 1]); }
      fill([[...f[0], 1], ...f.slice(1), ...hem, ...b.slice(1).reverse(), [...b[0], 1]], col, { deep: 0.2 }); const top = [f[0], b[0]];
      for (let i = 1; i < n; i++) { const t = i / n, a = mid(top[0], top[1], t), h = hem[i * 2], q = mid(a, h, 0.55), bowed = (t - 0.5) * 0.25; ln([a, [q[0] + bowed, q[1]], [h[0], h[1] - 0.03]], 0.62, o.fold); }
      if (o.trim) { ln(hem.map((q) => [q[0], q[1] - 0.10]), 2.6, o.trim); }
      return { f, b, hem };
    };
    const bodice = (col, g) => { fill(trunk(g || 0.045), col, { deep: 0.2 }); for (const u of [-0.55, -0.2, 0.15, 0.5]) ln([across(0.92, u * 0.55), across(0.62, u * 0.62 + 0.05), across(0.36, u * 0.5)], 0.6); };
    const belt = (t, col) => { const m = 0.07; ln([across(t, tab(BODY, t, 1) + m), across(t, -tab(BODY, t, 2) - m)], 3.2, col); };

    if (k.cape) { const f = k.capeFly || 0, a = across(0.95, 0.1), b = across(0.95, -0.42), L = k.capeLen || 2.9, e = [b[0] - 0.55 - f * 2.0, b[1] + L * (1 - f * 0.62)], g = [b[0] + 0.35 - f * 1.0, b[1] + L * (1 - f * 0.25) + 0.2], z = []; for (let i = 0; i <= 8; i++) { const t = i / 8, q = mid(e, g, t); z.push([q[0], q[1] + (i % 2 ? 0.14 : -0.04), 1]); } fill([[...a, 1], b, [mix(b[0], e[0], 0.55), mix(b[1], e[1], 0.42) - f * 0.3], ...z, [mix(a[0], g[0], 0.4), mix(a[1], g[1], 0.6)]], k.cape, { deep: 0.24 }); for (let i = 1; i < 8; i += 1) ln([mid(b, a, i / 9), [mix(b[0], z[i][0], 0.55) - f * 0.15, mix(b[1], z[i][1], 0.48) - f * 0.22], z[i]], 0.62); }
    if (!(k.shield && k.shield.arm === 1 && k.shield.over)) { arm(1); if (k.shield && k.shield.arm === 1) shield(); }
    leg(legs[1], 1);
    if (k.gown || (k.tunic && k.tunicUnder)) { /* drawn over both legs below */ }
    fill(trunk(0), k.skin, { deep: 0.2 });
    if (!k.tunic && !k.gown && !k.armour) { ln([across(0.80, 0.42), across(0.66, 0.30), across(0.68, 0.0), across(0.78, -0.10)], 0.65); ln([across(0.60, 0.14), across(0.30, 0.10), across(0.05, 0.16)], 0.6); for (const t of [0.50, 0.40, 0.31]) ln([across(t, 0.30), across(t - 0.02, 0.12)], 0.55); }
    leg(legs[0], 0);
    const T = k.trim || 'y';
    if (k.gown) { skirt(k.long || 0.965, k.gown, { flare: 0.07, n: 11, zig: 0.7, trim: T, from: 0.40, loose: 0.08, fly: k.fly }); bodice(k.gown, 0.075); if (k.over) { skirt(k.overLen || 0.13, k.over, { flare: 0.10, n: 8, trim: T, from: 0.44, loose: 0.13 }); fill(trunk(0.10), k.over, { deep: 0.2 }); for (const u of [-0.55, -0.2, 0.15, 0.5]) ln([across(0.92, u * 0.55), across(0.62, u * 0.66 + 0.05), across(0.30, u * 0.6)], 0.6); } belt(0.40, T); }
    if (k.tunic) { skirt(k.short || 0.30, k.tunic, { flare: 0.26, n: 8, trim: T, fly: k.fly }); bodice(k.tunic); belt(0.34, T); }
    if (k.armour) {
      if (!k.tunic) skirt(0.27, k.under || 'w', { flare: 0.24, n: 8, fly: k.fly });
      fill(trunk(0.07), k.armour, { deep: 0.2 }); const S = 6; for (let i = 0; i < S; i++) { const u0 = mix(0.42, -0.50, i / S), u1 = mix(0.42, -0.50, (i + 0.86) / S), a = across(0.16, u0 * 1.05), b = across(0.16, u1 * 1.05), d = across(-0.16, u0 * 1.30), e = across(-0.16, u1 * 1.30); fill([[...a, 1], [...d, 1], [...e, 1], [...b, 1]], i % 2 ? k.strap || T : k.armour, { deep: 0.05 }); }
      belt(0.17, T); ln([across(0.50, 0.50), across(0.47, 0), across(0.50, -0.42)], 2.0, T); fill([across(0.97, -0.34), across(0.97, 0.10), [...across(0.70, 0.20), 1], [...across(0.70, -0.04), 1]], k.armour, { deep: 0.07 }); shape(c, disc(...across(0.60, 0.12), 0.14), T, { line: w, edge: k.ink });
    }
    if (k.mantle) {                     // a himation: round the hips, over the far shoulder and down the back
      skirt(k.mantleLen || 0.86, k.mantle, { flare: 0.09, n: 8, trim: T, from: 0.22, loose: 0.13, zig: 0.5 }); const a = across(0.96, 0.24), b = across(0.98, -0.30), q = across(0.20, 0.52), r = across(0.10, -0.62);
      fill([[...a, 1], across(0.62, 0.46), [...q, 1], across(0.06, 0.1), [...r, 1], across(0.4, -0.52), across(0.8, -0.60), [...b, 1]], k.mantle, { deep: 0.22 }); for (const t of [0.15, 0.32, 0.5, 0.68, 0.85]) ln([mid(a, b, t), mix(0, 1, 1) && across(0.50, mix(0.34, -0.50, t)), mid(q, r, t)], 0.62); ln([a, across(0.62, 0.46), q], 2.2, T);
    }
    // ---- the head -------------------------------------------------------------------------------------------
    { const a = across(0.98, 0.20), b = across(0.98, -0.24); fill([a, ...HD([[0.17, 0.40], [0.0, 0.2], [-0.26, 0.16]]), b], k.skin, { deep: 0.1, bare: 1 }); ln([a, ...HD([[0.15, 0.50]])], 1); ln([b, ...HD([[-0.26, 0.24]])], 1); }
    if (k.hood) fill(HD([[0.24, -0.50], [-0.10, -0.60], [-0.44, -0.44], [-0.54, -0.1], [-0.52, 0.4], [-0.62, 1.1], [0.0, 0.95], [-0.05, 0.4], [0.05, 0.0]]), k.hood, { deep: 0.16 });
    if (k.locks) { const m = HD([[-0.30, 0.0], [-0.46, 0.35], [-0.44, 0.8], [-0.36, 1.12], [-0.16, 1.02], [-0.14, 0.5], [-0.10, 0.1]]); fill(m, k.hair, { deep: 0.1 }); for (const u of [0, 0.10, 0.20]) ln(HD([[-0.36 + u, 0.1], [-0.42 + u, 0.42], [-0.34 + u, 0.70], [-0.36 + u, 1.02]]), 0.6, k.curl); }
    fill(HD(FACE), k.face || k.skin, { deep: 0.12 });
    { // eye, brow, mouth, ear
      const e = HD([[0.13, -0.075, 1], [0.21, -0.125], [0.305, -0.085, 1], [0.215, -0.045]]); fill(e, k.white || 'w', { plain: 1 }); shape(c, disc(...HD([[0.225, -0.085]])[0], 0.034), k.iris || k.ink || 'k'); ln(HD([[0.10, -0.165], [0.22, -0.215], [0.34, -0.175]]), 1.0); ln(HD([[0.335, 0.235], [0.27, 0.225], [0.22, 0.24]]), 0.7); ln(HD([[0.36, 0.115], [0.375, 0.085], [0.40, 0.09]]), 0.5);
      if (!k.helmet) { fill(HD([[-0.07, -0.08], [0.0, -0.12], [0.04, -0.05], [0.0, 0.05], [-0.04, 0.09]]), k.face || k.skin, { plain: 1 }); }
    }
    if (k.beard) { const L = k.beard === true ? 1 : k.beard; fill(HD([[0.02, -0.02, 1], [0.06, 0.12], [0.18, 0.165], [0.29, 0.16, 1], [0.335, 0.20], [0.24, 0.235], [0.33, 0.33], [0.40, 0.44 + 0.10 * L], [0.30, 0.52 + 0.26 * L], [0.10, 0.46 + 0.12 * L], [-0.06, 0.30], [-0.10, 0.08]]), k.hair, { deep: 0.07 }); for (const u of [0.04, 0.13, 0.22]) ln(HD([[u - 0.02, 0.22], [u + 0.04, 0.40], [u + 0.08, 0.50 + 0.14 * L]]), 0.55, k.curl); }
    if (k.helmet && k.helmet !== 'up') {
      const M = k.helmet, h = HD([[0.36, -0.30], [0.385, -0.10], [0.40, 0.10, 1], [0.33, 0.10, 1], [0.31, -0.04, 1], [0.13, -0.02, 1], [0.15, 0.14], [0.36, 0.22], [0.40, 0.52, 1], [0.12, 0.50], [-0.06, 0.36], [-0.22, 0.42], [-0.44, 0.58, 1], [-0.44, 0.1], [-0.47, -0.22], [-0.26, -0.54], [0.06, -0.62], [0.28, -0.50]]); fill(h, M, { deep: 0.13 }); ln(HD([[0.36, -0.24], [0.10, -0.22], [-0.04, -0.02], [-0.10, 0.3]]), 0.8);
    } else if (!k.bald) {
      const h = HD([[0.335, -0.30], [0.26, -0.33], [0.13, -0.25], [0.05, -0.12], [-0.02, -0.14], [-0.09, -0.06], [-0.09, 0.08], [-0.13, 0.22], [-0.30, 0.34], [-0.44, 0.26], [-0.50, 0.02], [-0.48, -0.28], [-0.30, -0.53], [0.0, -0.60], [0.22, -0.53], [0.35, -0.41]]); fill(h, k.hair, { deep: 0.12 });
      for (let i = 0; i < 5; i++) { const t = i / 4; ln(HD([[0.22 - 0.42 * t, -0.52 + 0.06 * Math.abs(t - 0.4)], [0.12 - 0.42 * t, -0.36 + 0.12 * t], [0.10 - 0.42 * t, -0.20 + 0.22 * t]]), 0.55, k.curl); }
      if (k.bun) { fill(HD([[-0.36, -0.12], [-0.60, -0.20], [-0.72, -0.02], [-0.60, 0.16], [-0.38, 0.12]]), k.hair, { deep: 0.08 }); }
      if (k.band) ln(HD([[0.34, -0.29], [0.02, -0.27], [-0.30, -0.12], [-0.48, 0.02]]), 2.6, k.band); if (k.wreath) for (let i = 0; i < 6; i++) { const q = HD([[0.33 - i * 0.145, -0.34 + i * 0.062]])[0]; for (const u of [-1, 1]) shape(c, put([[0, 0, 1], [0.06, -0.05], [0.18, 0, 1], [0.06, 0.05]], q, hr + 2.6 + u * 0.7), k.wreath, { line: w * 0.5, edge: k.ink }); }
      if (k.helmet === 'up') { const M = k.metal || 'y'; fill(HD([[0.52, -0.52, 1], [0.30, -0.42], [0.10, -0.36], [-0.20, -0.20], [-0.50, 0.04, 1], [-0.58, -0.22], [-0.48, -0.56], [-0.22, -0.80], [0.12, -0.84], [0.36, -0.72]]), M, { deep: 0.13 }); fill(HD([[0.40, -0.555], [0.28, -0.60], [0.16, -0.55], [0.28, -0.51]]), k.ink || 'k', { plain: 1 }); }
    }
    if (k.crest) {
      const u = k.helmet === 'up' ? -0.24 : 0, arc = (r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * RAD; return [-0.06 + Math.sin(a) * r, -0.12 + u - Math.cos(a) * r]; }), A = arc(0.54, 38, -118, 14), B = arc(0.96, 50, -116, 14).map((q, i) => (i > 9 ? [q[0] - (i - 9) * 0.05, q[1] + (i - 9) * 0.07] : q)), end = [[-0.98, 0.52 + u], [-0.92, 0.95 + u, 1], [-0.72, 0.45 + u]];
      fill(HD([[...A[0], 1], [...B[0], 1], ...B.slice(1), ...end, ...A.slice(1).reverse()]), k.crest, { deep: 0.14 }); for (let i = 1; i < 14; i++) ln(HD([A[i], mid(A[i], B[i], 0.92)]), 0.6, k.curl); const E = arc(0.60, 40, -116, 14), W2 = arc(0.51, 40, -116, 14); fill(HD([...E, ...W2.reverse()]), k.metal || 'y', { deep: 0.04 });
    }
    if (k.hat) k.hat(c, HD, { fill, ln, w });
    if (k.behind !== undefined) held(k.behind);
    if (k.shield && k.shield.arm === 1 && k.shield.over) { arm(1); shield(); }
    arm(0); if (k.tunic || k.gown || k.armour) { const r = arms[0].rod, f = [], b = [], e = k.sleeves || 0.17; for (let i = 0; i <= 6; i++) { const t = e * i / 6; f.push(r.at(t, 1.16 + 0.10 * i / 6)); b.unshift(r.at(t, -1.16 - 0.10 * i / 6)); } fill([across(0.99, 0.0), ...f, ...b, across(0.98, -0.34)], k.armour || k.over || k.tunic || k.gown, { deep: 0.09 }); }
    if (k.shield && !k.shield.arm) shield();
    c.restore(); return box0;
  }

  // ---- a horse: s its height at the shoulder. pose { tilt, neck, head, legs: [near fore, far fore, near hind, far hind] of three angles }
  function horse(c, x, y, s, pose, look) {
    const p = Object.assign({ tilt: 0, legs: [[4, 0, 6], [-10, -10, -6], [16, -22, 8], [-6, -34, -4]] }, pose), k = Object.assign({ skin: 'c', hair: 'k' }, look), { fill, ln } = draw(c, s, k);
    const FL_ = [0.29, 0.20, 0.085], HL = [0.30, 0.265, 0.10], T = p.tilt * RAD, piv = [-0.40, -0.72], R = (q) => { const v = rot([(q[0] > 0.30 ? q[0] - 0.13 : q[0] > -0.34 ? -0.34 + (q[0] + 0.34) * 0.797 : q[0]) - piv[0], q[1] - piv[1]], -T); return [v[0] + piv[0], v[1] + piv[1], q[2]]; };
    const joint = (o, L, A, up) => { const j = [o]; L.forEach((l, i) => j.push(add(j[i], dir(A[i]), l))); return j; };
    const fore = (q, A) => joint(R(q), FL_, A), hind = (q, A) => joint(R(q), HL, A), INTO = 0.17, J = [fore([0.40, -0.55], p.legs[0]), fore([0.46, -0.56], p.legs[1]), hind([-0.44, -0.60], p.legs[2]), hind([-0.38, -0.60], p.legs[3])];
    const low = Math.max(...J.map((j) => j[3][1] + 0.055));
    c.save(); c.at(x, y, s, Math.abs(s)); for (const g of [c.g, c.m]) g.translate(0, -low - (p.lift || 0));
    const leg = (j, i) => {
      const h = i > 1, col = i % 2 && k.skin2 ? k.skin2 : k.skin, W = h ? [[0, 0.13, 0.12], [0.20, 0.088, 0.082], [0.40, 0.046, 0.048], [0.455, 0.045, 0.060], [0.53, 0.030, 0.036], [0.78, 0.024, 0.026], [0.87, 0.034, 0.036], [0.95, 0.027, 0.027], [1, 0.034, 0.034]] : [[0, 0.085, 0.085], [0.22, 0.060, 0.062], [0.44, 0.037, 0.035], [0.52, 0.040, 0.032], [0.60, 0.026, 0.026], [0.78, 0.023, 0.025], [0.87, 0.032, 0.035], [0.95, 0.026, 0.026], [1, 0.032, 0.032]], r = rod([add(j[0], rot([h ? -0.02 : -0.05, -INTO], -T)), ...j], W, 36, INTO);
      fill(r.front.concat(r.back.slice().reverse()), col, { deep: 0.035, open: [r.front.slice(r.from + (h ? 2 : 1)), r.back.slice(r.from + (h ? 0 : 1))] }); const d = dir(p.legs[i][2]), n = [d[1], -d[0]], e = j[3], q = (u, v) => add(add(e, n, u), d, v); fill([[...q(0.034, -0.008), 1], [...q(0.066, 0.062), 1], [...q(-0.045, 0.062), 1], [...q(-0.036, -0.008), 1]], k.hoof || 'k', { deep: 0.02 });
      ln([r.at(0.10, 0.2), r.at(0.24, 0.35), r.at(0.38, 0.1)], 0.6); ln([r.at(h ? 0.42 : 0.47, 0.6), r.at(h ? 0.46 : 0.51, 0), r.at(h ? 0.50 : 0.55, 0.6)], 0.6);
    };
    // the tail
    { const a = R([-0.585, -0.93]), f = p.tail === undefined ? 0.4 : p.tail, e = [a[0] - 0.22 - 0.34 * f, a[1] + 0.62 - 0.40 * f]; fill([[...R([-0.56, -0.955]), 1], [a[0] - 0.12 - 0.10 * f, a[1] - 0.03 - 0.05 * f], [mix(a[0], e[0], 0.75) - 0.06, mix(a[1], e[1], 0.40)], [...e, 1], [mix(a[0], e[0], 0.62) + 0.05, mix(a[1], e[1], 0.62)], [...R([-0.585, -0.86]), 1]], k.hair, { deep: 0.04 }); for (const t of [0.3, 0.6]) ln([mid(R([-0.56, -0.955]), R([-0.585, -0.86]), t), [mix(a[0], e[0], 0.6) - 0.03 + 0.05 * t, mix(a[1], e[1], 0.42)], mid(e, a, 0.12)], 0.55, k.curl); }
    leg(J[1], 1); leg(J[3], 3);
    const nk = (p.neck || 0) * RAD, base = [0.46, -0.86], N = (q) => { const t = Math.max(0, Math.min(1, (-q[1] - 0.86) / 0.45)), v = rot([q[0] - base[0], q[1] - base[1]], -nk * t); return R([v[0] + base[0], v[1] + base[1], q[2]]); }, hd = (p.head || 0) * RAD, HP = [0.74, -1.33], H = (q) => { const v = rot([q[0] - HP[0], q[1] - HP[1]], hd); return N([v[0] + HP[0], v[1] + HP[1], q[2]]); };
    const mane = [[0.30, -1.02], [0.36, -1.18], [0.445, -1.32], [0.565, -1.445], [0.665, -1.49]];
    fill([...mane.map((q, i) => N([q[0] - 0.055 + 0.01 * i, q[1] - 0.045, 0])), N([0.70, -1.53]), ...mane.slice().reverse().map((q) => N([q[0] + 0.05, q[1] + 0.05]))], k.hair, { deep: 0.03 });
    const crest = [[0.33, -1.0], [0.385, -1.15], [0.465, -1.28], [0.575, -1.40], [0.668, -1.455]];
    fill([R([0.33, -1.0]), R([0.18, -0.955]), R([-0.05, -0.925]), R([-0.28, -0.965]), R([-0.46, -0.965]), R([-0.575, -0.88]), R([-0.615, -0.74]), R([-0.565, -0.58]), R([-0.42, -0.52]), R([-0.26, -0.590]), R([-0.04, -0.515]), R([0.22, -0.470]), R([0.42, -0.50]), R([0.545, -0.62]), R([0.60, -0.755]), N([0.605, -0.90]), N([0.655, -1.04]), N([0.735, -1.155]), H([0.78, -1.175]), H([0.70, -1.30]), H([0.665, -1.455]), ...crest.slice(1, 4).reverse().map(N)], k.skin, { deep: 0.10 });
    // the head: poll, brow, nose, lips, jaw
    fill([H([0.672, -1.470]), H([0.735, -1.475]), H([0.80, -1.425]), H([0.875, -1.315]), H([0.945, -1.195]), H([0.972, -1.125]), H([0.952, -1.072]), H([0.905, -1.068]), H([0.880, -1.095]), H([0.815, -1.135]), H([0.735, -1.155]), H([0.690, -1.215]), H([0.665, -1.33])], k.skin, { deep: 0.045 });
    for (const q of [0.02, 0]) fill([H([0.680 + q, -1.455, 1]), H([0.668 + q, -1.525]), H([0.700 + q, -1.590, 1]), H([0.728 + q, -1.525]), H([0.722 + q, -1.462, 1])], k.skin, { deep: 0.015 });
    fill([H([0.768, -1.372, 1]), H([0.796, -1.390]), H([0.822, -1.352, 1]), H([0.794, -1.348])], k.white || 'w', { plain: 1 }); shape(c, disc(...H([0.798, -1.366]).slice(0, 2), 0.013), k.ink || 'k'); ln([H([0.928, -1.150]), H([0.942, -1.165]), H([0.955, -1.150])], 0.9); ln([H([0.958, -1.105]), H([0.915, -1.115])], 0.8); ln([H([0.700, -1.42]), H([0.712, -1.27]), H([0.775, -1.180])], 0.6);
    // lines of the body
    ln([R([0.36, -0.92]), R([0.42, -0.74]), R([0.36, -0.58])], 0.7); ln([R([-0.30, -0.90]), R([-0.24, -0.74]), R([-0.30, -0.56])], 0.7); for (const u of [0, 0.05, 0.10]) ln([R([0.20 - u, -0.62]), R([0.10 - u, -0.55])], 0.5); ln([R([0.50, -0.88]), R([0.47, -0.74]), R([0.52, -0.62])], 0.6);
    leg(J[2], 2); leg(J[0], 0);
    if (k.rein) { const m = H([0.935, -1.105]); ln([H([0.705, -1.455]), H([0.735, -1.30]), H([0.925, -1.115])], 1.8, k.rein); ln([H([0.735, -1.30]), H([0.865, -1.32])], 1.8, k.rein); ln([m, N([0.62, -1.05]), p.hand ? p.hand : R([0.30, -1.02])], 1.5, k.rein); }
    if (k.strap) { ln([R([0.33, -1.0]), R([0.42, -0.80]), R([0.58, -0.76])], 3.0, k.strap); ln([R([0.20, -0.955]), R([0.24, -0.70]), R([0.20, -0.455])], 3.0, k.strap); }
    if (k.cloth) { fill([R([0.24, -0.975, 1]), R([0.02, -0.935]), R([-0.16, -0.945, 1]), R([-0.18, -0.66, 1]), R([0.04, -0.62]), R([0.25, -0.66, 1])], k.cloth, { deep: 0.05 }); ln([R([-0.175, -0.69]), R([0.04, -0.65]), R([0.245, -0.69])], 2.4, k.trim || 'y'); }
    c.restore(); return { at: (q) => { const v = R(q); return [x + v[0] * s, y + (v[1] - low - (p.lift || 0)) * Math.abs(s)]; } };
  }
  return { person, horse, rod, dir, put, draw };
}
module.exports = { figures };
