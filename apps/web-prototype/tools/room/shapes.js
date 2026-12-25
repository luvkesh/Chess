'use strict';
// Shapes for finished rooms: flat and curved patches, mouldings with running ornament, turned parts, and
// parts modelled in Blender. Everything lands in `groups`, one mesh for each material and side of the
// room. A shape's light is kept in the room's light picture, where it gets a chart, or at its corners.
const fs = require('fs'), path = require('path'), vm = require('vm');
const APP = path.resolve(__dirname, '../..') + '/';
global.window = global; global.self = global;
vm.runInThisContext(fs.readFileSync(APP + 'vendor/three.bundle.js', 'utf8'));
const K = require(APP + 'src/kit3d.js')(THREE);
const TAU = Math.PI * 2;
const add3 = (a, b, s) => { s = s === undefined ? 1 : s; return [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nrm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---- materials, meshes and charts -----------------------------------------------------------------
const MATS = {};      // name -> { albedo (linear: what the light baker sees), cut (file of its cut-out), clear (casts nothing), sheet (a single skin, seen from both sides) }
const groups = {};
const charts = [];
const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };   // linear
const mat = (name, albedo, o) => { MATS[name] = Object.assign({ albedo: typeof albedo === 'string' ? hex(albedo) : albedo }, o || {}); return name; };
let partName = '', sideOf = () => '';
const part = (n) => { partName = n || ''; };          // what follows moves, or is hidden, by itself
const sides = (fn) => { sideOf = fn; };                // (x, y, z) -> the side of the room, so that what is behind the eye is not drawn
function group(m, mode, side) {
  const k = [m, mode, partName, side].join('|');
  return groups[k] || (groups[k] = { mat: m, mode, part: partName, side, pos: [], nor: [], uv: [], uv2: [], idx: [], tint: [], shade: [], chartOf: [] });
}
// pos, nor, uv: flat lists. chart: { w, h, uv2 (flat, in units), k (how finely) }, or null for light kept at
// the corners. o: tint (one colour or one a corner), shade (one a corner), side
// WHERE=1 node layout.js ...: which lines of the room's own file make how many triangles, the costliest first
const WHERE = process.env.WHERE ? {} : null; if (WHERE) { Error.stackTraceLimit = 40; process.on('exit', () => { for (const [k, n] of Object.entries(WHERE).sort((a, b) => b[1] - a[1]).slice(0, +process.env.WHERE > 1 ? +process.env.WHERE : 40)) console.log(String(n).padStart(7), k); }); }
function mesh(m, pos, nor, uv, idx, chart, o) {
  o = o || {}; const n = pos.length / 3; if (!n || !idx.length) return;
  if (WHERE) { const at = new Error().stack.split('\n').map((s) => (s.match(/rooms\/\w+\.js:(\d+)/) || [])[1]).filter(Boolean), k = `line ${at.join(' < ')}  ${m}`; WHERE[k] = (WHERE[k] || 0) + idx.length / 3; }
  if (!MATS[m]) throw new Error('no material ' + m);
  let c = [0, 0, 0]; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) c[j] += pos[i * 3 + j] / n;
  const g = group(m, chart ? 'map' : 'vert', partName ? '' : o.side || sideOf(...c)), b = g.pos.length / 3; let ci = -1;
  if (chart) { ci = charts.length; charts.push({ w: Math.max(chart.w, 0.02), h: Math.max(chart.h, 0.02), k: chart.k || 1, g, b, n, uv2: chart.uv2 }); }
  for (let i = 0; i < n * 3; i++) { g.pos.push(pos[i]); g.nor.push(nor[i]); }
  for (let i = 0; i < n * 2; i++) { g.uv.push(uv[i]); g.uv2.push(0); }
  const t = o.tint || [1, 1, 1], every = n > 1 && t.length === n * 3;
  for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) g.tint.push(t[every ? i * 3 + j : j]); g.shade.push(o.shade ? o.shade[i] : 1); }
  for (let i = 0; i < idx.length; i += 3) {
    const x = idx[i] * 3, y = idx[i + 1] * 3, z = idx[i + 2] * 3;
    const ax = pos[y] - pos[x], ay = pos[y + 1] - pos[x + 1], az = pos[y + 2] - pos[x + 2], bx = pos[z] - pos[x], by = pos[z + 1] - pos[x + 1], bz = pos[z + 2] - pos[x + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; if (Math.hypot(nx, ny, nz) < 1e-12) continue;
    const s = nx * (nor[x] + nor[y] + nor[z]) + ny * (nor[x + 1] + nor[y + 1] + nor[z + 1]) + nz * (nor[x + 2] + nor[y + 2] + nor[z + 2]);
    if (s < 0) g.idx.push(b + x / 3, b + z / 3, b + y / 3); else g.idx.push(b + x / 3, b + y / 3, b + z / 3);
    g.chartOf.push(ci);
  }
}
const xf = (x, y, z, ry, s, rx, rz) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s || 1, s || 1, s || 1));
// a three.js geometry, its light kept at the corners. o: tint, uvk (scales the picture), or a colour
function geo(m, g, mx, o, uvk) {
  o = Array.isArray(o) ? { tint: o, uvk } : o || {}; if (mx) g = g.clone().applyMatrix4(mx);
  const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, uv = [], k = o.uvk || 1, at = o.uv || [0, 0];
  for (let i = 0; i < P.count; i++) uv.push(U ? at[0] + U.getX(i) * k : at[0], U ? at[1] + U.getY(i) * k : at[1]);
  mesh(m, P.array, N.array, uv, g.index ? g.index.array : Array.from({ length: P.count }, (_, i) => i), null, o);
}

