// The light baker: follows paths of light through a room (or a landscape under a sky) and keeps, for
// every texel of its light picture and every corner that has no place in it, how much light arrives,
// the direction most of it comes from, and how much of it is the fire's.
//   bake WORK SIZE PATHS CORNERPATHS [BOUNCES]
// WORK holds what layout.js left:
//   tris.f32    36 numbers a triangle: 3 corners, 3 normals, 3 places in the light picture, 3 picture
//               coordinates (for cut-outs), material, flags (1 has a place, 2 casts nothing, 4 cut out,
//               8 a single sheet, seen from both sides), chart, colour
//   mats.f32    4 a material: the share of red, green and blue it gives back, its cut-out (-1: none)
//   lights.f32  15 a light: type, place (or direction), size, colour, two edges, whether it is a fire
//               0 a glowing ball, 1 a glowing rectangle, 2 the sun or moon
//   verts.f32   24 a corner: place, normal, and six spots round it that its light is gathered from
//   cuts.txt    one file a line: width, height (two u32) and a byte a texel, 0 where there is nothing
//   sky.f32     optional: width, height, then that many colours, the whole sky from the zenith down,
//               north (-z) in the middle
//   gel.f32     optional, windows of coloured glass one after another: width, height, a corner, the two edges from
//               it, then that many colours, rows from that corner on: what passes one takes its colour
// and gets lm.f32, lmdir.f32 (SIZE x SIZE x 4) and verts_out.f32 (8 a corner: light, direction, the
// fire's share, how near the nearest thing is).
#include "trace.h"
#include <fstream>
#include <unordered_map>

struct Full { V n[3]; float luv[6], uv[6]; int mat, flags, chart; V tint; };
static vector<Full> F; static vector<V> P;
struct Mat { V c; int cut; };
static vector<Mat> M;
struct Cut { uint32_t w, h; vector<unsigned char> a; };
static vector<Cut> CUTS;
struct Light { int type; V p; float r; V L, e1, e2, n; float area; bool fire; };
static vector<Light> LI;
static Tree tree;
static int SW = 0, SH = 0; static vector<float> SKY;
struct Gel { int w, h; V o, u, v, n; float uu, vv; vector<float> c; };
static vector<Gel> GELS;
static V dyed(V p, V d) {
  V k(1, 1, 1);
  for (const Gel& g : GELS) {
    float dn = dot(d, g.n); if (fabsf(dn) < 1e-5f) continue; float t = dot(g.o - p, g.n) / dn; if (t <= 0) continue;
    V q = p + d * t - g.o; float a = dot(q, g.u) / g.uu, b = dot(q, g.v) / g.vv; if (a < 0 || b < 0 || a >= 1 || b >= 1) continue;
    const float* c = &g.c[((int)(b * g.h) * g.w + (int)(a * g.w)) * 3]; k = k * V(c[0], c[1], c[2]);
  }
  return k;
}

