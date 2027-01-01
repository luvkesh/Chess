// Clouds that lie in a landscape: rays are followed through them as far as the picture's own things allow.
//   mist SETTINGS W H LEFT RIGHT LOW HIGH < distances > light
// distances: W x H floats, how far away what the picture shows is (0: nothing, the sky), rows from the top; light: W x H x 4
// floats, what the clouds add, and how much of what is behind them comes through. Bearings and heights in degrees.
// SETTINGS, one a line (all in the landscape's units, x east, y up, z south, the eye at 0):
//   sun x y z  r g b      the way to it, its light        sky r g b      the light from above        from r g b   from below
//   sea level swell size  how high the clouds stand that fill the valleys, how much that varies, over how far
//   thick k               how much a unit of cloud swallows            grain size deep     its billows: how wide, how deep
//   rise x z reach high   where the sea stands higher (or, high < 0, lower)
//   puff x y z rx ry rz k a cloud on its own                           ends far
//   air r g b reach g     the haze that glows towards the sun: over how far it hides what is behind it, how narrow its glow is
//   glare k             clouds towards the sun are k times as bright as they would be (an eye that looks there narrows)
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <string>
#include <iostream>
#include <fstream>
#include <sstream>
#include <algorithm>
using namespace std;
typedef float F;
struct V { F x, y, z; };
static V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static V operator*(V a, F k) { return {a.x * k, a.y * k, a.z * k}; }
static F dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static F ease(F a, F b, F x) { F t = min(max((x - a) / (b - a), 0.f), 1.f); return t * t * (3 - 2 * t); }

// a cube of gradient noise that repeats, eight cells a side
enum { N = 128, CELLS = 16 };
static vector<F> CUBE(N * N * N);
static unsigned hash3(int x, int y, int z) { unsigned h = x * 374761393u + y * 668265263u + z * 2147483647u + 1274126177u; h = (h ^ (h >> 13)) * 1274126177u; return h ^ (h >> 16); }
static F corner(int i, int j, int k, F x, F y, F z) { unsigned h = hash3(i % CELLS, j % CELLS, k % CELLS); F a = (h & 1023) / 1023.f * 6.2831853f, c = ((h >> 10) & 1023) / 511.5f - 1, s = sqrt(max(0.f, 1 - c * c)); return cos(a) * s * x + sin(a) * s * y + c * z; }
static void fill() {
#pragma omp parallel for
  for (int k = 0; k < N; k++) for (int j = 0; j < N; j++) for (int i = 0; i < N; i++) {
    F x = i * (F)CELLS / N, y = j * (F)CELLS / N, z = k * (F)CELLS / N; int a = x, b = y, c = z; x -= a; y -= b; z -= c;
    auto q = [](F t) { return t * t * t * (t * (t * 6 - 15) + 10); }; F u = q(x), v = q(y), w = q(z), s = 0;
    for (int n = 0; n < 8; n++) { int p = n & 1, r = (n >> 1) & 1, t = n >> 2; s += (p ? u : 1 - u) * (r ? v : 1 - v) * (t ? w : 1 - w) * corner(a + p, b + r, c + t, x - p, y - r, z - t); }
    CUBE[(k * N + j) * N + i] = s * 1.9f;
  }
}
static F noise(F x, F y, F z) {          // one unit: one cell
  const F K = (F)N / CELLS; x *= K; y *= K; z *= K; F fx = floor(x), fy = floor(y), fz = floor(z); int i = (int)fx & (N - 1), j = (int)fy & (N - 1), k = (int)fz & (N - 1), i1 = (i + 1) & (N - 1), j1 = (j + 1) & (N - 1), k1 = (k + 1) & (N - 1); x -= fx; y -= fy; z -= fz;
  auto c = [&](int a, int b, int d) { return CUBE[(d * N + b) * N + a]; };
  F p = c(i, j, k) * (1 - x) + c(i1, j, k) * x, q = c(i, j1, k) * (1 - x) + c(i1, j1, k) * x, r = c(i, j, k1) * (1 - x) + c(i1, j, k1) * x, s = c(i, j1, k1) * (1 - x) + c(i1, j1, k1) * x;
  return (p * (1 - y) + q * y) * (1 - z) + (r * (1 - y) + s * y) * z;
}
struct Rise { F x, z, reach, high; };
struct Puff { V at, r; F k; };
static V SUN{0, 1, 0}, LIGHT{9, 8, 7}, SKY{1, 1.4f, 2}, UNDER{.4f, .5f, .6f};
static V AIR{0, 0, 0}; static F REACH = 1e9f, GLOW = .6f, GLARE = 1;
static F LEVEL = -120, SWELL = 40, WIDE = 900, THICK = .02f, GRAIN = 120, DEEP = 60, ENDS = 9000;
static vector<Rise> RISES; static vector<Puff> PUFFS;

