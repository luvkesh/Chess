// Triangles, a tree of boxes round them, and a ray through it. Shared by the light baker (bake.cpp) and
// the detail baker (detail.cpp).
#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>
#include <omp.h>
using namespace std;

struct V { float x, y, z; V(float a = 0, float b = 0, float c = 0) : x(a), y(b), z(c) {} };
static inline V operator+(V a, V b) { return V(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V operator-(V a, V b) { return V(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V operator*(V a, float s) { return V(a.x * s, a.y * s, a.z * s); }
static inline V operator*(V a, V b) { return V(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline float len(V a) { return sqrtf(dot(a, a)); }
static inline V norm(V a) { float l = len(a); return l > 1e-20f ? a * (1 / l) : V(0, 1, 0); }
static inline float lum(V a) { return 0.2126f * a.x + 0.7152f * a.y + 0.0722f * a.z; }
static inline void basis(V n, V& t, V& b) { float s = n.z >= 0 ? 1.f : -1.f, a = -1 / (s + n.z), c = n.x * n.y * a; t = V(1 + s * n.x * n.x * a, s * c, -s * n.x); b = V(c, s + n.y * n.y * a, -n.y); }

struct Rng {
  uint64_t s;
  Rng(uint64_t a) : s(a * 0x9E3779B97F4A7C15ull + 0x1234567) { next(); next(); }
  uint32_t next() { uint64_t o = s; s = o * 6364136223846793005ull + 1442695040888963407ull; uint32_t x = (uint32_t)(((o >> 18u) ^ o) >> 27u), r = (uint32_t)(o >> 59u); return (x >> r) | (x << ((-r) & 31)); }
  float f() { return (next() >> 8) * (1.0f / 16777216.0f); }
};

struct Hit { float t; int id; float u, v; };

struct Tree {
  struct Tri { V a, e1, e2; int id; };
  struct Node { float lo[3]; int left; float hi[3]; int n; };   // n > 0: a leaf, left = its first triangle
  vector<Tri> T; vector<Node> N;
  vector<V> cen; vector<array<float, 6>> bb;
  const V* P = nullptr;                                          // three corners a triangle
  bool (*passes)(int id, float u, float v) = nullptr;            // true where a ray goes through a hit (cut-outs)

  void make(const vector<V>& corners, const vector<int>& use) {
    P = corners.data(); size_t nt = corners.size() / 3; cen.resize(nt); bb.resize(nt);
    for (size_t i = 0; i < nt; i++) { const V* p = P + i * 3; cen[i] = (p[0] + p[1] + p[2]) * (1 / 3.f); for (int k = 0; k < 3; k++) { float x = (&p[0].x)[k], y = (&p[1].x)[k], z = (&p[2].x)[k]; bb[i][k] = min(x, min(y, z)); bb[i][k + 3] = max(x, max(y, z)); } }
    vector<int> ids = use; T.reserve(ids.size()); N.reserve(ids.size() * 2);
    if (!ids.empty()) build(ids, 0, ids.size());
    vector<V>().swap(cen); vector<array<float, 6>>().swap(bb);
  }
  int build(vector<int>& ids, int b, int e) {
    int me = N.size(); N.push_back({});
    float lo[3] = {1e30f, 1e30f, 1e30f}, hi[3] = {-1e30f, -1e30f, -1e30f}, cl[3] = {1e30f, 1e30f, 1e30f}, ch[3] = {-1e30f, -1e30f, -1e30f};
    for (int i = b; i < e; i++) { auto& q = bb[ids[i]]; const float* c = &cen[ids[i]].x; for (int k = 0; k < 3; k++) { lo[k] = min(lo[k], q[k]); hi[k] = max(hi[k], q[k + 3]); cl[k] = min(cl[k], c[k]); ch[k] = max(ch[k], c[k]); } }
    for (int k = 0; k < 3; k++) { N[me].lo[k] = lo[k]; N[me].hi[k] = hi[k]; }
    int n = e - b;
    auto leaf = [&]() { N[me].left = T.size(); N[me].n = n; for (int i = b; i < e; i++) { const V* p = P + ids[i] * 3; T.push_back({p[0], p[1] - p[0], p[2] - p[0], ids[i]}); } return me; };
    if (n <= 2) return leaf();
    const int B = 16; float best = 1e30f; int ax = -1, cut = 0;
    auto area = [](const float* l, const float* h) { float x = h[0] - l[0], y = h[1] - l[1], z = h[2] - l[2]; return x < 0 ? 0.f : x * y + y * z + z * x; };
    for (int k = 0; k < 3; k++) {
      float ext = ch[k] - cl[k]; if (ext < 1e-7f) continue;
      int cnt[B] = {0}; float bl[B][3], bh[B][3]; for (int i = 0; i < B; i++) for (int j = 0; j < 3; j++) { bl[i][j] = 1e30f; bh[i][j] = -1e30f; }
      for (int i = b; i < e; i++) { int q = min(B - 1, (int)(((&cen[ids[i]].x)[k] - cl[k]) / ext * B)); cnt[q]++; auto& x = bb[ids[i]]; for (int j = 0; j < 3; j++) { bl[q][j] = min(bl[q][j], x[j]); bh[q][j] = max(bh[q][j], x[j + 3]); } }
      float al[B], ar[B]; int nl[B], nr[B], c = 0; float l[3] = {1e30f, 1e30f, 1e30f}, h[3] = {-1e30f, -1e30f, -1e30f};
      for (int i = 0; i < B; i++) { for (int j = 0; j < 3; j++) { l[j] = min(l[j], bl[i][j]); h[j] = max(h[j], bh[i][j]); } c += cnt[i]; al[i] = area(l, h); nl[i] = c; }
      for (int j = 0; j < 3; j++) { l[j] = 1e30f; h[j] = -1e30f; } c = 0;
      for (int i = B - 1; i >= 0; i--) { for (int j = 0; j < 3; j++) { l[j] = min(l[j], bl[i][j]); h[j] = max(h[j], bh[i][j]); } c += cnt[i]; ar[i] = area(l, h); nr[i] = c; }
      for (int i = 0; i < B - 1; i++) { if (!nl[i] || !nr[i + 1]) continue; float s = al[i] * nl[i] + ar[i + 1] * nr[i + 1]; if (s < best) { best = s; ax = k; cut = i; } }
    }
    if (ax < 0 || (n <= 6 && best >= area(lo, hi) * n * 0.98f)) { if (n <= 8 || ax < 0) return leaf(); }
    float ext = ch[ax] - cl[ax];
    int m = partition(ids.begin() + b, ids.begin() + e, [&](int i) { return min(B - 1, (int)(((&cen[i].x)[ax] - cl[ax]) / ext * B)) <= cut; }) - ids.begin();
    if (m == b || m == e) m = (b + e) / 2;
    build(ids, b, m); int r = build(ids, m, e); N[me].left = r; N[me].n = 0; return me;
  }
  // the first thing hit within tmax; with no `h`, whether anything is
  bool trace(V o, V d, float tmax, Hit* h, float tmin = 1e-4f) const {
    if (N.empty()) return false;
    float ix = 1 / (fabsf(d.x) < 1e-9f ? 1e-9f : d.x), iy = 1 / (fabsf(d.y) < 1e-9f ? 1e-9f : d.y), iz = 1 / (fabsf(d.z) < 1e-9f ? 1e-9f : d.z);
    int st[96], sp = 0; float best = tmax; bool hit = false;
    auto box = [&](const Node& n, float& t0) { float a = (n.lo[0] - o.x) * ix, b = (n.hi[0] - o.x) * ix, c = (n.lo[1] - o.y) * iy, e = (n.hi[1] - o.y) * iy, f = (n.lo[2] - o.z) * iz, g = (n.hi[2] - o.z) * iz; t0 = max(max(min(a, b), min(c, e)), max(min(f, g), 0.f)); float t1 = min(min(max(a, b), max(c, e)), min(max(f, g), best)); return t0 <= t1; };
    float t0; if (!box(N[0], t0)) return false;
    st[sp++] = 0;
    while (sp) {
      int i = st[--sp]; const Node& n = N[i];
      if (n.n) {
        for (int k = n.left; k < n.left + n.n; k++) {
          const Tri& t = T[k]; V p = cross(d, t.e2); float det = dot(t.e1, p); if (fabsf(det) < 1e-13f) continue;
          float id = 1 / det; V s = o - t.a; float u = dot(s, p) * id; if (u < 0 || u > 1) continue;
          V q = cross(s, t.e1); float v = dot(d, q) * id; if (v < 0 || u + v > 1) continue;
          float tt = dot(t.e2, q) * id; if (tt <= tmin || tt >= best || (passes && passes(t.id, u, v))) continue;
          if (!h) return true;
          best = tt; h->t = tt; h->id = t.id; h->u = u; h->v = v; hit = true;
        }
      } else {
        float a, b; bool ha = box(N[i + 1], a), hb = box(N[n.left], b);
        if (ha && hb) { if (a < b) { st[sp++] = n.left; st[sp++] = i + 1; } else { st[sp++] = i + 1; st[sp++] = n.left; } }
        else if (ha) st[sp++] = i + 1; else if (hb) st[sp++] = n.left;
      }
    }
    return hit;
  }
};

static vector<float> rd(const string& f, bool must = true) {
  FILE* p = fopen(f.c_str(), "rb"); if (!p) { if (!must) return {}; fprintf(stderr, "no %s\n", f.c_str()); exit(1); }
  fseek(p, 0, SEEK_END); size_t n = ftell(p); rewind(p); vector<float> v(n / 4); if (fread(v.data(), 4, n / 4, p) != n / 4) exit(1); fclose(p); return v;
}
static void wr(const string& f, const vector<float>& v) { FILE* p = fopen(f.c_str(), "wb"); fwrite(v.data(), 4, v.size(), p); fclose(p); }

// Every texel that some triangle's chart touches, with the triangle and the spot on it. `reach` texels
// beyond the edge still count, so that filtering never runs off a chart.
struct Spots {
  int W, H; vector<int> tid; vector<float> u, v, far;
  Spots(int w, int h, float reach) : W(w), H(h), tid(w * h, -1), u(w * h), v(w * h), far(w * h, reach) {}
  void add(int id, const float uv[6]) {
    float x[3], y[3]; for (int k = 0; k < 3; k++) { x[k] = uv[k * 2] * W; y[k] = uv[k * 2 + 1] * H; }
    float ar = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]); if (fabsf(ar) < 1e-7f) return;
    int x0 = max(0, (int)floorf(min(x[0], min(x[1], x[2])) - 1.5f)), x1 = min(W - 1, (int)ceilf(max(x[0], max(x[1], x[2])) + 1.5f)), y0 = max(0, (int)floorf(min(y[0], min(y[1], y[2])) - 1.5f)), y1 = min(H - 1, (int)ceilf(max(y[0], max(y[1], y[2])) + 1.5f));
    for (int Y = y0; Y <= y1; Y++) for (int X = x0; X <= x1; X++) {
      float px = X + .5f, py = Y + .5f, a = ((px - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (py - y[0])) / ar, b = ((x[1] - x[0]) * (py - y[0]) - (px - x[0]) * (y[1] - y[0])) / ar, d = 0;
      if (a < 0 || b < 0 || a + b > 1) {   // the nearest point of the triangle
        float best = 1e30f, A = 0, B = 0;
        for (int k = 0; k < 3; k++) { int j = (k + 1) % 3; float ex = x[j] - x[k], ey = y[j] - y[k], t = min(1.f, max(0.f, ((px - x[k]) * ex + (py - y[k]) * ey) / max(1e-9f, ex * ex + ey * ey))), qx = x[k] + ex * t - px, qy = y[k] + ey * t - py, dd = qx * qx + qy * qy; if (dd < best) { best = dd; float w[3] = {0, 0, 0}; w[k] = 1 - t; w[j] = t; A = w[1]; B = w[2]; } }
        d = sqrtf(best); a = A; b = B;
      }
      int q = Y * W + X; if (d < far[q]) { far[q] = d; tid[q] = id; u[q] = a; v[q] = b; }
    }
  }
};