// What stands still does not see what moves in the game: it would keep a shadow of the place where that was drawn.
static thread_local bool still = true;
static bool through(int id, float u, float v) {
  const Full& f = F[id]; if ((f.flags & 16) && still) return true; if (!(f.flags & 4)) return false;
  const Cut& c = CUTS[M[f.mat].cut]; float a = 1 - u - v, U = f.uv[0] * a + f.uv[2] * u + f.uv[4] * v, W = f.uv[1] * a + f.uv[3] * u + f.uv[5] * v;
  U -= floorf(U); W -= floorf(W);
  return c.a[min(c.h - 1, (uint32_t)((1 - W) * c.h)) * c.w + min(c.w - 1, (uint32_t)(U * c.w))] < 115;
}
static V sky(V d) {
  if (!SW) return V();
  float x = (0.5f + atan2f(d.x, -d.z) / 6.2831853f) * SW - 0.5f, y = (0.5f - asinf(max(-1.f, min(1.f, d.y))) / 3.14159265f) * SH - 0.5f;
  int i = (int)floorf(x), j = (int)floorf(y); float fx = x - i, fy = y - j; V s;
  for (int b = 0; b < 2; b++) for (int a = 0; a < 2; a++) { int X = ((i + a) % SW + SW) % SW, Y = min(SH - 1, max(0, j + b)); const float* q = &SKY[(Y * SW + X) * 3]; s = s + V(q[0], q[1], q[2]) * ((a ? fx : 1 - fx) * (b ? fy : 1 - fy)); }
  return s;
}
// One light, picked by how much it would give here with nothing in the way: the light that arrives, and from where.
static V direct(V p, V n, Rng& R, V& dir, bool& fire) {
  static thread_local vector<float> w; int k = LI.size(); w.resize(k); float sum = 0;
  for (int i = 0; i < k; i++) {
    const Light& l = LI[i]; float e = 0;
    if (l.type == 0) { V d = l.p - p; float d2 = max(dot(d, d), l.r * l.r), dl = sqrtf(d2), c = dot(d, n) / dl; c = c > 0 ? c : (c > -l.r / dl ? 0.02f : 0); e = lum(l.L) * l.r * l.r / d2 * c; }
    else if (l.type == 1) {
      V d = l.p + l.e1 * 0.5f + l.e2 * 0.5f - p; float d2 = max(dot(d, d), 0.05f * l.area), dl = sqrtf(d2), sz = sqrtf(l.area) / dl, cl = -dot(d, l.n) / dl, c = min(1.f, max(dot(d, n) / dl + 0.5f * sz, 0.f));
      cl = max(cl, 0.f) + 0.05f * sz; e = lum(l.L) * l.area / d2 * c * cl * 0.318f; if (dot(d, l.n) > 0 && dl > sqrtf(l.area)) e = 0;
    } else { float c = dot(l.p, n); e = c > 0 ? lum(l.L) * c : 0; }
    w[i] = e; sum += e;
  }
  if (sum <= 0) return V();
  float u = R.f() * sum; int i = 0; while (i < k - 1 && u >= w[i]) { u -= w[i]; i++; } if (w[i] <= 0) return V();
  float pick = w[i] / sum; const Light& l = LI[i]; fire = l.fire;
  if (l.type == 0) {
    V d = l.p - p; float d2 = dot(d, d), dl = sqrtf(d2); if (dl <= l.r * 1.001f) return V();
    d = d * (1 / dl); float sm2 = l.r * l.r / d2, cm = sqrtf(max(0.f, 1 - sm2)), c = 1 - R.f() * (1 - cm), s = sqrtf(max(0.f, 1 - c * c)), ph = 6.2831853f * R.f(); V a, b; basis(d, a, b); V q = a * (s * cosf(ph)) + b * (s * sinf(ph)) + d * c;
    float cs = dot(q, n); if (cs <= 0 || tree.trace(p, q, dl - l.r * 1.05f, nullptr)) return V();
    float solid = sm2 < 1e-4f ? 3.14159265f * sm2 : 6.2831853f * (1 - cm); dir = q; return l.L * (cs * solid / 3.14159265f / pick);
  }
  if (l.type == 1) {
    V d = l.p + l.e1 * R.f() + l.e2 * R.f() - p; float d2 = dot(d, d), dl = sqrtf(d2); d = d * (1 / dl); float cs = dot(d, n), cl = -dot(d, l.n);
    if (cs <= 0 || cl <= 0 || tree.trace(p, d, dl * 0.999f - 0.01f, nullptr)) return V();
    dir = d; return l.L * (min(cs * cl * l.area / max(d2, 0.02f * l.area) / 3.14159265f, 40.f) / pick);
  }
  V a, b; basis(l.p, a, b); float r = sqrtf(R.f()) * l.r, ph = 6.2831853f * R.f(); V q = norm(l.p + a * (r * cosf(ph)) + b * (r * sinf(ph))); float cs = dot(q, n);
  if (cs <= 0 || tree.trace(p, q, 1e6f, nullptr)) return V();
  dir = q; return l.L * dyed(p, q) * (cs / pick);
}
static int DEPTH = 5;
struct Sum { V e, dom; float w = 0, fire = 0, near = 1e9f; };
// one path: the light straight from a lamp, and what comes round corners; first directions lie in a grid.
// Under something solid a spot sees only that thing's inside, close by: nothing is known there, and it says so.
static const float INSIDE = 0.6f;
static bool path(V p, V n, Rng& R, int i, int sq, Sum& S, V& got) {
  V dir; bool fr = false; V E = direct(p, n, R, dir, fr); float l = lum(E), lamp = l;
  float u1 = ((i % sq) + R.f()) / sq, u2 = ((i / sq) + R.f()) / sq, r = sqrtf(u1), ph = 6.2831853f * u2; V t, b; basis(n, t, b);
  V d = t * (r * cosf(ph)) + b * (r * sinf(ph)) + n * sqrtf(max(0.f, 1 - u1)), first = d, thr(1, 1, 1), I, o = p; float hot = 0;
  for (int k = 0; k < DEPTH; k++) {
    Hit h; if (!tree.trace(o, d, 1e30f, &h)) { I = I + thr * sky(d) * dyed(o, d); break; }
    const Full& f = F[h.id]; const V* q = &P[h.id * 3]; V gn = norm(cross(q[1] - q[0], q[2] - q[0]));
    if (k == 0) {
      if (h.t < INSIDE && !(f.flags & 12) && dot(gn, d) * dot(gn, f.n[0] + f.n[1] + f.n[2]) > 0) return false;
      S.near = min(S.near, h.t);
    }
    if (dot(gn, d) > 0) gn = gn * -1;
    V sn = norm(f.n[0] * (1 - h.u - h.v) + f.n[1] * h.u + f.n[2] * h.v); if (dot(sn, gn) < 0) sn = sn * -1; if (dot(sn, d) > 0) sn = gn;
    V hp = o + d * h.t + gn * 0.004f; thr = thr * M[f.mat].c * f.tint; V dd; bool fi = false; V dl = thr * direct(hp, sn, R, dd, fi); I = I + dl; if (fi) hot += lum(dl);
    if (k >= 2) { float c = min(0.95f, max(thr.x, max(thr.y, thr.z))); if (R.f() > c) break; thr = thr * (1 / c); }
    float x1 = R.f(), x2 = 6.2831853f * R.f(), rr = sqrtf(x1); basis(sn, t, b); d = norm(t * (rr * cosf(x2)) + b * (rr * sinf(x2)) + sn * sqrtf(max(0.f, 1 - x1))); if (dot(d, gn) < 0) d = d - gn * (2 * dot(d, gn)); o = hp;
  }
  float li = lum(I); if (li > 25.f) { I = I * (25.f / li); hot *= 25.f / li; }   // tames the rare bright path
  l = lum(I); S.dom = S.dom + dir * lamp + first * l; S.w += lamp + l; S.fire += hot + (fr ? lamp : 0); got = E + I; return true;
}