// ---- parts modelled in Blender (parts/*.py, saved by parts.py) --------------------------------------
const FILES = {};
function readPart(file) {
  if (FILES[file]) return FILES[file];
  const b = fs.readFileSync(file), hl = b.readUInt32LE(4), head = JSON.parse(b.subarray(8, 8 + hl)), base = 8 + hl;
  const take = (a, T) => { const [o, n] = a, u = new Uint8Array(n * 4); u.set(b.subarray(base + o, base + o + n * 4)); return new T(u.buffer); };
  return (FILES[file] = head.groups.map((g) => ({ mat: g.mat, pos: take(g.pos, Float32Array), nor: take(g.nor, Float32Array), uv: take(g.uv, Float32Array), idx: take(g.idx, Uint32Array), tint: g.tint && take(g.tint, Float32Array), shade: g.shade && take(g.shade, Float32Array) })));
}
// o: mats (other names for its materials), tint, only / skip (materials), side
function use(file, mx, o) {
  o = o || {}; mx = mx || new THREE.Matrix4(); const nm = new THREE.Matrix3().getNormalMatrix(mx), v = new THREE.Vector3();
  for (const g of readPart(file)) {
    if ((o.only && !o.only.includes(g.mat)) || (o.skip && o.skip.includes(g.mat))) continue;
    const n = g.pos.length / 3, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { v.fromArray(g.pos, i * 3).applyMatrix4(mx).toArray(pos, i * 3); v.fromArray(g.nor, i * 3).applyMatrix3(nm).normalize().toArray(nor, i * 3); }
    let tint = g.tint; const by = o.tint && (Array.isArray(o.tint) ? o.tint : o.tint[g.mat]);
    if (by) { const t = tint || new Float32Array(n * 3).fill(1); tint = Array.from(t, (x, i) => x * by[i % 3]); }
    const uv = o.shift ? Array.from(g.uv, (x, i) => x + (i % 2 ? -o.shift[1] : o.shift[0]) / 4) : g.uv;      // shift: so many fields to the right and down on a sheet of four by four, for a part to be of another stuff
    mesh((o.mats && o.mats[g.mat]) || g.mat, pos, nor, uv, g.idx, null, { tint, shade: g.shade, side: o.side });
  }
}

