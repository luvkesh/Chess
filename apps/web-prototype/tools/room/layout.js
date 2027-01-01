'use strict';
// Runs a room's description and leaves what the other steps need: node tools/room/layout.js ROOM WORK SIZE
//   tris.f32, verts.f32, mats.f32, lights.f32, cuts.txt    for the light baker (bake.cpp)
//   room.json, room.bin                                     for the pack writer (write.py)
// SIZE is the light picture's side: every chart gets its place in it here.
const fs = require('fs'), path = require('path');
const [,, id, work, size] = process.argv, S = +size, PAD = 3;
fs.mkdirSync(work, { recursive: true });
const L = require('./shapes.js'); L.work = path.resolve(work);
const room = require(path.join(__dirname, 'rooms', id + '.js')), ch = L.charts;

// small meshes of one material need not be split by the side of the room they stand on, nor those the
// room names in `whole`: every mesh more is one more thing to draw. The sides it names in `apart` stay
// on their own all the same: they step aside when the eye is behind them.
const own = (g) => ((room.apart || []).includes(g.side) ? g.side : '');
const few = {}; for (const g of Object.values(L.groups)) { const k = [g.mat, g.mode, g.part, own(g)].join('|'); (few[k] = few[k] || []).push(g); }
const groups = [];
for (const list of Object.values(few)) {
  const tris = list.reduce((s, g) => s + g.idx.length / 3, 0);
  if (list.length === 1 || (tris > (room.split || 2500) && !(room.whole || []).includes(list[0].mat))) { groups.push(...list); continue; }
  const g = list[0], b = {}; g.side = own(g);
  for (const h of list.slice(1)) { const n = g.pos.length / 3; b[h.side] = n; for (const k of ['pos', 'nor', 'uv', 'uv2', 'tint', 'shade', 'chartOf']) for (const x of h[k]) g[k].push(x); for (const i of h.idx) g.idx.push(i + n); for (const c of ch) if (c.g === h) { c.g = g; c.b += n; } }
  groups.push(g);
}

// the light picture: the tallest charts first, each as low as it will go
function place(s, put) {
  const it = ch.map((c, i) => { let w = Math.ceil(c.w * c.k * s) + 1 + PAD * 2, h = Math.ceil(c.h * c.k * s) + 1 + PAD * 2; const rot = h > w; if (rot) [w, h] = [h, w]; return { i, w, h, rot }; }).sort((a, b) => b.h - a.h || b.w - a.w);
  let sky = [{ x: 0, y: 0, w: S }];
  for (const r of it) {
    if (r.w > S || r.h > S) return false;
    let best = null;
    for (let k = 0; k < sky.length; k++) { const x = sky[k].x; if (x + r.w > S) break; let y = 0, rem = r.w, j = k; while (rem > 0) { y = Math.max(y, sky[j].y); rem -= sky[j].w; j++; } if (y + r.h <= S && (!best || y + r.h < best.top)) best = { x, y, top: y + r.h }; }
    if (!best) return false;
    r.x = best.x; r.y = best.y; const ns = [];
    for (const g of sky) { const a = g.x, b = g.x + g.w; if (b <= r.x || a >= r.x + r.w) { ns.push(g); continue; } if (a < r.x) ns.push({ x: a, y: g.y, w: r.x - a }); if (b > r.x + r.w) ns.push({ x: r.x + r.w, y: g.y, w: b - r.x - r.w }); }
    ns.push({ x: r.x, y: best.top, w: r.w }); sky = ns.sort((a, b) => a.x - b.x);
  }
  if (put) it.forEach(put);
  return true;
}
let lo = 0.5, hi = 120; for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (place(m)) lo = m; else hi = m; }
let used = 0; const uses = {};
place(lo, (r) => {
  const c = ch[r.i], g = c.g; used += r.w * r.h; uses[g.mat] = (uses[g.mat] || 0) + r.w * r.h;
  for (let i = 0; i < c.n; i++) { let u = c.uv2[i * 2] * c.k * lo + 0.5, v = c.uv2[i * 2 + 1] * c.k * lo + 0.5; if (r.rot) [u, v] = [v, u]; g.uv2[(c.b + i) * 2] = (r.x + PAD + u) / S; g.uv2[(c.b + i) * 2 + 1] = (r.y + PAD + v) / S; }
});

const names = Object.keys(L.MATS), cuts = [], mats = [];
for (const n of names) { const m = L.MATS[n]; let c = -1; if (m.cut) { c = cuts.indexOf(m.cut); if (c < 0) c = cuts.push(m.cut) - 1; } mats.push(...m.albedo, c); }
const w32 = (f, a) => fs.writeFileSync(path.join(work, f), Buffer.from(new Float32Array(a).buffer));
w32('mats.f32', mats); w32('lights.f32', room.lights.flatMap((l) => [...l, 0].slice(0, 15))); fs.writeFileSync(path.join(work, 'cuts.txt'), cuts.map((c) => c + '\n').join('')); { const g = path.join(work, 'gel.f32'); if (room.gel) fs.copyFileSync(room.gel, g); else fs.rmSync(g, { force: true }); }