// Corners inside something take the light of the nearest one that is not.
static size_t fill(const vector<float>& vv, vector<float>& vo, const vector<char>& known) {
  const float CELL = 0.5f; long nv = known.size(); unordered_map<uint64_t, vector<int>> at; size_t hidden = 0;
  auto key = [](int x, int y, int z) { return ((uint64_t)(x & 0x1fffff) << 42) | ((uint64_t)(y & 0x1fffff) << 21) | (uint64_t)(z & 0x1fffff); };
  auto cell = [&](long i, int k) { return (int)floorf(vv[i * 24 + k] / CELL); };
  for (long i = 0; i < nv; i++) if (known[i]) at[key(cell(i, 0), cell(i, 1), cell(i, 2))].push_back(i);
  for (long i = 0; i < nv; i++) if (!known[i]) {
    hidden++; const float* q = &vv[i * 24]; int best = -1; float bd = 1e30f;
    for (int r = 1; r <= 4 && best < 0; r += 3) for (int x = -r; x <= r; x++) for (int y = -r; y <= r; y++) for (int z = -r; z <= r; z++) {
      auto g = at.find(key(cell(i, 0) + x, cell(i, 1) + y, cell(i, 2) + z)); if (g == at.end()) continue;
      for (int j : g->second) { const float* w = &vv[j * 24]; float d = 0, n = 0; for (int k = 0; k < 3; k++) { d += (w[k] - q[k]) * (w[k] - q[k]); n += w[k + 3] * q[k + 3]; } d *= 3 - 2 * n; if (d < bd) { bd = d; best = j; } }
    }
    if (best >= 0) copy(&vo[best * 8], &vo[best * 8] + 8, &vo[i * 8]);
  }
  return hidden;
}