// ---- patches --------------------------------------------------------------------------------------
// a curved sheet: fn(s, t) -> point; one chart, w by h units (o.at(s, t): a place in it, where s and t alone would shear it)
function sheet(m, fn, nu, nv, w, h, o) {
  o = o || {}; const pos = [], nor = [], uv = [], uv2 = [], idx = [], e = 1e-3, tile = o.tile || 4;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const s = i / nu, t = j / nv; pos.push(...fn(s, t));
    const a = add3(fn(Math.min(1, s + e), t), fn(Math.max(0, s - e), t), -1), b = add3(fn(s, Math.min(1, t + e)), fn(s, Math.max(0, t - e)), -1);
    let n = nrm(cross(a, b)); if (o.flip) n = n.map((x) => -x); nor.push(...n);
    const U = (o.u0 || 0) + s * w / tile, V = (o.v0 || 0) + t * h / tile; if (o.uv) uv.push(...o.uv(s, t)); else if (o.rot) uv.push(V, U); else uv.push(U, V);
    uv2.push(...(o.at ? o.at(s, t) : [s * w, t * h]));
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  mesh(m, pos, nor, uv, idx, o.vert ? null : { w, h, uv2, k: o.k }, o);
}
// a flat rectangle: corner o, unit vectors u and v
const plane = (m, o, u, v, w, h, opt) => sheet(m, (s, t) => add3(add3(o, u, s * w), v, t * h), (opt && opt.nu) || 1, (opt && opt.nv) || 1, w, h, opt);
// a flat outline (THREE.Shape, with holes) placed on o, u, v
function flat(m, shape, o, u, v, opt) {
  opt = opt || {}; const g = new THREE.ShapeGeometry(shape, opt.seg || 24), P = g.attributes.position, tile = opt.tile || 4; let n = nrm(cross(u, v)); if (opt.flip) n = n.map((q) => -q);
  g.computeBoundingBox(); const b = g.boundingBox, pos = [], nor = [], uv = [], uv2 = [];
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); pos.push(...add3(add3(o, u, x), v, y)); nor.push(...n); uv.push(...(opt.uv ? opt.uv(x, y) : opt.rot ? [y / tile, x / tile] : [x / tile, y / tile])); uv2.push(x - b.min.x, y - b.min.y); }
  mesh(m, pos, nor, uv, Array.from(g.index.array), opt.vert ? null : { w: b.max.x - b.min.x, h: b.max.y - b.min.y, uv2, k: opt.k }, opt);
}
const outline = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };

