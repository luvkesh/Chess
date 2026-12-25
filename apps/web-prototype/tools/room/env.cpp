// Turns the picture of a room taken from its middle into what rougher and rougher surfaces see of it.
//   env IN.f32 OUT.f32 face sizes
// IN: six square faces, one after another (three floats a pixel, the graphics card's own face order).
// OUT: a picture six faces wide: the faces as they are on top, below them every smaller size, each
// blurred the way a surface of roughness size/(sizes - 1) blurs its reflections (GGX).
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>
using namespace std;
struct V { float x, y, z; };
static V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static V operator*(V a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static V norm(V a) { return a * (1 / sqrtf(dot(a, a))); }

static V ray(int f, float s, float t) {
  switch (f) {
    case 0: return norm({1, -t, -s});
    case 1: return norm({-1, -t, s});
    case 2: return norm({s, 1, t});
    case 3: return norm({s, -1, -t});
    case 4: return norm({s, -t, 1});
    default: return norm({-s, -t, -1});
  }
}
static int faceOf(V d, float& s, float& t) {
  const float x = fabsf(d.x), y = fabsf(d.y), z = fabsf(d.z);
  if (x >= y && x >= z) { s = (d.x > 0 ? -d.z : d.z) / x; t = -d.y / x; return d.x > 0 ? 0 : 1; }
  if (y >= z) { s = d.x / y; t = (d.y > 0 ? d.z : -d.z) / y; return d.y > 0 ? 2 : 3; }
  s = (d.z > 0 ? d.x : -d.x) / z; t = -d.y / z; return d.z > 0 ? 4 : 5;
}
struct Level { int n; vector<V> p; };
static vector<Level> L;
static V texel(const Level& l, V d) {   // between the four nearest pixels of the face it falls on
  float s, t; const int f = faceOf(d, s, t);
  const float x = min(max((s * .5f + .5f) * l.n - .5f, 0.f), l.n - 1.f), y = min(max((t * .5f + .5f) * l.n - .5f, 0.f), l.n - 1.f);
  const int i = min(int(x), max(l.n - 2, 0)), j = min(int(y), max(l.n - 2, 0)), i2 = min(i + 1, l.n - 1), j2 = min(j + 1, l.n - 1); const float a = x - i, b = y - j;
  const V* q = &l.p[size_t(f) * l.n * l.n];
  return (q[j * l.n + i] * (1 - a) + q[j * l.n + i2] * a) * (1 - b) + (q[j2 * l.n + i] * (1 - a) + q[j2 * l.n + i2] * a) * b;
}
static V look(V d, float lod) {
  lod = min(max(lod, 0.f), L.size() - 1.f); const int k = min(int(lod), int(L.size()) - 1), m = min(k + 1, int(L.size()) - 1); const float a = lod - k;
  return texel(L[k], d) * (1 - a) + texel(L[m], d) * a;
}
int main(int c, char** a) {
  if (c < 5) return 1;
  const int F = atoi(a[3]), sizes = atoi(a[4]); FILE* f = fopen(a[1], "rb"); if (!f) return 1;
  L.push_back({F, vector<V>(size_t(F) * F * 6)}); if (fread(L[0].p.data(), sizeof(V), L[0].p.size(), f) != L[0].p.size()) return 1; fclose(f);
  while (L.back().n > 1) {
    const Level& u = L.back(); Level d{u.n / 2, vector<V>(size_t(u.n / 2) * (u.n / 2) * 6)};
    for (int q = 0; q < 6; q++) for (int y = 0; y < d.n; y++) for (int x = 0; x < d.n; x++) { const V* s = &u.p[size_t(q) * u.n * u.n]; d.p[size_t(q) * d.n * d.n + y * d.n + x] = (s[y * 2 * u.n + x * 2] + s[y * 2 * u.n + x * 2 + 1] + s[(y * 2 + 1) * u.n + x * 2] + s[(y * 2 + 1) * u.n + x * 2 + 1]) * .25f; }
    L.push_back(d);
  }
  FILE* o = fopen(a[2], "wb");
  for (int l = 0, n = F; l < sizes; l++, n /= 2) {
    vector<V> row(size_t(n) * n * 6); const float rough = sizes > 1 ? l / float(sizes - 1) : 0, al = rough * rough; const int N = l ? 512 : 1;
    // the same spread of half vectors serves every pixel
    struct S { V h; float lod; }; vector<S> sm;
    for (int i = 0; l && i < N; i++) {
      uint32_t b = i; b = (b << 16) | (b >> 16); b = ((b & 0x55555555u) << 1) | ((b & 0xAAAAAAAAu) >> 1); b = ((b & 0x33333333u) << 2) | ((b & 0xCCCCCCCCu) >> 2); b = ((b & 0x0F0F0F0Fu) << 4) | ((b & 0xF0F0F0F0u) >> 4); b = ((b & 0x00FF00FFu) << 8) | ((b & 0xFF00FF00u) >> 8);
      const float u = (i + .5f) / N, v = b * 2.3283064e-10f, ct = sqrtf((1 - u) / (1 + (al * al - 1) * u)), st = sqrtf(max(0.f, 1 - ct * ct)), ph = 6.2831853f * v;
      const float d = ct * ct * (al * al - 1) + 1, D = al * al / (3.14159265f * d * d), pdf = D * .25f + 1e-6f;   // n = v, so n.h / v.h = 1
      sm.push_back({{st * cosf(ph), st * sinf(ph), ct}, max(0.f, .5f * log2f(6.f * F * F / (4 * 3.14159265f) / (N * pdf)) + .5f)});
    }
    #pragma omp parallel for schedule(dynamic, 4)
    for (int y = 0; y < n; y++) for (int q = 0; q < 6; q++) for (int x = 0; x < n; x++) {
      const V d = ray(q, (x + .5f) / n * 2 - 1, (y + .5f) / n * 2 - 1); V sum{0, 0, 0}; float w = 0;
      if (!l) { sum = L[0].p[size_t(q) * F * F + y * F + x]; w = 1; }
      else {
        const V up = fabsf(d.z) < .99f ? V{0, 0, 1} : V{1, 0, 0}, t = norm({up.y * d.z - up.z * d.y, up.z * d.x - up.x * d.z, up.x * d.y - up.y * d.x}), b{d.y * t.z - d.z * t.y, d.z * t.x - d.x * t.z, d.x * t.y - d.y * t.x};
        for (const S& s : sm) { const V h = t * s.h.x + b * s.h.y + d * s.h.z, r = h * (2 * s.h.z) + d * -1.f; const float nl = dot(d, r); if (nl > 0) { sum = sum + look(r, s.lod) * nl; w += nl; } }
      }
      row[size_t(y) * n * 6 + q * n + x] = sum * (1 / w);
    }
    // every row is as wide as the first; the rest of it stays black
    vector<V> line(size_t(F) * 6, V{0, 0, 0}); for (int y = 0; y < n; y++) { copy(row.begin() + size_t(y) * n * 6, row.begin() + size_t(y + 1) * n * 6, line.begin()); fwrite(line.data(), sizeof(V), line.size(), o); }
  }
  fclose(o);
}
