// A sky with real clouds, for the rooms that open onto one: g++ -O3 -march=native -fopenmp -o sky sky.cpp
//   sky SETTINGS OUT      SETTINGS: a text file, `name number...` a line (names below); skies.py writes it
// leaves OUT/dome.raw (what the game hangs up) and OUT/round.raw (all round, for the renderer), three
// floats a dot. North (-z) is in the middle of both, east (+x) to its right.
// The air scatters the sun's light as real air does (Rayleigh, Mie, ozone, and light scattered many times).
// Heaped clouds are a layer of noise that rays are followed through, each step lit through the cloud
// between it and the sun; far ones sink into the air's own light. A thin combed cloud lies high above.
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <map>
#include <sstream>
#include <string>
#include <vector>
#include <algorithm>
using namespace std;
typedef float F;
struct V { F x, y, z; V(F a = 0) : x(a), y(a), z(a) {} V(F a, F b, F c) : x(a), y(b), z(c) {} };
static inline V operator+(V a, V b) { return V(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V operator-(V a, V b) { return V(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V operator*(V a, V b) { return V(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline V operator*(V a, F s) { return V(a.x * s, a.y * s, a.z * s); }
static inline F dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline F len(V a) { return sqrtf(dot(a, a)); }
static inline V norm(V a) { return a * (1 / len(a)); }
static inline V vexp(V a) { return V(expf(a.x), expf(a.y), expf(a.z)); }
static inline F cl(F x, F a = 0, F b = 1) { return x < a ? a : x > b ? b : x; }
static inline F ss(F a, F b, F x) { F t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }
static inline F mix(F a, F b, F t) { return a + (b - a) * t; }
static inline V mix(V a, V b, F t) { return a + (b - a) * t; }

static map<string, vector<F>> SET;
static F one(const char* n, F d) { auto i = SET.find(n); return i == SET.end() || i->second.empty() ? d : i->second[0]; }
static V three(const char* n, V d) { auto i = SET.find(n); return i == SET.end() || i->second.size() < 3 ? d : V(i->second[0], i->second[1], i->second[2]); }

// ---- the air. Lengths in km -----------------------------------------------------------------------------
static const F RE = 6360, RA = 6440, PI = 3.14159265f;
static V BR(5.802e-3f, 13.558e-3f, 33.1e-3f), BO(0.650e-3f, 1.881e-3f, 0.085e-3f); static F BM = 3.996e-3f, GM = 0.78f, HM = 1.2f;
static V SUN; static V E0;
struct Air { V sR; F sM; V ext; };
static Air air(F h) {
  h = max(h, 0.f); F r = expf(-h / 8.0f), m = expf(-h / HM), o = max(0.f, 1 - fabsf(h - 25) / 15);
  Air a; a.sR = BR * r; a.sM = BM * m; a.ext = a.sR + V(BM * 1.11f * m) + BO * o; return a;
}
static F toTop(F r, F mu, F R) { F d = r * r * (mu * mu - 1) + R * R; return d < 0 ? -1 : -r * mu + sqrtf(d); }
static bool ground(F r, F mu) { return mu < 0 && r * r * (mu * mu - 1) + RE * RE >= 0; }
static V clearTo(F r, F mu) {   // what is left of light from the top of the air down to here
  if (ground(r, mu)) return V(0);
  F d = toTop(r, mu, RA), s = d / 40; V t(0);
  for (int i = 0; i < 40; i++) { F q = (i + 0.5f) * s, h = sqrtf(r * r + q * q + 2 * r * mu * q) - RE; t = t + air(h).ext * s; }
  return vexp(t * -1);
}
enum { TW = 256, TH = 64, MS = 32 };
static vector<V> TL(TW* TH), ML(MS* MS);
static V clearAt(F r, F mu) {
  F x = cl((mu + 0.25f) / 1.25f) * (TW - 1), y = cl(sqrtf(cl((r - RE) / (RA - RE)))) * (TH - 1); int i = min((int)x, TW - 2), j = min((int)y, TH - 2); F u = x - i, v = y - j;
  return mix(mix(TL[j * TW + i], TL[j * TW + i + 1], u), mix(TL[(j + 1) * TW + i], TL[(j + 1) * TW + i + 1], u), v) * ss(-0.0f, 0.02f, mu + 0.02f + sqrtf(max(0.f, 1 - RE * RE / (r * r))));
}
static V manyAt(F r, F mu) { F x = cl(mu * 0.5f + 0.5f) * (MS - 1), y = cl((r - RE) / (RA - RE)) * (MS - 1); int i = min((int)x, MS - 2), j = min((int)y, MS - 2); F u = x - i, v = y - j; return mix(mix(ML[j * MS + i], ML[j * MS + i + 1], u), mix(ML[(j + 1) * MS + i], ML[(j + 1) * MS + i + 1], u), v); }
static F phaseR(F c) { return 3 / (16 * PI) * (1 + c * c); }
static F hg(F c, F g) { return (1 - g * g) / (4 * PI * powf(max(1e-4f, 1 + g * g - 2 * g * c), 1.5f)); }
static void tables() {
  #pragma omp parallel for
  for (int j = 0; j < TH; j++) for (int i = 0; i < TW; i++) { F q = (F)j / (TH - 1), r = RE + 0.001f + q * q * (RA - RE - 0.002f), mu = (F)i / (TW - 1) * 1.25f - 0.25f; TL[j * TW + i] = clearTo(r, mu); }
  V alb = three("ground", V(0.3f, 0.27f, 0.2f));
  #pragma omp parallel for
  for (int j = 0; j < MS; j++) for (int i = 0; i < MS; i++) {
    F mu = (F)i / (MS - 1) * 2 - 1, r = RE + 0.01f + (F)j / (MS - 1) * (RA - RE - 0.02f); V sun(sqrtf(max(0.f, 1 - mu * mu)), mu, 0), L(0), fms(0);
    const int N = 64;
    for (int k = 0; k < N; k++) {
      F y = 1 - 2 * (k + 0.5f) / N, a = k * 2.399963f, s = sqrtf(1 - y * y); V d(cosf(a) * s, y, sinf(a) * s); bool g = ground(r, y); F far = g ? -r * y - sqrtf(r * r * (y * y - 1) + RE * RE) : toTop(r, y, RA), st = far / 24; V T(1);
      for (int q = 0; q < 24; q++) {
        V p = V(0, r, 0) + d * ((q + 0.5f) * st); F pr = len(p); Air a = air(pr - RE); V sc = a.sR + V(a.sM), Ts = vexp(a.ext * -st), I = (V(1) - Ts) * V(1 / max(1e-9f, a.ext.x), 1 / max(1e-9f, a.ext.y), 1 / max(1e-9f, a.ext.z));
        F ms = dot(p, sun) / pr; L = L + T * sc * I * clearAt(pr, ms) * (1 / (4 * PI)) * (1.f / N); fms = fms + T * sc * I * (1.f / N); T = T * Ts;
      }
      if (g) { V p = V(0, r, 0) + d * far; F ms = dot(p, sun) / len(p); L = L + T * alb * clearAt(RE + 0.01f, ms) * (max(0.f, ms) / PI) * (1.f / N); }
    }
    ML[j * MS + i] = L * V(1 / (1 - fms.x), 1 / (1 - fms.y), 1 / (1 - fms.z));
  }
}
// the air's own light along a ray `far` km long, and what it lets through
static V aglow(V o, V d, F far, V* left) {
  const int N = 32; F r0 = len(o); (void)r0; V L(0), T(1); F c = dot(d, SUN), pR = phaseR(c), pM = hg(c, GM), prev = 0;
  for (int i = 0; i < N; i++) {
    F e = (F)(i + 1) / N; e = e * e * far; F st = e - prev, q = prev + st * 0.5f; prev = e; V p = o + d * q; F r = len(p); Air a = air(r - RE); F ms = dot(p, SUN) / r;
    V sun = clearAt(r, ms), many = manyAt(r, ms), S = (a.sR * pR + V(a.sM * pM)) * sun + (a.sR + V(a.sM)) * many, Ts = vexp(a.ext * -st);
    L = L + T * S * (V(1) - Ts) * V(1 / max(1e-9f, a.ext.x), 1 / max(1e-9f, a.ext.y), 1 / max(1e-9f, a.ext.z)); T = T * Ts;
  }
  if (left) *left = T; return L * E0;
}

// ---- noise that repeats ---------------------------------------------------------------------------------
static uint32_t hashi(int x, int y, int z, int s) { uint32_t h = x * 374761393u + y * 668265263u + z * 2147483647u + s * 1274126177u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; h *= 2246822519u; return h ^ (h >> 13); }
static F rnd(int x, int y, int z, int s) { return (hashi(x, y, z, s) & 0xffffff) / 16777216.f; }
static int md(int a, int n) { a %= n; return a < 0 ? a + n : a; }
static F combed(V p, int nx, int nz, int s) {   // flat gradient noise, nx by nz cells a tile
  int i = (int)floorf(p.x), k = (int)floorf(p.z); F u = p.x - i, w = p.z - k, a[2][2];
  for (int c = 0; c < 2; c++) for (int q = 0; q < 2; q++) { F t = rnd(md(i + q, nx), 7, md(k + c, nz), s) * 2 * PI; a[c][q] = cosf(t) * (u - q) + sinf(t) * (w - c); }
  F U = u * u * u * (u * (u * 6 - 15) + 10), X = w * w * w * (w * (w * 6 - 15) + 10); return mix(mix(a[0][0], a[0][1], U), mix(a[1][0], a[1][1], U), X) * 1.5f;
}
static F grad(V p, int n, int s) {          // gradient noise, n cells a tile, -1..1
  int i = (int)floorf(p.x), j = (int)floorf(p.y), k = (int)floorf(p.z); F u = p.x - i, v = p.y - j, w = p.z - k, a[2][2][2];
  for (int c = 0; c < 2; c++) for (int b = 0; b < 2; b++) for (int q = 0; q < 2; q++) { int X = md(i + q, n), Y = md(j + b, n), Z = md(k + c, n); F t = rnd(X, Y, Z, s) * 2 * PI, y = rnd(X, Y, Z, s + 1) * 2 - 1, r = sqrtf(max(0.f, 1 - y * y)); a[c][b][q] = cosf(t) * r * (u - q) + y * (v - b) + sinf(t) * r * (w - c); }
  F U = u * u * u * (u * (u * 6 - 15) + 10), W = v * v * v * (v * (v * 6 - 15) + 10), X = w * w * w * (w * (w * 6 - 15) + 10);
  return mix(mix(mix(a[0][0][0], a[0][0][1], U), mix(a[0][1][0], a[0][1][1], U), W), mix(mix(a[1][0][0], a[1][0][1], U), mix(a[1][1][0], a[1][1][1], U), W), X) * 1.6f;
}
static F cells(V p, int n, int s) {         // 1 at the middle of a cell, 0 between cells
  int i = (int)floorf(p.x), j = (int)floorf(p.y), k = (int)floorf(p.z); F m = 9;
  for (int c = -1; c < 2; c++) for (int b = -1; b < 2; b++) for (int a = -1; a < 2; a++) { int X = md(i + a, n), Y = md(j + b, n), Z = md(k + c, n); V q(i + a + rnd(X, Y, Z, s), j + b + rnd(X, Y, Z, s + 1), k + c + rnd(X, Y, Z, s + 2)); q = q - p; m = min(m, dot(q, q)); }
  return 1 - min(1.f, sqrtf(m));
}
enum { NB = 192, ND = 96, NM = 512 };      // at least six dots to the smallest cell of noise: with two, clouds come out square
static vector<F> BASE(NB* NB* NB), FINE(ND* ND* ND), FIELD(NM* NM), COMB(NM* NM);
static F remap(F x, F a, F b, F c, F d) { return c + (x - a) / (b - a) * (d - c); }
static void noises(int seed) {
  #pragma omp parallel for schedule(dynamic)
  for (int k = 0; k < NB; k++) for (int j = 0; j < NB; j++) for (int i = 0; i < NB; i++) {
    V p((F)i / NB, (F)j / NB, (F)k / NB); F g = 0, a = 0.5f; for (int o = 0, n = 4; o < 4; o++, n *= 2, a *= 0.5f) g += a * grad(p * n, n, seed + o * 7);
    F w = cells(p * 4, 4, seed + 50) * 0.625f + cells(p * 8, 8, seed + 60) * 0.25f + cells(p * 16, 16, seed + 70) * 0.125f;
    BASE[(k * NB + j) * NB + i] = cl(remap(g * 0.5f + 0.5f, w - 1, 1, 0, 1) );
  }
  #pragma omp parallel for schedule(dynamic)
  for (int k = 0; k < ND; k++) for (int j = 0; j < ND; j++) for (int i = 0; i < ND; i++) { V p((F)i / ND, (F)j / ND, (F)k / ND); FINE[(k * ND + j) * ND + i] = cells(p * 4, 4, seed + 80) * 0.55f + cells(p * 8, 8, seed + 90) * 0.29f + cells(p * 16, 16, seed + 100) * 0.16f; }
  #pragma omp parallel for schedule(dynamic)
  for (int j = 0; j < NM; j++) for (int i = 0; i < NM; i++) {
    V p((F)i / NM, 0.37f, (F)j / NM); F g = 0, a = 0.5f; for (int o = 0, n = 4; o < 5; o++, n *= 2, a *= 0.52f) g += a * grad(V(p.x * n, 0.5f, p.z * n), n, seed + 200 + o * 7); FIELD[j * NM + i] = g;
    F h = 0; a = 0.5f; for (int o = 0, n = 2; o < 7; o++, n *= 2, a *= 0.60f) h += a * combed(V((p.x + 0.06f * g) * n, 0.5f, (p.z + 0.02f * g) * n * 5), n, n * 5, seed + 300 + o * 7); COMB[j * NM + i] = h;
  }
}
static F vol(const vector<F>& A, int n, V p) {
  F x = (p.x - floorf(p.x)) * n, y = (p.y - floorf(p.y)) * n, z = (p.z - floorf(p.z)) * n; int i = min((int)x, n - 1), j = min((int)y, n - 1), k = min((int)z, n - 1); F u = x - i, v = y - j, w = z - k; int i1 = (i + 1) % n, j1 = (j + 1) % n, k1 = (k + 1) % n;
  #define A_(a, b, c) A[((c) * n + (b)) * n + (a)]
  return mix(mix(mix(A_(i, j, k), A_(i1, j, k), u), mix(A_(i, j1, k), A_(i1, j1, k), u), v), mix(mix(A_(i, j, k1), A_(i1, j, k1), u), mix(A_(i, j1, k1), A_(i1, j1, k1), u), v), w);
}
static F map2(const vector<F>& A, F x, F y) { x = (x - floorf(x)) * NM; y = (y - floorf(y)) * NM; int i = min((int)x, NM - 1), j = min((int)y, NM - 1); F u = x - i, v = y - j; int i1 = (i + 1) % NM, j1 = (j + 1) % NM; return mix(mix(A[j * NM + i], A[j * NM + i1], u), mix(A[j1 * NM + i], A[j1 * NM + i1], u), v); }

// ---- the clouds -----------------------------------------------------------------------------------------
static F C0, C1, COVER, THICK, SIZE, TOWER, RAGGED; static F LEAST = 0; static F CX, CZ;
static F cloud(V p, F h, bool fine) {       // p in km over the ground (x east, z south), h its height
  F q = (h - C0) / (C1 - C0); if (q <= 0 || q >= 1) return 0;
  F f = map2(FIELD, (p.x + CX) / (26 * SIZE), (p.z + CZ) / (26 * SIZE)), f2 = map2(FIELD, (p.x + CX) / (9 * SIZE) + 0.4f, (p.z + CZ) / (9 * SIZE) + 0.1f), cover = COVER + 0.62f * f + 0.30f * f2;   // fields of cloud, and gaps
  if (LEAST > 0) cover *= ss(LEAST, 2 * LEAST, cover);      // none so small that they look like crumbs
  F tall = cl(0.42f + TOWER * (f + 0.6f * f2)), up = ss(0, 0.07f, q) * ss(tall, tall * 0.35f, q); if (cover <= 0 || up <= 0) return 0;
  F b = vol(BASE, NB, V((p.x + CX) / (4.6f * SIZE), h / (4.6f * SIZE), (p.z + CZ) / (4.6f * SIZE))), d = remap(b * up, 1 - cl(cover), 1, 0, 1); if (d <= 0) return 0;
  if (fine) {   // knobs on knobs: hollows between them, eaten into the edge
    V k((p.x + CX) / (1.5f * SIZE), h / (1.5f * SIZE), (p.z + CZ) / (1.5f * SIZE)); F e = vol(FINE, ND, k) * 0.62f + vol(FINE, ND, k * 3.7f) * 0.38f; e = 1 - e; e = mix(1 - e, e, cl(q * 5));
    d = remap(d, cl(e * RAGGED * (1 - 0.6f * cl(d * 1.5f))), 1, 0, 1); if (d <= 0) return 0;
  }
  return cl(d * 3.2f) * THICK * mix(0.6f, 1.2f, q);
}
static V SKYUP, SKYLOW;                      // what the sky above and the land below give a cloud
static V heaps(V o, V d, V behind, F& left, F jitter) {
  F r = len(o), mu = dot(o, d) / r; left = 1; if (d.y < 0.004f) return V(0);
  F a = toTop(r, mu, RE + C0), b = toTop(r, mu, RE + C1), far = one("farthest", 90); if (a > far) return V(0); b = min(b, min(far, a + 26)); if (b - a < 0.05f) return V(0);      // a step too small to add to the distance would never end
  const int N = 150; F st = (b - a) / N, c = dot(d, SUN); V L(0); F T = 1, dist = 0, sum = 0;
  F lob[4], G = 0.62f; { F g = 1; for (int i = 0; i < 4; i++, g *= 0.55f) lob[i] = mix(hg(c, G * g), hg(c, -0.22f * g), 0.28f); }
  V sunC = clearAt(RE + C1, dot(norm(o + d * a), SUN)) * E0;
  bool in = false; int none = 0;
  for (F t = a + st * jitter; t < b; ) {
    V p = o + d * t; F h = len(p) - RE; F q = cloud(p, h, true);
    if (q <= 0) { if (++none > 5) in = false; t += in ? st : st * 2; continue; } if (!in) { in = true; none = 0; t -= st; continue; } none = 0;
    F od = 0, s0 = 0; for (int k = 0; k < 7; k++) { F s1 = 0.055f * powf(1.85f, k + 1) * SIZE, m = (s0 + s1) * 0.5f; V l = p + SUN * m; od += cloud(l, len(l) - RE, k < 3) * (s1 - s0); s0 = s1; }
    F lit = 0, A = 1, B = 1; for (int i = 0; i < 4; i++) { lit += A * expf(-od * B) * lob[i]; A *= 0.62f; B *= 0.36f; }
    F hq = (h - C0) / (C1 - C0); V S = sunC * (lit * (1 - 0.55f * expf(-q * 0.22f * 2)) * 1.6f) + (SKYUP * mix(0.42f, 1.0f, hq) + SKYLOW * mix(0.55f, 0.12f, hq)) * (0.62f / (4 * PI) * 4);
    F e = expf(-q * st); L = L + S * (T * (1 - e)); dist += t * T * (1 - e); sum += T * (1 - e); T *= e; t += st; if (T < 0.006f) { T = 0; break; }
  }
  left = T; if (sum <= 1e-4f) { left = 1; return V(0); }
  F k = expf(-powf(dist / sum / one("fade", 34), 1.35f)); return mix(behind * sum, L, k);
}
static V view(V d, F jitter) {
  V o(0, RE + 0.12f, 0); F r = len(o); bool g = d.y < 0; V dd = d; if (g) dd = norm(V(d.x, 0.0006f, d.z));
  V L = aglow(o, dd, toTop(r, dot(o, dd) / r, RA), nullptr); F ex = one("rich", 0); if (ex) { F l = dot(L, V(0.3f, 0.5f, 0.2f)); L = mix(V(l), L, 1 + ex); L = V(max(L.x, 0.f), max(L.y, 0.f), max(L.z, 0.f)); }
  // high combed cloud
  F thin = one("comb", 0.4f); if (thin > 0 && dd.y > 0.02f) {
    F t = toTop(r, dd.y, RE + 9.5f); V p = o + dd * t; F a = one("combturn", 0.5f), x = p.x * cosf(a) + p.z * sinf(a), z = -p.x * sinf(a) + p.z * cosf(a), w = map2(COMB, x / 90 + 0.13f, z / 60 + 0.4f) * 0.75f + map2(FIELD, p.x / 70 + 0.6f, p.z / 70) * 0.55f;
    F k = cl(w * 1.5f + 0.10f) * thin * ss(0.03f, 0.22f, dd.y), c = dot(dd, SUN); V lit = clearAt(RE + 9.5f, dot(norm(p), SUN)) * E0 * (0.10f + 0.55f * hg(c, 0.6f)) + SKYUP * 0.25f; L = mix(L, L * 0.55f + lit, k);
  }
  if (COVER > -1) { F left; V c = heaps(o, dd, L, left, jitter); L = L * left + c; }
  if (g) { V low = three("under", V(0.3f, 0.27f, 0.2f)); F s = ss(0, -0.055f, d.y); L = mix(L, low, s); }
  return L;
}
int main(int n, char** a) {
  { ifstream f(a[1]); string l; while (getline(f, l)) { stringstream s(l); string k; F v; if (!(s >> k) || k[0] == '#') continue; while (s >> v) SET[k].push_back(v); } }
  F az = one("azimuth", 55) * PI / 180, el = one("height", 35) * PI / 180; SUN = V(sinf(az) * cosf(el), sinf(el), -cosf(az) * cosf(el)); E0 = three("sun", V(1.0f, 0.97f, 0.92f)) * one("power", 20);
  BM *= one("dust", 1); GM = one("forward", 0.78f); HM = one("dustheight", 1.2f); C0 = one("base", 1.15f); C1 = one("top", 3.0f); COVER = one("cover", 0.42f); LEAST = one("least", 0); THICK = one("thick", 26); SIZE = one("size", 1); TOWER = one("tower", 0.9f); RAGGED = one("ragged", 0.55f); CX = one("east", 0); CZ = one("south", 0);
  tables(); noises((int)one("seed", 3));
  { V s(0); int m = 0; for (int i = 0; i < 400; i++) { F y = (i + 0.5f) / 400, t = i * 2.399963f, r = sqrtf(1 - y * y); V d(cosf(t) * r, y, sinf(t) * r); V o(0, RE + 0.12f, 0); s = s + aglow(o, d, toTop(len(o), y, RA), nullptr); m++; } SKYUP = s * (1.f / m) * three("cloudsky", V(1)); SKYLOW = (clearAt(RE + 0.1f, SUN.y) * E0 * (max(SUN.y, 0.f) / PI) + SKYUP) * three("ground", V(0.3f, 0.27f, 0.2f)); }
  string out = a[2]; int spp = (int)one("samples", 2);
  auto run = [&](const char* name, int W, int H, bool dome) {
    F low = one("low", -4), bend = one("bend", 1.35f); vector<F> I(W * H * 3);
    #pragma omp parallel for schedule(dynamic, 4)
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
      V s(0); for (int k = 0; k < spp; k++) {
        F j = rnd(x, y, k, 5), u = (x + (spp > 1 ? rnd(x, y, k, 6) : 0.5f)) / W, v = (y + (spp > 1 ? (k + rnd(x, y, k, 7)) / spp : 0.5f)) / H, A = (u - 0.5f) * 2 * PI, E = dome ? (low + (90 - low) * powf(1 - v, bend)) * PI / 180 : PI / 2 - v * PI;
        s = s + view(V(sinf(A) * cosf(E), sinf(E), -cosf(A) * cosf(E)), j);
      }
      s = s * (1.f / spp); I[(y * W + x) * 3] = s.x; I[(y * W + x) * 3 + 1] = s.y; I[(y * W + x) * 3 + 2] = s.z;
    }
    ofstream f(out + "/" + name, ios::binary); f.write((char*)I.data(), I.size() * 4); printf("%s %d x %d\n", name, W, H);
  };
  int w = (int)one("wide", 4096); if (w > 0) { run("dome.raw", w, w / 4, true); run("round.raw", 1024, 512, false); }
  if (SET.count("window")) {   // left, right, low, high in degrees and dots a degree: a closer look, for what hangs behind a landmark
    const vector<F>& q = SET["window"]; int W = (int)lroundf((q[1] - q[0]) * q[4]), H = (int)lroundf((q[3] - q[2]) * q[4]); vector<F> I(W * H * 3);
    #pragma omp parallel for schedule(dynamic, 4)
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
      V s(0); for (int k = 0; k < spp; k++) { F A = mix(q[0], q[1], (x + rnd(x, y, k, 6)) / W) * PI / 180, E = mix(q[3], q[2], (y + (k + rnd(x, y, k, 7)) / spp) / H) * PI / 180; s = s + view(V(sinf(A) * cosf(E), sinf(E), -cosf(A) * cosf(E)), rnd(x, y, k, 5)); }
      s = s * (1.f / spp); I[(y * W + x) * 3] = s.x; I[(y * W + x) * 3 + 1] = s.y; I[(y * W + x) * 3 + 2] = s.z;
    }
    ofstream f(out + "/window.raw", ios::binary); f.write((char*)I.data(), I.size() * 4); printf("window.raw %d x %d\n", W, H);
  }
  V t = clearAt(RE + 0.1f, SUN.y) * E0; printf("sun %.3f %.3f %.3f\nup %.3f %.3f %.3f\n", t.x, t.y, t.z, SKYUP.x, SKYUP.y, SKYUP.z); (void)n;
}