// ---- mouldings ------------------------------------------------------------------------------------
// A moulding's outline: points [out, up], with curves. band('egg') says that what follows carries that
// running ornament from the room's sheet of trims, until band().
class Pf {
  constructor(a, b) { this.p = [[a, b]]; this.b = []; this.now = ''; }
  add(q) { this.p.push(q); this.b.push(this.now); return this; }
  band(n) { this.now = n || ''; return this; }
  l(a, b) { return this.add([a, b]); }
  // an arc to (a, b): bulge > 0 swells to the right of travel
  c(a, b, bulge, n) {
    const [x0, y0] = this.p[this.p.length - 1], dx = a - x0, dy = b - y0, L = Math.hypot(dx, dy); if (Math.abs(bulge) < 1e-3 || !L) return this.l(a, b);
    n = n || 6; const s = bulge * L, sg = Math.sign(s), R = (L * L / 4 + s * s) / (2 * Math.abs(s)), cx = (x0 + a) / 2 + dy / L * (s - sg * R), cy = (y0 + b) / 2 - dx / L * (s - sg * R), a0 = Math.atan2(y0 - cy, x0 - cx);
    let d = Math.atan2(b - cy, a - cx) - a0; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; if (Math.abs(s) > L / 2) d = d > 0 ? d - TAU : d + TAU;
    for (let i = 1; i < n; i++) { const q = a0 + d * i / n; this.add([cx + Math.cos(q) * R, cy + Math.sin(q) * R]); }
    return this.add([a, b]);
  }
  // a smooth line through these points, n steps from one to the next
  thru(list, n) {
    const q = [this.p[this.p.length - 1], ...list], at = (i) => q[Math.max(0, Math.min(q.length - 1, i))]; n = n || 4;
    for (let i = 0; i < q.length - 1; i++) for (let k = 1; k <= n; k++) { const t = k / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; this.add([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
    return this;
  }
  // an S: out, then in
  s(a, b, k, n) { const [x0, y0] = this.p[this.p.length - 1]; return this.c((x0 + a) / 2, (y0 + b) / 2, k, n || 4).c(a, b, -k, n || 4); }
}
const pf = (a, b) => new Pf(a, b);
let TRIM = null;       // { w: units the sheet is wide, bands: { name: { v0, v1, h, m (one motif's length), n (motifs across) } } }
const trims = (t) => { TRIM = typeof t === 'string' ? JSON.parse(fs.readFileSync(t, 'utf8')) : t; };   // a file, or the sheet itself
// rows of { a, b, na, nb, d (along the outline), band, v (0..1 through its band), h (its band's height) };
// a crease, and the edge of a band, has two
function profRows(P) {
  const p = P.p || P, B = P.b || [], seg = [], out = []; let d = 0;
  for (let i = 0; i < p.length - 1; i++) { const dx = p[i + 1][0] - p[i][0], dy = p[i + 1][1] - p[i][1], L = Math.hypot(dx, dy) || 1e-9; seg.push([dy / L, -dx / L, L]); }
  for (let i = 0; i < p.length; i++) {
    const A = seg[i - 1], C = seg[i]; if (i) d += A[2];
    const soft = A && C && A[0] * C[0] + A[1] * C[1] > 0.77, l = soft ? Math.hypot(A[0] + C[0], A[1] + C[1]) : 1, avg = soft && [(A[0] + C[0]) / l, (A[1] + C[1]) / l], x = p[i][0], y = p[i][1];
    if (soft && (B[i - 1] || '') === (B[i] || '')) { out.push({ a: x, b: y, na: avg[0], nb: avg[1], d, band: B[i] || '' }); continue; }
    if (A) { const n = avg || A; out.push({ a: x, b: y, na: n[0], nb: n[1], d, band: B[i - 1] || '', end: true }); }
    if (C) { const n = avg || C; out.push({ a: x, b: y, na: n[0], nb: n[1], d, band: B[i] || '' }); }
  }
  for (let i = 0; i < out.length;) { let j = i; while (!out[j].end && j < out.length - 1) j++; for (let k = i; k <= j; k++) { out[k].h = out[j].d - out[i].d; out[k].v = out[k].h ? (out[k].d - out[i].d) / out[k].h : 0; } i = j + 1; }
  out.len = d; return out;
}
// where a spot of a moulding lies on the sheet of trims: a whole number of motifs over the run's length L
function trimUV(r, s, L) {
  const B = TRIM.bands[r.band || 'plain']; if (!B) throw new Error('no trim ' + r.band);
  const v = B.v0 + (B.v1 - B.v0) * (r.band ? r.v : Math.min(1, r.v * r.h / B.h));
  return [r.band ? s / L * Math.max(1, Math.round(L / (B.m * r.h / B.h))) / B.n : s / TRIM.w, v];
}
// Runs a moulding along a path lying in the plane (O, U, V) with normal N. The outline's `a` goes to the
// left of travel and its `b` along N; its outer side is the right-hand side of its own travel, so trace it
// from the bottom up with the open side towards +a.
// o: smooth (a curve: soft from piece to piece, `step` pieces a chart), vert (light at the corners, one at
// least every `every` units), sheet (picture coordinates on the sheet of trims), uv (how far along, row) ->
// picture coordinates, tile, rot, k, tint
function sweep(m, pts, closed, P, pl, o) {
  o = o || {}; const { O, U, V, N } = pl, rows = profRows(P), n = pts.length, segs = closed ? n : n - 1, tile = o.tile || 4, onSheet = o.sheet || rows.some((r) => r.band);
  const dir = []; let total = 0; for (let i = 0; i < segs; i++) { const a = pts[i], b = pts[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); dir.push([(b[0] - a[0]) / L, (b[1] - a[1]) / L, L]); total += L; }
  const left = (d) => [-d[1], d[0]];
  const miter = (i) => { const A = dir[closed ? (i - 1 + segs) % segs : i - 1], B = dir[closed ? i % segs : i], a = A && left(A), b = B && left(B); if (!a) return b; if (!b) return a; const k = 1 + a[0] * b[0] + a[1] * b[1]; return [(a[0] + b[0]) / k, (a[1] + b[1]) / k]; };
  const at = (x, y, z) => add3(add3(add3(O, U, x), V, y), N, z); let run0 = o.u0 || 0, gone = 0;
  const put = (i0, i1) => {
    const pos = [], nor = [], uv = [], uv2 = [], idx = [], R = rows.length, cols = []; let L0 = 0;
    for (let i = i0; i <= i1; i++) {
      cols.push({ p: pts[i % n], mi: miter(i), s: L0, d: o.smooth ? nrm([...miter(i), 0]) : [...left(dir[i0 % segs]), 0] });
      if (i < i1) { const L = dir[i % segs][2], cut = o.vert && !o.smooth ? Math.ceil(L / (o.every || 2.5)) : 1; for (let k = 1; k < cut; k++) { const t = k / cut, A = pts[i % n], B = pts[(i + 1) % n], a = miter(i), b = miter(i + 1); cols.push({ p: [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], mi: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], s: L0 + L * t, d: cols[cols.length - 1].d }); } L0 += L; }
    }
    for (const c of cols) for (const r of rows) {
      pos.push(...at(c.p[0] + c.mi[0] * r.a, c.p[1] + c.mi[1] * r.a, r.b)); nor.push(...nrm([0, 1, 2].map((j) => (U[j] * c.d[0] + V[j] * c.d[1]) * r.na + N[j] * r.nb)));
      // motifs stand upright on their run and are cut at its corners: past a corner the outline runs on, or stops short
      const on = o.smooth ? 0 : (c.mi[0] * dir[i0 % segs][0] + c.mi[1] * dir[i0 % segs][1]) * r.a, run = run0 + gone + c.s + on; uv.push(...(o.uv ? o.uv(run, r) : onSheet ? (o.smooth ? trimUV(r, gone + c.s, total) : trimUV(r, c.s + on, L0)) : o.rot ? [r.d / tile, run / tile] : [run / tile, r.d / tile])); uv2.push(c.s, r.d);
    }
    for (let c = 0; c < cols.length - 1; c++) for (let r = 0; r < R - 1; r++) { if (rows[r].end) continue; const a = c * R + r, b = a + 1, e = a + R, f = e + 1; idx.push(a, b, e, b, f, e); }
    gone += L0; mesh(m, pos, nor, uv, idx, o.vert ? null : { w: L0, h: rows.len, uv2, k: o.k }, o);
  };
  if (o.smooth) { const step = o.step || n; for (let i = 0; i < segs; i += step) put(i, Math.min(segs, i + step)); } else for (let i = 0; i < segs; i++) put(i, i + 1);
}
// A turned part. The outline's points are [radius, height], traced from the bottom up the outer side (and
// down the inner side of a bowl); each band carries a whole number of motifs round.
// o: arc [from, to], uv (round 0..1, row) -> picture coordinates, tint, side
function turn(m, P, n, mx, o) {
  o = o || {}; const rows = profRows(P), R = rows.length, [a0, a1] = o.arc || [0, TAU], pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i < R;) { let j = i, s = 0; while (!rows[j].end && j < R - 1) j++; for (let k = i; k <= j; k++) s += rows[k].a; for (let k = i; k <= j; k++) rows[k].L = Math.max(0.04, s / (j - i + 1)) * (a1 - a0); i = j + 1; }
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = a0 + (a1 - a0) * t, c = Math.cos(a), s = Math.sin(a);
    for (const r of rows) { pos.push(c * r.a, r.b, s * r.a); nor.push(c * r.na, r.nb, s * r.na); uv.push(...(o.uv ? o.uv(t, r) : trimUV(r, t * r.L, r.L))); }
  }
  for (let i = 0; i < n; i++) for (let r = 0; r < R - 1; r++) { if (rows[r].end) continue; const a = i * R + r, b = a + 1, e = a + R, f = e + 1; if (rows[r].a > 1e-6) idx.push(a, b, e); if (rows[r + 1].a > 1e-6) idx.push(b, f, e); }
  put(m, pos, nor, uv, idx, mx, o);
}
// A fluted shaft standing on the foot of the matrix mx, h high, n flutes round it, rad(t) its radius up the way.
// o: depth (of the radius), fillet (the flat between two flutes, a share of the pair; 0: they meet in an edge),
//    arc [from, to], seg corners to a flute, nv rings, tile, uv (round 0..1, up 0..1), tint, side
function fluted(m, mx, h, n, rad, o) {
  o = Object.assign({ depth: 0.055, fillet: 0, arc: [0, TAU], seg: 4, nv: 6, tile: 4, u0: 0 }, o); const c = o.seg + (o.fillet ? 1 : 0), v = new THREE.Vector3(), one = TAU * rad(0) / n * (o.arc[1] - o.arc[0]) / TAU;
  sheet(m, (s, t) => {
    const q = s * n * c, k = Math.min(n, Math.floor(q / c + 1e-9)), j = q - k * c, w = o.fillet ? Math.max(0, j - 1) / o.seg : j / o.seg, a = o.fillet ? (j < 1 ? j * o.fillet : o.fillet + (1 - o.fillet) * w) : w, e = 1 - (2 * w - 1) ** 2;
    const dip = o.fillet ? (j < 1 ? 0 : Math.sqrt(Math.max(0, e))) : e, A = -(o.arc[0] + (o.arc[1] - o.arc[0]) * (k + a) / n), r = rad(t) * (1 - o.depth * dip); return v.set(Math.cos(A) * r, h * t, Math.sin(A) * r).applyMatrix4(mx).toArray();
  }, n * c, o.nv, one * n, h, Object.assign({ vert: true, uv: (s, t) => [o.u0 + s * n * one / o.tile, o.u0 + t * h / o.tile] }, o));
}
// raw lists under a matrix, their light kept at the corners
function put(m, pos, nor, uv, idx, mx, o) {
  if (mx) { const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(mx); for (let i = 0; i < pos.length; i += 3) { v.fromArray(pos, i).applyMatrix4(mx).toArray(pos, i); v.fromArray(nor, i).applyMatrix3(nm).normalize().toArray(nor, i); } }
  mesh(m, pos, nor, uv, idx, null, o);
}
const FLOORP = (y) => ({ O: [0, y, 0], U: [1, 0, 0], V: [0, 0, 1], N: [0, 1, 0] });   // a path given as (x, z)
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const circle = (r, n, a0) => Array.from({ length: n }, (_, i) => { const a = (a0 || 0) + i / n * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; });
// an arched outline, open side down: from bottom left, up, over, and down
function arch(w, h, rise, n) { const p = [[-w / 2, 0], [-w / 2, h - rise]]; for (let i = 1; i < n; i++) { const a = Math.PI - i / n * Math.PI; p.push([Math.cos(a) * w / 2, h - rise + Math.sin(a) * rise]); } p.push([w / 2, h - rise], [w / 2, 0]); return p; }

