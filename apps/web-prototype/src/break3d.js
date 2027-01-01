// Breaks a chess piece into solid parts of its own shape, with raw stone (or ice, or chocolate) inside.
//
// A piece of any set can be broken: it need not be one closed skin. Its triangles are shared out among
// about twenty cells round points inside it (small ones toward the head, where it is hit); a triangle that lies across a border is cut there. The raw
// faces between two parts come from the cut itself: every point of a fine grid on it asks, along its row
// and its column, how often the skin has been crossed on the way; more in than out means solid.
//
// The work (20 to 60 ms on a computer) is done ahead, a few milliseconds at a time, and kept for each
// kind of piece of the set on the table. While a piece breaks, its parts are bones of one skinned mesh,
// so the whole break costs as many draws as the piece has materials, plus one for the raw faces.
//
//   const B = ChacklateBreak(THREE);
//   const job = B.cut(pieceObject, { cells: 20, seed: 3 });  while (!job.next().done);      (job.value: a cutting)
//   const s = B.parts(cutting, materials, raw); scene.add(s.mesh); s.burst({...}); s.step(dt)
function ChacklateBreak(THREE) {
  const random = (seed) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const plane = (a, b) => { const n = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...n) || 1e-9; n[0] /= l; n[1] /= l; n[2] /= l; return [n[0], n[1], n[2], -((a[0] + b[0]) * n[0] + (a[1] + b[1]) * n[1] + (a[2] + b[2]) * n[2]) / 2]; };   // the side where the value is below zero is a's
  const side = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3];
  function clip(poly, p) {
    const out = [];
    for (let i = 0, n = poly.length; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n], da = side(p, a), db = side(p, b);
      if (da <= 0) out.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); out.push(a.map((x, k) => x + (b[k] - x) * t)); }
    }
    return out;
  }

  // ------------------------------------------------------------------ cutting a piece (a generator: it pauses between steps)
  function* cut(root, o) {
    o = o || {};
    const rnd = random(o.seed || 7), want = o.cells || 20;
    root.updateMatrixWorld(true);
    const back = new THREE.Matrix4().copy(root.matrixWorld).invert(), M = new THREE.Matrix4(), NM = new THREE.Matrix3(), a = new THREE.Vector3();
    // every corner once: place, normal, picture place, shade; every triangle: its corners and material
    const meshes = []; root.traverse((m) => { if (m.isMesh && m.visible && m.geometry.attributes.position && m.geometry.attributes.position.count > 8 && !m.userData.coat) meshes.push(m); });
    const mats = [], P = [], A = [], tri = [], of = []; let shaded = false;
    for (const m of meshes) if (m.geometry.attributes.color) shaded = true;
    for (const m of meshes) {
      const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color, ix = g.index, base = P.length / 3;
      M.multiplyMatrices(back, m.matrixWorld); NM.getNormalMatrix(M);
      for (let i = 0; i < p.count; i++) {
        a.fromBufferAttribute(p, i).applyMatrix4(M); P.push(a.x, a.y, a.z);
        if (n) a.fromBufferAttribute(n, i).applyMatrix3(NM).normalize(); else a.set(0, 1, 0);
        A.push(a.x, a.y, a.z, u ? u.getX(i) : 0, u ? u.getY(i) : 0, c ? c.getX(i) : 1, c ? c.getY(i) : 1, c ? c.getZ(i) : 1);
      }
      const list = Array.isArray(m.material) ? m.material : [m.material], count = ix ? ix.count : p.count;
      for (const gr of Array.isArray(m.material) && g.groups.length ? g.groups : [{ start: 0, count, materialIndex: 0 }]) {
        const mt = list[gr.materialIndex || 0]; let k = mats.indexOf(mt); if (k < 0) k = mats.push(mt) - 1;
        for (let i = gr.start, e = Math.min(count, gr.start + gr.count); i + 2 < e; i += 3) { tri.push(base + (ix ? ix.getX(i) : i), base + (ix ? ix.getX(i + 1) : i + 1), base + (ix ? ix.getX(i + 2) : i + 2)); of.push(k); }
      }
      yield;
    }
    const nt = of.length; if (!nt) return null;
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; }
    const H = hi[1] - lo[1], cx = (lo[0] + hi[0]) / 2, cz = (lo[2] + hi[2]) / 2;
    // ---- the cells: points inside the piece, each as far from the others as it can be, closer together toward its
    // head, where it is hit; the broad foot is split too, so no whole foot is left standing
    const S = [], R0 = Math.max(hi[0] - lo[0], hi[2] - lo[2]) / 2;
    while (S.length < want) {
      let best = null, far = -1;
      for (let t = 0; t < 46; t++) {
        const v = tri[Math.floor(rnd() * nt) * 3] * 3, k = Math.sqrt(0.04 + rnd() * 0.62), p = [cx + (P[v] - cx) * k, P[v + 1], cz + (P[v + 2] - cz) * k], h = (p[1] - lo[1]) / H; p[1] = Math.max(p[1], lo[1] + 0.12 * R0);
        let d = 9; for (const s of S) d = Math.min(d, Math.hypot(s[0] - p[0], s[1] - p[1], s[2] - p[2])); d /= 1.25 - 0.55 * h; if (d > far) { far = d; best = p; }
      }
      S.push(best);
    }
    const NC = S.length, pl = S.map((s, i) => S.map((q, j) => (j === i ? null : plane(s, q))));
    const nv = P.length / 3, cell = new Uint8Array(nv);
    for (let i = 0; i < nv; i++) { let b = 0, d = 1e9; for (let c = 0; c < NC; c++) { const s = S[c], x = P[i * 3] - s[0], y = P[i * 3 + 1] - s[1], z = P[i * 3 + 2] - s[2], q = x * x + y * y + z * z; if (q < d) { d = q; b = c; } } cell[i] = b; }
    yield;
    // ---- the skin, shared out
    const oP = [], oA = [], oC = [], lists = mats.map(() => []), moved = new Int32Array(nv).fill(-1);
    const put = (x, y, z, at, src, c) => { oP.push(x, y, z); for (let k = 0; k < 8; k++) oA.push(src[at + k]); oC.push(c); return oC.length - 1; };
    for (let t = 0; t < nt; t++) {
      if (t % 4000 === 3999) yield;
      const i = tri[t * 3], j = tri[t * 3 + 1], k = tri[t * 3 + 2], c = cell[i];
      if (c === cell[j] && c === cell[k]) { for (const v of [i, j, k]) { if (moved[v] < 0) moved[v] = put(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], v * 8, A, c); lists[of[t]].push(moved[v]); } continue; }
      const corner = [i, j, k].map((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2], ...A.slice(v * 8, v * 8 + 8)]);
      for (let c2 = 0; c2 < NC; c2++) {
        let poly = corner, gone = false;
        for (let q = 0; q < NC && !gone; q++) { const p = pl[c2][q]; if (!p) continue; let all = true, none = true; for (const w of poly) { if (side(p, w) > 0) all = false; else none = false; } if (none) gone = true; else if (!all) { poly = clip(poly, p); gone = poly.length < 3; } }
        if (gone) continue;
        const ids = poly.map((w) => put(w[0], w[1], w[2], 3, w, c2));
        for (let q = 1; q + 1 < ids.length; q++) lists[of[t]].push(ids[0], ids[q], ids[q + 1]);
      }
    }
    yield;
    // ---- the raw faces
    let vol = 0; for (let t = 0; t < nt; t++) { const q = (n) => { const v = tri[t * 3 + n] * 3; return [P[v] - cx, P[v + 1] - lo[1] - H / 2, P[v + 2] - cz]; }, x = q(0), y = q(1), z = q(2); vol += x[0] * (y[1] * z[2] - y[2] * z[1]) + x[1] * (y[2] * z[0] - y[0] * z[2]) + x[2] * (y[0] * z[1] - y[1] * z[0]); }
    const turn = vol < 0 ? -1 : 1, ST = (o.grid || 0.0135) * Math.max(0.8, Math.min(1.4, H)), rP = [], rN = [], rC = []; let faces = 0;
    for (let i = 0; i < NC; i++) for (let j = i + 1; j < NC; j++) {
      const p = pl[i][j], n = new THREE.Vector3(p[0], p[1], p[2]), ux = new THREE.Vector3(Math.abs(p[1]) < 0.9 ? 0 : 1, Math.abs(p[1]) < 0.9 ? 1 : 0, 0).cross(n).normalize(), uy = n.clone().cross(ux), d = side(p, S[i]), O = [S[i][0] - p[0] * d, S[i][1] - p[1] * d, S[i][2] - p[2] * d];
      const X = (q) => (q[0] - O[0]) * ux.x + (q[1] - O[1]) * ux.y + (q[2] - O[2]) * ux.z, Y = (q) => (q[0] - O[0]) * uy.x + (q[1] - O[1]) * uy.y + (q[2] - O[2]) * uy.z, back3 = (x, y) => [O[0] + ux.x * x + uy.x * y, O[1] + ux.y * x + uy.y * y, O[2] + ux.z * x + uy.z * y];
      let face = [back3(-4, -4), back3(4, -4), back3(4, 4), back3(-4, 4)]; for (let k = 0; k < NC && face.length >= 3; k++) if (k !== i && k !== j) face = clip(face, pl[i][k]);
      if (face.length < 3) continue;      // these two parts do not touch
      // the outline of the whole piece in this plane, as loose lines that know which side is solid
      const L = [];
      for (let t = 0; t < nt; t++) {
        const v0 = tri[t * 3] * 3, v1 = tri[t * 3 + 1] * 3, v2 = tri[t * 3 + 2] * 3;
        const d0 = p[0] * P[v0] + p[1] * P[v0 + 1] + p[2] * P[v0 + 2] + p[3], d1 = p[0] * P[v1] + p[1] * P[v1 + 1] + p[2] * P[v1 + 2] + p[3], d2 = p[0] * P[v2] + p[1] * P[v2 + 1] + p[2] * P[v2 + 2] + p[3];
        if ((d0 > 0) === (d1 > 0) && (d1 > 0) === (d2 > 0)) continue;
        let E = null, B = null;
        for (const [q, r, da, db] of [[v0, v1, d0, d1], [v1, v2, d1, d2], [v2, v0, d2, d0]]) { if ((da > 0) === (db > 0)) continue; const s = da / (da - db), w = [P[q] + (P[r] - P[q]) * s, P[q + 1] + (P[r + 1] - P[q + 1]) * s, P[q + 2] + (P[r + 2] - P[q + 2]) * s]; if (da > 0) E = w; else B = w; }
        if (E && B) L.push(X(E), Y(E), X(B), Y(B));
      }
      if (L.length < 12) continue;
      const b = [1e9, 1e9, -1e9, -1e9], f = [1e9, 1e9, -1e9, -1e9];
      for (let k = 0; k < L.length; k += 2) { b[0] = Math.min(b[0], L[k]); b[2] = Math.max(b[2], L[k]); b[1] = Math.min(b[1], L[k + 1]); b[3] = Math.max(b[3], L[k + 1]); }
      for (const q of face) { const x = X(q), y = Y(q); f[0] = Math.min(f[0], x); f[2] = Math.max(f[2], x); f[1] = Math.min(f[1], y); f[3] = Math.max(f[3], y); }
      const x0 = Math.max(b[0], f[0]) - 2 * ST, y0 = Math.max(b[1], f[1]) - 2 * ST, x1 = Math.min(b[2], f[2]) + 2 * ST, y1 = Math.min(b[3], f[3]) + 2 * ST; if (x1 - x0 < 5 * ST || y1 - y0 < 5 * ST) continue;
      const nx = Math.ceil((x1 - x0) / ST) + 1, ny = Math.ceil((y1 - y0) / ST) + 1, W = new Float32Array(nx * ny);
      // along each row (and then each column) the crossings in order; how far in we are from either end
      const rowHits = [], colHits = [];
      const sweep = (along, across, count, other, t0, hits, add) => {
        for (let r = 0; r < count; r++) hits.push([]);
        for (let k = 0; k < L.length; k += 4) {
          const ya = L[k + across], yb = L[k + 2 + across]; if (ya === yb) continue;
          const up = yb > ya, r0 = Math.max(0, Math.ceil((Math.min(ya, yb) - t0) / ST)), r1 = Math.min(count - 1, Math.floor((Math.max(ya, yb) - t0) / ST));
          for (let r = r0; r <= r1; r++) { const y = t0 + r * ST, s = (y - ya) / (yb - ya); if (s < 0 || s >= 1) continue; hits[r].push([L[k + along] + (L[k + 2 + along] - L[k + along]) * s, up ? 1 : -1]); }
        }
        for (let r = 0; r < count; r++) { const h = hits[r].sort((q, w) => q[0] - w[0]); let total = 0; for (const q of h) total += q[1]; add(r, h, total); }
      };
      sweep(0, 1, ny, nx, y0, rowHits, (r, h, total) => { let at = 0, sum = 0; for (let x = 0; x < nx; x++) { const X1 = x0 + x * ST; while (at < h.length && h[at][0] < X1) sum += h[at++][1]; W[r * nx + x] += (sum - (total - sum)) / 4; } });
      sweep(1, 0, nx, ny, x0, colHits, (c, h, total) => { let at = 0, sum = 0; for (let y = 0; y < ny; y++) { const Y1 = y0 + y * ST; while (at < h.length && h[at][0] < Y1) sum += h[at++][1]; W[y * nx + c] -= (sum - (total - sum)) / 4; } });
      const G = new Uint8Array(nx * ny); let any = false; for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) if (-W[y * nx + x] * turn > 0.5) { G[y * nx + x] = 1; any = true; }
      if (!any) continue;
      // the edge of the solid, followed from grid line to grid line: always closed, solid on its left
      const next = new Map(), edge = (x, y, k) => (k === 0 ? y * nx + x : k === 1 ? nx * ny + y * nx + x + 1 : k === 2 ? (y + 1) * nx + x : nx * ny + y * nx + x);
      for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) { const c = [G[y * nx + x], G[y * nx + x + 1], G[(y + 1) * nx + x + 1], G[(y + 1) * nx + x]]; if (c[0] === c[1] && c[1] === c[2] && c[2] === c[3]) continue; for (let k = 0; k < 4; k++) if (c[k] && !c[(k + 1) % 4]) { let m = k; do m = (m + 1) % 4; while (c[m] || !c[(m + 1) % 4]); next.set(edge(x, y, k), edge(x, y, m)); } }
      // where the skin really crosses that grid line (the crossing nearest its middle)
      const spot = (e) => {
        const down = e >= nx * ny, k = down ? e - nx * ny : e, x = k % nx, y = (k - x) / nx, from = down ? y0 + y * ST : x0 + x * ST; let best = from + ST / 2, far = ST / 2 + 1e-4;
        for (const h of down ? colHits[x] : rowHits[y]) { const q = Math.abs(h[0] - from - ST / 2); if (q < far) { far = q; best = h[0]; } if (h[0] > from + ST) break; }
        return down ? new THREE.Vector2(x0 + x * ST, best) : new THREE.Vector2(best, y0 + y * ST);
      };
      const thin = (l, tol) => { const far = (q, w) => { let m = -1, e = tol; const Q = l[q], R = l[w % l.length], dx = R.x - Q.x, dy = R.y - Q.y, len = Math.hypot(dx, dy); for (let k = q + 1; k < w; k++) { const r = l[k], g = len > 1e-9 ? Math.abs((r.x - Q.x) * dy - (r.y - Q.y) * dx) / len : Math.hypot(r.x - Q.x, r.y - Q.y); if (g > e) { e = g; m = k; } } return m < 0 ? [l[q]] : [...far(q, m), ...far(m, w)]; }; let m = 0, dm = 0; l.forEach((q, k) => { const e = q.distanceTo(l[0]); if (e > dm) { dm = e; m = k; } }); return [...far(0, m), ...far(m, l.length)]; };
      const loops = []; while (next.size) { const e0 = next.keys().next().value, l = []; let e = e0; while (next.has(e)) { const w = next.get(e); next.delete(e); l.push(spot(e)); e = w; } if (l.length >= 4) { const s = thin(l, 0.0016); if (s.length >= 3 && Math.abs(THREE.ShapeUtils.area(s)) > 1.5e-4) loops.push(s); } }
      if (!loops.length) continue;
      faces++;
      const area = loops.map((l) => THREE.ShapeUtils.area(l)), within = (q, l) => { let c = false; for (let e = 0, w = l.length - 1; e < l.length; w = e++) if ((l[e].y > q.y) !== (l[w].y > q.y) && q.x < (l[w].x - l[e].x) * (q.y - l[e].y) / (l[w].y - l[e].y) + l[e].x) c = !c; return c; };
      const home = loops.map((l, e) => (area[e] > 0 ? -1 : loops.reduce((h, m, w) => (area[w] > 0 && within(l[0], m) && (h < 0 || area[w] < area[h]) ? w : h), -1)));
      loops.forEach((l, e) => {
        if (area[e] <= 0) return;
        const holes = loops.filter((m, w) => home[w] === e), all = [...l, ...holes.flat()]; let f3; try { f3 = THREE.ShapeUtils.triangulateShape(l, holes); } catch (err) { return; }
        for (const t of f3) {
          let poly = t.map((k) => back3(all[k].x, all[k].y)); for (let k = 0; k < NC && poly.length >= 3; k++) if (k !== i && k !== j) poly = clip(poly, pl[i][k]);
          for (let k = 1; k + 1 < poly.length; k++) {
            const q = poly[0], r = poly[k], s = poly[k + 1], g = [(r[1] - q[1]) * (s[2] - q[2]) - (r[2] - q[2]) * (s[1] - q[1]), (r[2] - q[2]) * (s[0] - q[0]) - (r[0] - q[0]) * (s[2] - q[2]), (r[0] - q[0]) * (s[1] - q[1]) - (r[1] - q[1]) * (s[0] - q[0])], up = g[0] * p[0] + g[1] * p[1] + g[2] * p[2] > 0;
            const one = (list, sg, c) => { for (const w of list) { rP.push(w[0], w[1], w[2]); rN.push(p[0] * sg, p[1] * sg, p[2] * sg); rC.push(c); } };
            one(up ? [q, r, s] : [q, s, r], 1, i); one(up ? [q, s, r] : [q, r, s], -1, j);
          }
        }
      });
      yield;
    }
    yield;
    // ---- one mesh: the skin by material, then the raw faces
    const n1 = oC.length, n = n1 + rC.length, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Float32Array(n * 2), sk = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), col = shaded ? new Uint8Array(n * 4) : null;
    pos.set(oP); pos.set(rP, n1 * 3);
    for (let i = 0; i < n; i++) { const r = i >= n1, q = r ? (i - n1) * 3 : i * 8, src = r ? rN : oA; for (let k = 0; k < 3; k++) nor[i * 4 + k] = Math.max(-127, Math.min(127, Math.round(src[q + k] * 127))); if (!r) { uv[i * 2] = oA[q + 3]; uv[i * 2 + 1] = oA[q + 4]; } if (col) { for (let k = 0; k < 3; k++) col[i * 4 + k] = r ? 255 : Math.round(Math.min(1, oA[q + 5 + k]) * 255); col[i * 4 + 3] = 255; } sk[i * 4] = r ? rC[i - n1] : oC[i]; sw[i * 4] = 255; }
    const ge = new THREE.BufferGeometry(), at = (name, data, size, norm) => ge.setAttribute(name, new THREE.BufferAttribute(data, size, !!norm));
    at('position', pos, 3); at('normal', nor, 4, true); at('uv', uv, 2); at('skinIndex', sk, 4); at('skinWeight', sw, 4, true); if (col) at('color', col, 4, true);
    const total = lists.reduce((s, l) => s + l.length, 0) + rC.length, ix = new (n > 65535 ? Uint32Array : Uint16Array)(total); let at0 = 0;
    lists.forEach((l, k) => { ix.set(l, at0); ge.addGroup(at0, l.length, k); at0 += l.length; });
    for (let i = 0; i < rC.length; i++) ix[at0 + i] = n1 + i;
    ge.addGroup(at0, rC.length, mats.length); ge.setIndex(new THREE.BufferAttribute(ix, 1));
    // ---- a body for each part: its middle, the points that can touch the board, its size
    const sum = S.map(() => [0, 0, 0, 0]); for (let i = 0; i < n; i++) { const s = sum[sk[i * 4]]; s[0] += pos[i * 3]; s[1] += pos[i * 3 + 1]; s[2] += pos[i * 3 + 2]; s[3]++; }
    const DIR = Array.from({ length: 30 }, (_, d) => { const y = 1 - (2 * (d + 0.5)) / 30, r = Math.sqrt(1 - y * y), w = d * 2.39996323; return [Math.cos(w) * r, y, Math.sin(w) * r]; }), best = S.map(() => DIR.map(() => [-1e9, 0]));
    for (let i = 0; i < n; i++) { const c = sk[i * 4], s = sum[c], x = pos[i * 3] - s[0] / s[3], y = pos[i * 3 + 1] - s[1] / s[3], z = pos[i * 3 + 2] - s[2] / s[3]; for (let d = 0; d < 30; d++) { const w = x * DIR[d][0] + y * DIR[d][1] + z * DIR[d][2]; if (w > best[c][d][0]) best[c][d] = [w, i]; } }
    const bodies = S.map((s, c) => { const q = sum[c]; if (q[3] < 9) return { c: s.slice(), hull: [], rad: 0.02, h: 0, none: true }; const C = [q[0] / q[3], q[1] / q[3], q[2] / q[3]], hull = [...new Set(best[c].map((b) => b[1]))].map((i) => [pos[i * 3] - C[0], pos[i * 3 + 1] - C[1], pos[i * 3 + 2] - C[2]]); return { c: C, hull, rad: Math.max(0.03, hull.reduce((r, w) => r + Math.hypot(...w), 0) / hull.length), reach: Math.max(...hull.map((w) => Math.hypot(...w))), h: (C[1] - lo[1]) / H }; });
    return { geometry: ge, mats, bodies, H, foot: lo[1], r: Math.max(hi[0] - lo[0], hi[2] - lo[2]) / 2, faces, tris: total / 3, raw: rC.length / 3 };
  }

  // ------------------------------------------------------------------ the parts in motion
  // Live bodies on the board: each part knows the points of its hull that can touch. All of them push off
  // the board, off the pieces standing round (posts) and off the winner stepping in (o.walker).
  function parts(cutting, materials, raw) {
    const bones = cutting.bodies.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; });
    const mesh = new THREE.SkinnedMesh(cutting.geometry, [...materials, raw]); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    mesh.bind(new THREE.Skeleton(bones, cutting.bodies.map((b) => new THREE.Matrix4().makeTranslation(-b.c[0], -b.c[1], -b.c[2]))), new THREE.Matrix4());
    const B = cutting.bodies.map(() => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), s: 1, still: 0, sleep: false }));
    const r = new THREE.Vector3(), vr = new THREE.Vector3(), im = new THREE.Vector3(), t3 = new THREE.Vector3(), dq = new THREE.Quaternion(), sc = new THREE.Vector3();
    let size = 1, age = 0, rest = 0;
    const S = {
      mesh, bodies: B, get age() { return age; },
      // whole, standing where the piece stands (its matrix), ready to come apart
      whole(m) { const p = new THREE.Vector3(), q = new THREE.Quaternion(); m.decompose(p, q, sc); size = sc.x; age = 0; B.forEach((b, i) => { const c = cutting.bodies[i].c; b.p.set(c[0], c[1], c[2]).applyMatrix4(m); b.q.copy(q); b.v.set(0, 0, 0); b.w.set(0, 0, 0); b.s = 1; b.still = 0; b.sleep = false; b.home = b.p.clone(); }); S.pose(); },
      // the blow: from where (a point), which way it drives (a direction), how hard; up, out and spin shape it
      burst(o) {
        const rnd = o.rnd || Math.random, hit = o.from, k0 = o.power || 1, mid = o.mid || hit;
        B.forEach((b, i) => {
          const h = cutting.bodies[i].h, d = t3.copy(b.p).sub(mid), l = Math.max(0.1, d.length()), k = (0.35 + 0.95 * h) * k0; d.divideScalar(l);
          b.v.copy(d).multiplyScalar((o.out === undefined ? 1.5 : o.out) * (1 + 0.6 * rnd()) * k * Math.min(1.5, 0.42 / l + 0.45)); if (o.dir) b.v.addScaledVector(o.dir, (o.drive === undefined ? 1.4 : o.drive) * (0.65 + 0.7 * rnd()) * k);
          b.v.y += (o.up === undefined ? 2.2 : o.up) * (0.65 + 0.7 * rnd()) * k * (h > 0.2 ? 1 : 0.25); b.v.x += (rnd() - 0.5) * 0.7 * k; b.v.z += (rnd() - 0.5) * 0.9 * k;
          b.w.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar((o.spin === undefined ? 15 : o.spin) * k); b.sleep = false; b.still = 0;
        });
      },
      // opened by a hair along its cracks, before it gives way (k from 0 to 1)
      open(k, mid) { B.forEach((b) => { b.p.copy(b.home).addScaledVector(t3.copy(b.home).sub(mid), 0.05 * k); }); },
      step(dt, o) {
        o = o || {}; age += dt;
        const n = Math.max(1, Math.min(14, Math.ceil(dt * 240))), h = dt / n, G = o.gravity === undefined ? 12 : o.gravity;
        rest = 0;
        for (let s = 0; s < n; s++) for (let i = 0; i < B.length; i++) {
          const b = B[i], c = cutting.bodies[i]; if (c.none) continue;
          if (o.walker) { const dx = b.p.x - o.walker.x, dz = b.p.z - o.walker.z, d = Math.hypot(dx, dz) || 1e-3, m = o.walker.r + c.reach * size * 0.9; if (d < m) { b.sleep = false; b.still = 0; b.p.x += dx / d * (m - d) * 0.05; b.p.z += dz / d * (m - d) * 0.05; const vn = (b.v.x * dx + b.v.z * dz) / d, want = Math.min(2.2, 9 * (m - d) + 0.2); if (vn < want) { b.v.x += (want - vn) * dx / d * 0.1; b.v.z += (want - vn) * dz / d * 0.1; } } }
          if (b.sleep) { rest++; continue; }
          b.v.y -= G * h;
          const I = 0.42 * c.rad * c.rad * size * size, fl = (o.floorY ? o.floorY(b.p.x, b.p.z) : 0); let touch = 0, low = 0;
          if (b.p.y - c.reach * size < fl) for (const q of c.hull) {
            r.set(q[0] * size, q[1] * size, q[2] * size).applyQuaternion(b.q); const y = b.p.y + r.y - fl; if (y > 0) continue;
            touch++; if (y < low) low = y; vr.copy(b.w).cross(r).add(b.v);
            if (vr.y < 0) { const rn = r.x * r.x + r.z * r.z, e = vr.y < -0.7 ? 0.28 : 0, jn = -(1 + e) * vr.y / (1 + rn / I); im.set(0, jn, 0); const vt = Math.hypot(vr.x, vr.z); if (vt > 1e-4) { const jt = Math.min(0.55 * jn, vt / (1 + r.lengthSq() / I)); im.x = -vr.x / vt * jt; im.z = -vr.z / vt * jt; } b.v.add(im); b.w.add(t3.copy(r).cross(im).divideScalar(I)); }
          }
          if (touch) { b.p.y -= low * 0.4; const f = Math.exp(-h * (2.2 + 1.6 * Math.max(0, age - 0.8))); b.w.multiplyScalar(f); const g = Math.exp(-h * 1.6); b.v.x *= g; b.v.z *= g; if (b.v.lengthSq() < 0.004 && b.w.lengthSq() < 0.05 && touch > 2) { if (++b.still > 30) b.sleep = true; } else b.still = 0; }
          if (o.posts) for (const q of o.posts) { const dx = b.p.x - q[0], dz = b.p.z - q[1], d = Math.hypot(dx, dz), m = q[2] + c.rad * size * 0.7; if (d < m && b.p.y < q[3] && d > 1e-4) { b.p.x += dx / d * (m - d) * 0.3; b.p.z += dz / d * (m - d) * 0.3; const vn = (b.v.x * dx + b.v.z * dz) / d; if (vn < 0) { b.v.x -= 1.3 * vn * dx / d; b.v.z -= 1.3 * vn * dz / d; } } }
          b.p.addScaledVector(b.v, h); dq.set(b.w.x * h / 2, b.w.y * h / 2, b.w.z * h / 2, 1).normalize(); b.q.premultiply(dq).normalize();
        }
        S.pose();
        return rest < B.length * n;
      },
      pose() { B.forEach((b, i) => bones[i].matrixWorld.compose(b.p, b.q, sc.setScalar(size * b.s))); mesh.skeleton.update(); },
      dispose() { mesh.skeleton.dispose(); },
    };
    return S;
  }
  return { cut, parts };
}
if (typeof module !== 'undefined') module.exports = ChacklateBreak;