int main(int c, char** a) {
  string D = a[1]; int S = atoi(a[2]), SPP = atoi(a[3]), VSPP = atoi(a[4]); if (c > 5) DEPTH = atoi(a[5]);
  double t0 = omp_get_wtime();
  { auto m = rd(D + "/mats.f32"); for (size_t i = 0; i + 3 < m.size(); i += 4) M.push_back({V(m[i], m[i + 1], m[i + 2]), (int)m[i + 3]}); }
  { ifstream f(D + "/cuts.txt"); string s; while (getline(f, s)) if (!s.empty()) { Cut q; FILE* p = fopen(s.c_str(), "rb"); if (!p || fread(&q.w, 4, 2, p) != 2) { fprintf(stderr, "no %s\n", s.c_str()); return 1; } q.a.resize(q.w * q.h); if (fread(q.a.data(), 1, q.a.size(), p) != q.a.size()) return 1; fclose(p); CUTS.push_back(q); } }
  { auto s = rd(D + "/sky.f32", false); if (s.size() > 2) { SW = (int)s[0]; SH = (int)s[1]; SKY.assign(s.begin() + 2, s.end()); } }
  { auto s = rd(D + "/gel.f32", false); for (size_t i = 0; i + 11 <= s.size();) { Gel g; const float* q = &s[i]; g.w = (int)q[0]; g.h = (int)q[1]; g.o = V(q[2], q[3], q[4]); g.u = V(q[5], q[6], q[7]); g.v = V(q[8], q[9], q[10]); g.n = norm(cross(g.u, g.v)); g.uu = dot(g.u, g.u); g.vv = dot(g.v, g.v); g.c.assign(q + 11, q + 11 + g.w * g.h * 3); i += 11 + g.w * g.h * 3; GELS.push_back(g); } }
  { auto t = rd(D + "/tris.f32"); size_t nt = t.size() / 36; F.resize(nt); P.resize(nt * 3);
    for (size_t i = 0; i < nt; i++) { const float* q = &t[i * 36]; Full& f = F[i]; for (int k = 0; k < 3; k++) { P[i * 3 + k] = V(q[k * 3], q[k * 3 + 1], q[k * 3 + 2]); f.n[k] = V(q[9 + k * 3], q[10 + k * 3], q[11 + k * 3]); } for (int k = 0; k < 6; k++) { f.luv[k] = q[18 + k]; f.uv[k] = q[24 + k]; } f.mat = (int)q[30]; f.flags = (int)q[31]; f.chart = (int)q[32]; f.tint = V(q[33], q[34], q[35]); } }
  { auto l = rd(D + "/lights.f32"); for (size_t i = 0; i + 14 < l.size(); i += 15) { Light x; x.type = (int)l[i]; x.p = V(l[i + 1], l[i + 2], l[i + 3]); if (x.type == 2) x.p = norm(x.p); x.r = l[i + 4]; x.L = V(l[i + 5], l[i + 6], l[i + 7]); x.e1 = V(l[i + 8], l[i + 9], l[i + 10]); x.e2 = V(l[i + 11], l[i + 12], l[i + 13]); V n = cross(x.e1, x.e2); x.area = len(n); x.n = norm(n); x.fire = l[i + 14] > 0; LI.push_back(x); } }
  { vector<int> ids; for (size_t i = 0; i < F.size(); i++) if (!(F[i].flags & 2)) ids.push_back(i); bool any = !CUTS.empty(); for (const Full& f : F) any = any || (f.flags & 16); tree.passes = any ? through : nullptr; tree.make(P, ids);
    fprintf(stderr, "%zu triangles, %zu cast shadows, %zu lights, %.1fs to sort\n", F.size(), ids.size(), LI.size(), omp_get_wtime() - t0); }

  // ---- corners
  auto vv = rd(D + "/verts.f32"); size_t nv = vv.size() / 24; vector<float> vo(nv * 8); vector<char> known(nv), moves(nv, 0); { ifstream f(D + "/moving.txt"); size_t a, n; while (f >> a >> n) for (size_t i = a; i < min(nv, a + n); i++) moves[i] = 1; } int sq = max(1, (int)sqrtf(VSPP)); t0 = omp_get_wtime();
  #pragma omp parallel for schedule(dynamic, 256)
  for (long i = 0; i < (long)nv; i++) {
    const float* q = &vv[i * 24]; still = !moves[i]; Rng R(i + 77); V n = norm(V(q[3], q[4], q[5])), E, e; Sum s; int m = 0;
    for (int k = 0; k < sq * sq; k++) { const float* w = q + 6 + (k * 7 % 6) * 3; if (path(V(w[0], w[1], w[2]) + n * 0.012f, n, R, k, sq, s, e)) { E = E + e; m++; } }
    known[i] = m * 6 >= sq * sq; E = E * (1.f / max(1, m)); float iw = s.w > 0 ? 1 / s.w : 0, r[8] = {E.x, E.y, E.z, s.dom.x * iw, s.dom.y * iw, s.dom.z * iw, s.fire * iw, s.near}; copy(r, r + 8, &vo[i * 8]);
  }
  size_t hidden = fill(vv, vo, known);
  wr(D + "/verts_out.f32", vo); fprintf(stderr, "%zu corners (%zu of them inside something), %d paths each, %.1fs\n", nv, hidden, sq * sq, omp_get_wtime() - t0);
  if (S < 16) return 0;

  // ---- the light picture
  t0 = omp_get_wtime(); Spots sp(S, S, 0.85f); for (size_t i = 0; i < F.size(); i++) if (F[i].flags & 1) sp.add(i, F[i].luv);
  vector<int> list; for (int i = 0; i < S * S; i++) if (sp.tid[i] >= 0) list.push_back(i);
  struct Px { V e, d; float f = 0; }; vector<Px> E(S * S); vector<float> var(S * S); vector<char> seen(S * S); sq = max(1, (int)sqrtf(SPP));
  #pragma omp parallel for schedule(dynamic, 512)
  for (long z = 0; z < (long)list.size(); z++) {
    int q = list[z]; Rng R(q + 991); const Full& f = F[sp.tid[q]]; still = !(f.flags & 16); const V* c3 = &P[sp.tid[q] * 3]; float u = sp.u[q], v = sp.v[q]; V g = norm(cross(c3[1] - c3[0], c3[2] - c3[0]));
    float x[3], y[3]; for (int k = 0; k < 3; k++) { x[k] = f.luv[k * 2] * S; y[k] = f.luv[k * 2 + 1] * S; } float ar = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]);
    V sum, e; Sum s; float s1 = 0, s2 = 0; int m = 0;
    for (int k = 0; k < sq * sq; k++) {   // each path starts somewhere else within the texel
      float jx = R.f() - .5f, jy = R.f() - .5f, uu = u + (jx * (y[2] - y[0]) - (x[2] - x[0]) * jy) / ar, ww = v + ((x[1] - x[0]) * jy - jx * (y[1] - y[0])) / ar; if (uu < 0 || ww < 0 || uu + ww > 1) { uu = u; ww = v; }
      V n = norm(f.n[0] * (1 - uu - ww) + f.n[1] * uu + f.n[2] * ww), gg = dot(g, n) < 0 ? g * -1 : g, p = c3[0] * (1 - uu - ww) + c3[1] * uu + c3[2] * ww + gg * 0.006f;
      if (!path(p, n, R, k, sq, s, e)) continue;
      sum = sum + e; float L = lum(e); s1 += L; s2 += L * L; m++;
    }
    seen[q] = m * 5 >= sq * sq; float k = 1.f / max(1, m), iw = s.w > 0 ? 1 / s.w : 0; E[q].e = sum * k; E[q].d = s.dom * iw; E[q].f = s.fire * iw; var[q] = max(0.f, s2 * k - s1 * k * s1 * k) * k;
  }
  fprintf(stderr, "%zu texels of %d, %d paths each, %.1fs\n", list.size(), S * S, sq * sq, omp_get_wtime() - t0); t0 = omp_get_wtime();
  { vector<int> open; for (int q : list) if (seen[q]) open.push_back(q); else sp.tid[q] = -1; fprintf(stderr, "%zu of them inside something\n", list.size() - open.size()); list.swap(open); }
  // smooth the grain that is left: never across a chart or a crease, nor past its own noise
  vector<V> Nn(S * S); for (int q : list) { const Full& f = F[sp.tid[q]]; Nn[q] = norm(f.n[0] * (1 - sp.u[q] - sp.v[q]) + f.n[1] * sp.u[q] + f.n[2] * sp.v[q]); }
  for (int it = 0; it < 4; it++) {
    vector<Px> E2 = E; vector<float> v2 = var; int st = 1 << it; static const float K[3] = {0.375f, 0.25f, 0.0625f};
    #pragma omp parallel for schedule(dynamic, 512)
    for (long z = 0; z < (long)list.size(); z++) {
      int q = list[z], X = q % S, Y = q / S, ch = F[sp.tid[q]].chart, mc = 0; V s, d; float w = 0, vs = 0, fs = 0, L = lum(E[q].e), mv = 0;
      auto same = [&](int xx, int yy) { return xx >= 0 && yy >= 0 && xx < S && yy < S && sp.tid[yy * S + xx] >= 0 && F[sp.tid[yy * S + xx]].chart == ch; };
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) if (same(X + i, Y + j)) { mv += var[(Y + j) * S + X + i]; mc++; }
      float sd = sqrtf(mv / max(1, mc)) * 3.0f + 0.004f * L + 1e-4f;
      for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
        int xx = X + i * st, yy = Y + j * st; if (!same(xx, yy)) continue; int r = yy * S + xx; float nd = dot(Nn[q], Nn[r]); if (nd < 0.7f) continue;
        float dl = (lum(E[r].e) - L) / sd, k = K[abs(i)] * K[abs(j)] * powf(nd, 32) * expf(-dl * dl * 0.5f); s = s + E[r].e * k; d = d + E[r].d * k; fs += E[r].f * k; vs += var[r] * k * k; w += k;
      }
      if (w > 0) { E2[q].e = s * (1 / w); E2[q].d = d * (1 / w); E2[q].f = fs / w; v2[q] = vs / (w * w); }
    }
    E.swap(E2); var.swap(v2);
  }
  // and spread the edges outward, so that nothing dark ever filters in
  vector<char> ok(S * S, 0); for (int q : list) ok[q] = 1;
  for (int it = 0; it < 12; it++) {
    vector<char> o2 = ok;
    #pragma omp parallel for
    for (int Y = 0; Y < S; Y++) for (int X = 0; X < S; X++) {
      int q = Y * S + X, n = 0; if (ok[q]) continue; Px s;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { int xx = X + i, yy = Y + j; if (xx < 0 || yy < 0 || xx >= S || yy >= S || !ok[yy * S + xx]) continue; const Px& r = E[yy * S + xx]; s.e = s.e + r.e; s.d = s.d + r.d; s.f += r.f; n++; }
      if (n) { float k = 1.f / n; E[q].e = s.e * k; E[q].d = s.d * k; E[q].f = s.f * k; o2[q] = 1; }
    }
    ok.swap(o2);
  }
  vector<float> o(S * S * 4), od(S * S * 4); for (int q = 0; q < S * S; q++) { const Px& r = E[q]; float x[4] = {r.e.x, r.e.y, r.e.z, (float)ok[q]}, y[4] = {r.d.x, r.d.y, r.d.z, r.f}; copy(x, x + 4, &o[q * 4]); copy(y, y + 4, &od[q * 4]); }
  wr(D + "/lm.f32", o); wr(D + "/lmdir.f32", od); fprintf(stderr, "smoothed and saved, %.1fs\n", omp_get_wtime() - t0);
}