// ---- solids ---------------------------------------------------------------------------------------
// a box with softened edges, its light kept at the corners
function box(m, w, h, d, mx, o) { o = o || {}; const r = o.r === undefined ? Math.min(w, h, d) * 0.12 : o.r; geo(m, r > 0 ? new THREE.RoundedBoxGeometry(w, h, d, o.seg || 1, r) : new THREE.BoxGeometry(w, h, d, o.nx || 1, o.ny || 1, o.nz || 1), mx, o); }
// a small box with bevelled edges that shade as if rounded: 44 triangles. o: r (the bevel), uv [u, v] (one
// spot of the picture, or worked out from where on its side a corner lies) or tile (units a picture), rot, tint
function block(m, w, h, d, mx, o) {
  o = o || {}; const r = o.r === undefined ? Math.min(w, h, d) * 0.12 : o.r, H = [w / 2, h / 2, d / 2], pos = [], nor = [], uv = [], idx = [], at = {}, tile = o.tile || 4;
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3, b = pos.length / 3;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = [0, 0, 0], n = [0, 0, 0]; p[ax] = s * H[ax]; p[u] = i * (H[u] - r); p[v] = j * (H[v] - r); n[ax] = s; const q = [0, 0, 0]; q[ax] = s; q[u] = i; q[v] = j; at[ax + '|' + q.join()] = pos.length / 3;
      pos.push(...p); nor.push(...n); const U = ax === 0 ? [p[2], p[1]] : ax === 1 ? [p[0], p[2]] : [p[0], p[1]]; uv.push(...(typeof o.uv === 'function' ? o.uv(...U) : o.uv || (o.rot ? [U[1] / tile, U[0] / tile] : [U[0] / tile, U[1] / tile])));
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  if (r > 0) {
    const c = (ax, q) => at[ax + '|' + q.join()];
    for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, v = (ax + 2) % 3; for (const i of [-1, 1]) for (const j of [-1, 1]) { const q = [0, 0, 0], z = [0, 0, 0]; q[ax] = -1; q[u] = i; q[v] = j; z[ax] = 1; z[u] = i; z[v] = j; idx.push(c(u, q), c(u, z), c(v, q), c(v, q), c(u, z), c(v, z)); } }
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) { const q = [i, j, k]; idx.push(c(0, q), c(1, q), c(2, q)); }
  }
  put(m, pos, nor, uv, idx, mx, o);
}
// a big box, each side with its own chart. skip: letters of f(ront) b(ack) l r t(op) u(nderside)
function cbox(m, w, h, d, c, o) {
  const [x, y, z] = c, a = w / 2, b = h / 2, e = d / 2; o = o || {}; const S = o.skip || '', put = (f, ...q) => { if (!S.includes(f)) plane(m, ...q, o); };
  put('f', [x - a, y - b, z + e], [1, 0, 0], [0, 1, 0], w, h); put('b', [x + a, y - b, z - e], [-1, 0, 0], [0, 1, 0], w, h); put('r', [x + a, y - b, z + e], [0, 0, -1], [0, 1, 0], d, h);
  put('l', [x - a, y - b, z - e], [0, 0, 1], [0, 1, 0], d, h); put('t', [x - a, y + b, z + e], [1, 0, 0], [0, 0, -1], w, d); put('u', [x - a, y - b, z - e], [1, 0, 0], [0, 0, 1], w, d);
}
// a turned part, traced with kit3d's profiles
function lathe(m, P, segs, mx, o) { o = o || {}; const D = K.DETAIL, old = D.along; D.along = (o.along || 0.12) * 0.72; const g = K.revolve(P(K.profile(0, 0)), { segs: Math.max(8, Math.round(segs * 0.82)), mod: o.mod }); D.along = old; geo(m, g, mx, o); }

module.exports = { THREE, K, TAU, V3: THREE.Vector3, add3, cross, dot, nrm, smooth, rng, MATS, groups, charts, hex, mat, part, inPart: () => partName, sides, mesh, geo, xf, use, readPart, sheet, plane, flat, outline, pf, Pf, profRows, trims, trimUV, sweep, turn, fluted, put, FLOORP, rect, circle, arch, box, block, cbox, lathe };