static F top(F x, F z) {
  F y = LEVEL + SWELL * (noise(x / WIDE, 3.7f, z / WIDE) + .5f * noise(x / WIDE * 2.3f, 9.1f, z / WIDE * 2.3f));
  for (auto& r : RISES) { F dx = x - r.x, dz = z - r.z; y += r.high * exp(-(dx * dx + dz * dz) / (2 * r.reach * r.reach)); }
  return y;
}
static F cloud(V p, bool fine) {          // how thick the cloud is there: 0..1
  F h = top(p.x, p.z) - p.y, k = 0; bool near = h > -1.6f * DEEP; for (auto& q : PUFFS) near |= fabs(p.x - q.at.x) < q.r.x * 1.5f && fabs(p.y - q.at.y) < q.r.y * 1.6f && fabs(p.z - q.at.z) < q.r.z * 1.5f;
  if (!near) return 0;
  F g = 1 / GRAIN, n = noise(p.x * g, p.y * g * 1.25f, p.z * g) + .5f * noise(p.x * g * 2.1f + 5, p.y * g * 2.4f, p.z * g * 2.1f); if (fine) n += .27f * noise(p.x * g * 4.6f, p.y * g * 5, p.z * g * 4.6f + 7) + .15f * noise(p.x * g * 9.7f, p.y * g * 10, p.z * g * 9.7f);
  k = ease(0, 1, (h + DEEP * n) / (DEEP * .62f));
  for (auto& q : PUFFS) {
    V d{(p.x - q.at.x) / q.r.x, (p.y - q.at.y) / q.r.y, (p.z - q.at.z) / q.r.z}; F e = 1 - dot(d, d); if (e < -1.4f) continue;
    F w = 1 / (q.r.y * 1.5f), m = noise(p.x * w + 11, p.y * w, p.z * w) + .55f * noise(p.x * w * 2.2f, p.y * w * 2.3f + 5, p.z * w * 2.2f); if (fine) m += .3f * noise(p.x * w * 4.9f, p.y * w * 5, p.z * w * 4.9f + 3) + .16f * noise(p.x * w * 11, p.y * w * 11, p.z * w * 11);
    k = max(k, q.k * ease(0, 1, (e * .8f + 1.35f * m - .22f) * 1.3f)); }
  return k;
}
int main(int argc, char** argv) {
  { ifstream f(argv[1]); string s, w; while (getline(f, s)) { istringstream i(s); if (!(i >> w)) continue;
      if (w == "sun") i >> SUN.x >> SUN.y >> SUN.z >> LIGHT.x >> LIGHT.y >> LIGHT.z; else if (w == "sky") i >> SKY.x >> SKY.y >> SKY.z; else if (w == "from") i >> UNDER.x >> UNDER.y >> UNDER.z;
      else if (w == "sea") i >> LEVEL >> SWELL >> WIDE; else if (w == "thick") i >> THICK; else if (w == "grain") i >> GRAIN >> DEEP; else if (w == "ends") i >> ENDS; else if (w == "glare") i >> GLARE; else if (w == "air") i >> AIR.x >> AIR.y >> AIR.z >> REACH >> GLOW;
      else if (w == "rise") { Rise r; i >> r.x >> r.z >> r.reach >> r.high; RISES.push_back(r); } else if (w == "puff") { Puff q; i >> q.at.x >> q.at.y >> q.at.z >> q.r.x >> q.r.y >> q.r.z >> q.k; PUFFS.push_back(q); } } }
  int W = atoi(argv[2]), H = atoi(argv[3]); F L = atof(argv[4]), R = atof(argv[5]), LO = atof(argv[6]), HI = atof(argv[7]); const F RAD = 3.14159265f / 180;
  SUN = SUN * (1 / sqrt(dot(SUN, SUN))); fill(); vector<F> D(W * H), O(W * H * 4); if (fread(D.data(), 4, W * H, stdin) != (size_t)W * H) return 1;
  F ceiling = LEVEL + SWELL * 1.6f + DEEP * 1.6f; for (auto& r : RISES) ceiling = max(ceiling, LEVEL + SWELL * 1.6f + DEEP * 1.6f + r.high); for (auto& q : PUFFS) ceiling = max(ceiling, q.at.y + q.r.y * 1.6f);
#pragma omp parallel for schedule(dynamic, 4)
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) {
    F az = (L + (i + .5f) / W * (R - L)) * RAD, el = (HI - (j + .5f) / H * (HI - LO)) * RAD, far = D[j * W + i]; if (far <= 0) far = ENDS; V d{(F)(sin(az) * cos(el)), (F)sin(el), (F)(-cos(az) * cos(el))};
    F mu = dot(d, SUN); auto hg = [](F m, F g) { return (1 - g * g) / pow(1 + g * g - 2 * g * m, 1.5f); }; F ph[3]; for (int o = 0; o < 3; o++) { F q = pow(.55f, o); ph[o] = .70f * hg(mu, .62f * q) + .30f * hg(mu, -.25f * q); }
    F T = 1, t = 25 + 9 * ((hash3(i, j, 5) & 1023) / 1023.f); V C{0, 0, 0};
    while (t < far && T > .004f) {
      V p = d * t; if (d.y >= 0 && p.y > ceiling) break;
      F ds = min(max(t * .014f, 4.f), 46.f), k = cloud(p, true); if (k <= 0) { F gap = p.y - top(p.x, p.z) - 1.6f * DEEP; t += PUFFS.empty() ? max(ds, min(gap * .6f, 90.f)) : ds * 1.3f; continue; }
      ds = min(ds, far - t + .01f); F s = THICK * k, a = exp(-s * ds), od = 0, step = 14, q = 6; for (int n = 0; n < 6; n++) { od += THICK * cloud(p + SUN * (q + step * .5f), n < 3) * step; q += step; step *= 1.75f; }
      F e = 0, w = 1, b = 1; for (int o = 0; o < 3; o++) { e += w * ph[o] * exp(-od * b); w *= .50f; b *= .36f; }
      F up = exp(-.62f * THICK * (cloud({p.x, p.y + 18, p.z}, true) * 36 + cloud({p.x, p.y + 66, p.z}, false) * 62)), deep = exp(-max(0.f, top(p.x, p.z) - p.y) / 90);
      V in = LIGHT * (e * .25f) + SKY * (.10f + .80f * up * (.35f + .65f * deep)) + UNDER * (.30f * (1 - .6f * up));
      C = C + in * (T * (1 - a)); T *= a; t += ds;
    }
    C = C * (1 + (GLARE - 1) * ease(-.2f, .8f, (d.x * SUN.x + d.z * SUN.z) / sqrt((d.x * d.x + d.z * d.z) * (SUN.x * SUN.x + SUN.z * SUN.z) + 1e-9f)));
    if (D[j * W + i] > 0) { F h = (1 - exp(-far / REACH)) * hg(mu, GLOW) / hg(1, GLOW); C = C + AIR * (T * h); T *= 1 - h; }
    F* o = &O[(j * W + i) * 4]; o[0] = C.x; o[1] = C.y; o[2] = C.z; o[3] = T;
  }
  fwrite(O.data(), 4, O.size(), stdout); return 0;
}