// What moves in the game throws no shadow on what stands still: marked here, and which corners are its own.
const wanders = new Set((room.pack.moves || []).map((w) => w.part)); { let v = 0, s = ''; for (const g of groups) { const n = g.pos.length / 3; if (g.part && wanders.has(g.part)) s += `${v} ${n}\n`; v += n; } fs.writeFileSync(path.join(work, 'moving.txt'), s); }
const nt = groups.reduce((s, g) => s + g.idx.length / 3, 0), T = new Float32Array(nt * 36), VT = []; let q = 0;
for (const g of groups) {
  const map = g.mode === 'map', m = L.MATS[g.mat], mi = names.indexOf(g.mat), fl = (map ? 1 : 0) | (m.clear ? 2 : 0) | (m.cut ? 4 : 0) | (m.sheet ? 8 : 0) | (g.part && wanders.has(g.part) ? 16 : 0);
  for (let i = 0; i < g.idx.length; i += 3) {
    for (let j = 0; j < 3; j++) { const v = g.idx[i + j]; for (let k = 0; k < 3; k++) { T[q + j * 3 + k] = g.pos[v * 3 + k]; T[q + 9 + j * 3 + k] = g.nor[v * 3 + k]; T[q + 33 + k] += g.tint[v * 3 + k] / 3; } for (let k = 0; k < 2; k++) { T[q + 18 + j * 2 + k] = map ? g.uv2[v * 2 + k] : 0; T[q + 24 + j * 2 + k] = g.uv[v * 2 + k]; } }
    T[q + 30] = mi; T[q + 31] = fl; T[q + 32] = g.chartOf[i / 3]; q += 36;
  }
}
fs.writeFileSync(path.join(work, 'tris.f32'), Buffer.from(T.buffer));

// The light kept at a corner is gathered from six spots on the faces that meet there, a little way in: right
// in the crease between two things it is dark, and that darkness would spread over the whole of a long face.
const SPOTS = [[0.05, 0.05], [0.30, 0.04], [0.04, 0.30], [0.17, 0.17], [0.13, 0.02], [0.02, 0.13]], REACH = 0.35;
function around(g) {
  const n = g.pos.length / 3, first = new Int32Array(n).fill(-1), next = new Int32Array(g.idx.length).fill(-1), P = g.pos;
  for (let k = g.idx.length - 1; k >= 0; k--) { next[k] = first[g.idx[k]]; first[g.idx[k]] = k; }
  for (let i = 0; i < n; i++) {
    for (const a of [P, g.nor]) VT.push(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
    let k = first[i];
    for (const [a, b] of SPOTS) {
      if (k < 0) { VT.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); continue; }
      const f = k - k % 3, q = g.idx[f + (k - f + 1) % 3], r = g.idx[f + (k - f + 2) % 3], s = [a, b].map((x, j) => { const o = j ? r : q; return Math.min(x, REACH / Math.max(1e-6, Math.hypot(P[o * 3] - P[i * 3], P[o * 3 + 1] - P[i * 3 + 1], P[o * 3 + 2] - P[i * 3 + 2]))); });
      for (let c = 0; c < 3; c++) VT.push(P[i * 3 + c] + (P[q * 3 + c] - P[i * 3 + c]) * s[0] + (P[r * 3 + c] - P[i * 3 + c]) * s[1]);
      k = next[k] < 0 ? first[i] : next[k];
    }
  }
}
const head = [], blobs = []; let off = 0, vo = 0; const push = (A) => { const b = Buffer.from(A.buffer); blobs.push(b); const o = off; off += b.length; return o; };
for (const g of groups) {
  if (L.MATS[g.mat].ghost) continue;       // stands in for something the game draws itself
  const n = g.pos.length / 3, F = (a) => push(new Float32Array(a)), at = room.pivots && room.pivots[g.part], e = { mat: g.mat, mode: g.mode, part: g.part, zone: L.MATS[g.mat].zone || '', n, ni: g.idx.length, pos: F(at ? g.pos.map((x, i) => x - at[i % 3]) : g.pos), nor: F(g.nor), uv: F(g.uv), tint: F(g.tint), idx: push(new Uint32Array(g.idx)) };
  if (g.side) e.side = g.side;
  if (g.shade.some((x) => x !== 1)) e.shade = F(g.shade);
  if (at) { e.pivot = at; e.zone = 'pivot ' + g.part; }   // modelled in its place, kept about the point it turns on
  if (g.mode === 'map') e.uv2 = F(g.uv2); else { e.v0 = vo; vo += n; around(g); }
  head.push(e);
}
w32('verts.f32', VT); fs.writeFileSync(path.join(work, 'room.bin'), Buffer.concat(blobs));
fs.writeFileSync(path.join(work, 'room.json'), JSON.stringify(Object.assign({ id, size: S, groups: head }, room.pack)));

const by = {}, sd = {}; for (const g of groups) { if (L.MATS[g.mat].ghost) continue; const t = g.idx.length / 3; by[g.mat] = (by[g.mat] || 0) + t; const s = g.part || g.side || 'all'; sd[s] = (sd[s] || 0) + t; }
const list = (o, d) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + (d ? (v / d * 100).toFixed(1) + '%' : Math.round(v))).join(', ');
console.log(`${Object.values(by).reduce((a, b) => a + b, 0)} triangles in ${head.length} meshes, ${vo} corners with their own light, ${ch.length} charts at ${lo.toFixed(1)} texels a unit (${(100 * used / S / S).toFixed(0)}% of the picture used)`);
console.log('triangles: ' + list(by)); console.log('by side or part: ' + list(sd)); if (process.env.CHARTS) console.log('light picture: ' + list(uses, S * S));
