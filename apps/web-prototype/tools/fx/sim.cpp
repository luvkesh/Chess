// Fire, dust and ink for the effects: a small 3D fluid worked out once and drawn to a film strip.
//   g++ -O3 -march=native -fopenmp sim.cpp -o sim
//   ./sim KIND OUT.raw [n cells across] [px a frame] [frames]      KIND: fire | flame | dust | ink
// A frame is px x px x 4 floats: heat, light from the upper left, light from above, how much it hides.
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <cstring>
#include <string>
#include <vector>
#include <algorithm>
#include <functional>
using namespace std; typedef vector<float> F;
static int NX, NY, NZ; static float H;   // cells, and the size of one in board squares
static inline float cl(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float sm(float a, float b, float x) { float t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
struct G { int nx, ny, nz; F d; void init(int a, int b, int c, float v = 0) { nx = a; ny = b; nz = c; d.assign((size_t)a * b * c, v); }
  inline float &at(int i, int j, int k) { return d[i + (size_t)nx * (j + (size_t)ny * k)]; } inline float at(int i, int j, int k) const { return d[i + (size_t)nx * (j + (size_t)ny * k)]; }
  inline float cla(int i, int j, int k) const { return at(i < 0 ? 0 : i >= nx ? nx - 1 : i, j < 0 ? 0 : j >= ny ? ny - 1 : j, k < 0 ? 0 : k >= nz ? nz - 1 : k); }
  // value at a place given in cells of this grid (sample 0 sits at 0); the smallest and largest around it
  inline float tri(float x, float y, float z, float *lo = 0, float *hi = 0) const { x = cl(x, 0, nx - 1.001f); y = cl(y, 0, ny - 1.001f); z = cl(z, 0, nz - 1.001f); int i = (int)x, j = (int)y, k = (int)z; float a = x - i, b = y - j, c = z - k; size_t o = i + (size_t)nx * (j + (size_t)ny * k), Y = nx, Z = (size_t)nx * ny; const float *p = &d[o];
    float v0 = p[0], v1 = p[1], v2 = p[Y], v3 = p[Y + 1], v4 = p[Z], v5 = p[Z + 1], v6 = p[Z + Y], v7 = p[Z + Y + 1]; if (lo) { *lo = min(min(min(v0, v1), min(v2, v3)), min(min(v4, v5), min(v6, v7))); *hi = max(max(max(v0, v1), max(v2, v3)), max(max(v4, v5), max(v6, v7))); }
    return ((v0 * (1 - a) + v1 * a) * (1 - b) + (v2 * (1 - a) + v3 * a) * b) * (1 - c) + ((v4 * (1 - a) + v5 * a) * (1 - b) + (v6 * (1 - a) + v7 * a) * b) * c; } };
static G u, v, w, T, S, Q, P, D, BO, BD2, tmp1, tmp2; static bool BODY = false; // speeds on the faces, heat, smoke, fuel, pressure, divergence
// speed at a place, in cells (the middle of cell 0 is 0.5)
static inline void vel(float x, float y, float z, float &a, float &b, float &c) { a = u.tri(x, y - .5f, z - .5f); b = v.tri(x - .5f, y, z - .5f); c = w.tri(x - .5f, y - .5f, z); }
static inline void back(float &x, float &y, float &z, float s) { float a, b, c; vel(x, y, z, a, b, c); float X = x - .5f * s * a, Y = y - .5f * s * b, Z = z - .5f * s * c; vel(X, Y, Z, a, b, c); x -= s * a; y -= s * b; z -= s * c; }
// carry a grid along: there, back again, and half the difference put right (kept between its neighbours)
static void carry(G &g, float ox, float oy, float oz, float s, bool sharp = true) { G &f = tmp1, &r = tmp2; f.init(g.nx, g.ny, g.nz); 
#pragma omp parallel for schedule(static)
  for (int k = 0; k < g.nz; k++) for (int j = 0; j < g.ny; j++) for (int i = 0; i < g.nx; i++) { float x = i + ox, y = j + oy, z = k + oz; back(x, y, z, s); f.at(i, j, k) = g.tri(x - ox, y - oy, z - oz); }
  if (!sharp) { g.d.swap(f.d); return; } r.init(g.nx, g.ny, g.nz);
#pragma omp parallel for schedule(static)
  for (int k = 0; k < g.nz; k++) for (int j = 0; j < g.ny; j++) for (int i = 0; i < g.nx; i++) { float x = i + ox, y = j + oy, z = k + oz; back(x, y, z, -s); float b = f.tri(x - ox, y - oy, z - oz), lo, hi; x = i + ox; y = j + oy; z = k + oz; back(x, y, z, s); g.tri(x - ox, y - oy, z - oz, &lo, &hi); r.at(i, j, k) = cl(f.at(i, j, k) + .5f * (g.at(i, j, k) - b), lo, hi); }
  g.d.swap(r.d); }
// pressure: open at the sides and the top, a floor below. Multigrid.
struct L { int a, b, c; G p, r; }; static vector<L> mg; static float DN = 9, FU = 1.0f, DR = 1.6f, BR = 6, BT = 2.4f, BS = 1.1f, BD = 1.5f, CL0 = .45f, CL1 = 1.35f, BU = 8.5f, WH = .06f; static void par(const char *n, float &v) { const char *e = getenv(n); if (e) v = atof(e); } static bool FLOOR = true;
// the pressure is nought on the open faces themselves, so beyond them it mirrors with its sign turned; at the floor it simply repeats
static inline float pg(const L &l, int i, int j, int k) { float s = 1; if (i < 0) { i = 0; s = -s; } else if (i >= l.a) { i = l.a - 1; s = -s; } if (j < 0) { j = 0; if (!FLOOR) s = -s; } else if (j >= l.b) { j = l.b - 1; s = -s; } if (k < 0) { k = 0; s = -s; } else if (k >= l.c) { k = l.c - 1; s = -s; } return s * l.p.at(i, j, k); }
static inline void row(const L &l, int i, int j, int k, float &s, float &m) { s = 0; m = 6; if (i > 0) s += l.p.at(i - 1, j, k); else m += 1; if (i < l.a - 1) s += l.p.at(i + 1, j, k); else m += 1; if (j > 0) s += l.p.at(i, j - 1, k); else m += FLOOR ? -1 : 1; if (j < l.b - 1) s += l.p.at(i, j + 1, k); else m += 1; if (k > 0) s += l.p.at(i, j, k - 1); else m += 1; if (k < l.c - 1) s += l.p.at(i, j, k + 1); else m += 1; }
static void smooth(L &l, int n, float h2) { for (int it = 0; it < n * 2; it++) { int col = it & 1;
#pragma omp parallel for schedule(static)
  for (int k = 0; k < l.c; k++) for (int j = 0; j < l.b; j++) for (int i = (j + k + col) & 1; i < l.a; i += 2) { float s, m; row(l, i, j, k, s, m); l.p.at(i, j, k) = (s - h2 * l.r.at(i, j, k)) / m; } } }
static void cyc(size_t q, float h2) { L &l = mg[q]; if (q + 1 == mg.size()) { smooth(l, 30, h2); return; } smooth(l, 2, h2); L &m = mg[q + 1];
#pragma omp parallel for schedule(static)
  for (int k = 0; k < m.c; k++) for (int j = 0; j < m.b; j++) for (int i = 0; i < m.a; i++) { float s = 0; for (int z = 0; z < 2; z++) for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) { int I = 2 * i + x, J = 2 * j + y, K = 2 * k + z; float e, n; row(l, I, J, K, e, n); s += l.r.at(I, J, K) - (e - n * l.p.at(I, J, K)) / h2; } m.r.at(i, j, k) = s / 8; m.p.at(i, j, k) = 0; }
  cyc(q + 1, h2 * 4);
#pragma omp parallel for schedule(static)
  for (int k = 0; k < l.c; k++) for (int j = 0; j < l.b; j++) for (int i = 0; i < l.a; i++) { int I = i >> 1, J = j >> 1, K = k >> 1, x = i & 1 ? 1 : -1, y = j & 1 ? 1 : -1, z = k & 1 ? 1 : -1; l.p.at(i, j, k) += (27 * pg(m, I, J, K) + 9 * (pg(m, I + x, J, K) + pg(m, I, J + y, K) + pg(m, I, J, K + z)) + 3 * (pg(m, I + x, J + y, K) + pg(m, I + x, J, K + z) + pg(m, I, J + y, K + z)) + pg(m, I + x, J + y, K + z)) / 64; }
  smooth(l, 2, h2); }
static void project() { L &l = mg[0];
#pragma omp parallel for schedule(static)
  for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) l.r.at(i, j, k) = (u.at(i + 1, j, k) - u.at(i, j, k) + v.at(i, j + 1, k) - v.at(i, j, k) + w.at(i, j, k + 1) - w.at(i, j, k)) - D.at(i, j, k);
  for (int q = 0; q < 2; q++) cyc(0, 1);
#pragma omp parallel for schedule(static)
  for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i <= NX; i++) u.at(i, j, k) -= pg(l, i, j, k) - pg(l, i - 1, j, k);
#pragma omp parallel for schedule(static)
  for (int k = 0; k < NZ; k++) for (int j = 0; j <= NY; j++) for (int i = 0; i < NX; i++) { if (j == 0 && FLOOR) { v.at(i, 0, k) = 0; continue; } v.at(i, j, k) -= pg(l, i, j, k) - pg(l, i, j - 1, k); }
#pragma omp parallel for schedule(static)
  for (int k = 0; k <= NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) w.at(i, j, k) -= pg(l, i, j, k) - pg(l, i, j, k - 1); }
static void block() { if (!BODY) return;
#pragma omp parallel for schedule(static)
  for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) if (BO.at(i, j, k) > .5f) { u.at(i, j, k) = u.at(i + 1, j, k) = v.at(i, j, k) = v.at(i, j + 1, k) = w.at(i, j, k) = w.at(i, j, k + 1) = 0; } }
// noise
static inline float hsh(int x, int y, int z) { unsigned n = (unsigned)x * 374761393u + (unsigned)y * 668265263u + (unsigned)z * 2147483647u; n = (n ^ (n >> 13)) * 1274126177u; n ^= n >> 16; return (n & 0xffffff) / 16777215.f; }
static float no(float x, float y, float z) { int i = (int)floorf(x), j = (int)floorf(y), k = (int)floorf(z); float a = x - i, b = y - j, c = z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c); float r = 0; for (int q = 0; q < 8; q++) { int X = q & 1, Y = (q >> 1) & 1, Z = q >> 2; r += hsh(i + X, j + Y, k + Z) * (X ? a : 1 - a) * (Y ? b : 1 - b) * (Z ? c : 1 - c); } return r; }
static float fb(float x, float y, float z, int o) { float a = .5f, s = 0, t = 0; for (int i = 0; i < o; i++) { s += a * no(x, y, z); t += a; x = x * 2.03f + 11.3f; y = y * 2.03f + 5.1f; z = z * 2.03f + 7.7f; a *= .5f; } return s / t; }
// small whirls are put back in where they are lost
static void whirl(float e, const G *where, float wk) { static G cx, cy, cz, m; cx.init(NX, NY, NZ); cy.init(NX, NY, NZ); cz.init(NX, NY, NZ); m.init(NX, NY, NZ);
#pragma omp parallel for schedule(static)
  for (int k = 1; k < NZ - 1; k++) for (int j = 1; j < NY - 1; j++) for (int i = 1; i < NX - 1; i++) { auto U = [&](int a, int b, int c) { return .5f * (u.at(a, b, c) + u.at(a + 1, b, c)); }; auto V = [&](int a, int b, int c) { return .5f * (v.at(a, b, c) + v.at(a, b + 1, c)); }; auto W = [&](int a, int b, int c) { return .5f * (w.at(a, b, c) + w.at(a, b, c + 1)); }; float X = .5f * (W(i, j + 1, k) - W(i, j - 1, k) - V(i, j, k + 1) + V(i, j, k - 1)), Y = .5f * (U(i, j, k + 1) - U(i, j, k - 1) - W(i + 1, j, k) + W(i - 1, j, k)), Z = .5f * (V(i + 1, j, k) - V(i - 1, j, k) - U(i, j + 1, k) + U(i, j - 1, k)); cx.at(i, j, k) = X; cy.at(i, j, k) = Y; cz.at(i, j, k) = Z; m.at(i, j, k) = sqrtf(X * X + Y * Y + Z * Z); }
  static G fx, fy, fz; fx.init(NX, NY, NZ); fy.init(NX, NY, NZ); fz.init(NX, NY, NZ);
#pragma omp parallel for schedule(static)
  for (int k = 2; k < NZ - 2; k++) for (int j = 2; j < NY - 2; j++) for (int i = 2; i < NX - 2; i++) { float a = .5f * (m.at(i + 1, j, k) - m.at(i - 1, j, k)), b = .5f * (m.at(i, j + 1, k) - m.at(i, j - 1, k)), c = .5f * (m.at(i, j, k + 1) - m.at(i, j, k - 1)), l = sqrtf(a * a + b * b + c * c) + 1e-5f; a /= l; b /= l; c /= l; float s = e * (where ? min(1.f, where->at(i, j, k) * wk) : 1); fx.at(i, j, k) = s * (b * cz.at(i, j, k) - c * cy.at(i, j, k)); fy.at(i, j, k) = s * (c * cx.at(i, j, k) - a * cz.at(i, j, k)); fz.at(i, j, k) = s * (a * cy.at(i, j, k) - b * cx.at(i, j, k)); }
#pragma omp parallel for schedule(static)
  for (int k = 1; k < NZ; k++) for (int j = 1; j < NY; j++) for (int i = 1; i < NX; i++) { u.at(i, j, k) += .5f * (fx.at(i, j, k) + fx.at(i - 1, j, k)); v.at(i, j, k) += .5f * (fy.at(i, j, k) + fy.at(i, j - 1, k)); w.at(i, j, k) += .5f * (fz.at(i, j, k) + fz.at(i, j, k - 1)); } }
// ---- drawing one frame: straight from the front, from y0 up, WD squares wide
struct Look { float ext, glow, yc, wd, lo, hi, pitch, skin, thin, pw; };
static void draw(const Look &o, int px, float *out) { int q = 2, a = NX / q, b = NY / q, c = NZ / q; static G half, l1, l2; half.init(a, b, c); l1.init(a, b, c); l2.init(a, b, c);
#pragma omp parallel for schedule(static)
  for (int k = 0; k < c; k++) for (int j = 0; j < b; j++) for (int i = 0; i < a; i++) { float s = 0; for (int z = 0; z < q; z++) for (int y = 0; y < q; y++) for (int x = 0; x < q; x++) s += S.at(i * q + x, j * q + y, k * q + z); half.at(i, j, k) = s / (q * q * q); }
  auto lit = [&](G &l, float dx, float dy, float dz, float wide) { float n = sqrtf(dx * dx + dy * dy + dz * dz); dx /= n; dy /= n; dz /= n;
#pragma omp parallel for schedule(dynamic, 4)
    for (int k = 0; k < c; k++) for (int j = 0; j < b; j++) for (int i = 0; i < a; i++) { float s = 0, x = i, y = j, z = k, st = 1; for (int t = 0; t < 70; t++) { x += dx * st; y += dy * st; z += dz * st; if (x < 0 || y < 0 || z < 0 || x > a - 1 || y > b - 1 || z > c - 1) break; s += half.tri(x, y, z) * st; st *= wide; } l.at(i, j, k) = s * H * q; } };
  // both lights turn with the camera: one from the upper left and in front, one from straight above
  float cp = cosf(o.pitch), sp = sinf(o.pitch); lit(l1, -.55f, .72f * cp + .4f * sp, .4f * cp - .72f * sp * .3f + .1f, 1.02f); lit(l2, .05f, 1, .10f, 1.06f);
  const int ss = 2; const float stp = .75f, far = .5f * sqrtf((float)NZ * NZ + (float)NY * NY) + 4;
#pragma omp parallel for schedule(dynamic, 2)
  for (int Y = 0; Y < px; Y++) for (int X = 0; X < px; X++) { float R[4] = { 0, 0, 0, 0 }; for (int s = 0; s < ss * ss; s++) { float sx = ((X + (s % ss + .5f) / ss) / px - .5f) * o.wd / H, sy = (.5f - (Y + (s / ss + .5f) / ss) / px) * o.wd / H; float x = NX * .5f + sx; if (x < 0 || x > NX) continue; float oy = o.yc / H + sy * cp, oz = NZ * .5f - sy * sp; float tr = 1, e = 0, g1 = 0, g2 = 0, cut = 1;
      for (float t = -far; t < far; t += stp) { float y = oy - t * sp, z = oz - t * cp; if (y < 0 || y > NY || z < 0 || z > NZ) continue; if (BODY) { float bq = BD2.tri(x - .5f, y - .5f, z - .5f); if (bq > .02f) { cut *= 1 - .45f * bq; if (cut < .02f) break; } } float d = S.tri(x - .5f, y - .5f, z - .5f), h = T.tri(x - .5f, y - .5f, z - .5f); float k = d * o.ext * H * stp * cut, m = expf(-k), al = 1 - m; if (h > o.lo) { float f = (h - o.lo) / (o.hi - o.lo); f = f > 1.5f ? 1.5f : f; e += tr * powf(f, o.pw) * o.glow * (al * o.skin + H * stp * o.thin * cut); } if (al > 1e-5f) { float a1 = expf(-l1.tri(x / q - .5f, y / q - .5f, z / q - .5f) * o.ext * .5f), a2 = expf(-l2.tri(x / q - .5f, y / q - .5f, z / q - .5f) * o.ext * .35f); g1 += tr * al * a1; g2 += tr * al * a2; } tr *= m; if (tr < .004f) break; }
      float A = 1 - tr; R[0] += e; R[1] += g1; R[2] += g2; R[3] += A; } for (int i = 0; i < 4; i++) out[(Y * px + X) * 4 + i] = R[i] / (ss * ss); } }
// swirling air to start with, without a source anywhere: the curl of a noise
static void stir(float amp, float sc, const G *where, float ox) { static G A, B, C; A.init(NX + 1, NY + 1, NZ + 1); B.init(NX + 1, NY + 1, NZ + 1); C.init(NX + 1, NY + 1, NZ + 1);
#pragma omp parallel for schedule(static)
  for (int k = 0; k <= NZ; k++) for (int j = 0; j <= NY; j++) for (int i = 0; i <= NX; i++) { float x = i * H * sc, y = j * H * sc, z = k * H * sc, m = where ? min(1.f, where->cla(i, j, k) * 2) : 1; if (m < 1e-3f) continue; A.at(i, j, k) = m * fb(x + ox, y + 3, z, 3); B.at(i, j, k) = m * fb(x + 31, y + ox, z + 7, 3); C.at(i, j, k) = m * fb(x + 5, y + 17, z + ox, 3); }
  float q = amp / (sc * H);
#pragma omp parallel for schedule(static)
  for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) { u.at(i, j, k) += q * (C.at(i, j + 1, k) - C.at(i, j, k) - B.at(i, j, k + 1) + B.at(i, j, k)); v.at(i, j, k) += q * (A.at(i, j, k + 1) - A.at(i, j, k) - C.at(i + 1, j, k) + C.at(i, j, k)); w.at(i, j, k) += q * (B.at(i + 1, j, k) - B.at(i, j, k) - A.at(i, j + 1, k) + A.at(i, j, k)); } }
int main(int n, char **a) { string kind = a[1]; int N = n > 3 ? atoi(a[3]) : 96, px = n > 4 ? atoi(a[4]) : 128, frames = n > 5 ? atoi(a[5]) : 64; float wide = 3.2f, high = 4.f, fps = 42, sub = 2; Look look = { 26, 3.2f, .95f, 3.0f, .22f, 1.0f, .62f, 1, .25f, 3 }; float STIR = 3.0f, SS = 3.5f; unsigned warm = 0; int seed = getenv("SEED") ? atoi(getenv("SEED")) : 5, every = getenv("EVERY") ? atoi(getenv("EVERY")) : 1; float pw = 1, SC = 1; par("SC", SC);
  if (kind == "flame") { wide = 2.0f; high = 3.0f; fps = 30; look = { 2.0f, 9, 1.0f, 2.0f, .22f, 1, .12f, 0, 1, 2 }; warm = 60; }
  if (kind == "fire") { wide = 4.2f; high = 4.0f; look.wd = 3.9f; look.yc = 1.28f; }
  if (kind == "burn") { wide = 1.8f; high = 2.7f; fps = 30; look = { 3, 9, 1.28f, 2.5f, .2f, 1, .30f, .3f, 1, 2 }; warm = 50; BODY = true; }
  if (kind == "wisp") { wide = 1.6f; high = 2.4f; fps = 24; look = { 9, 0, 1.15f, 2.3f, 9, 10, .2f, 0, 0, 2 }; warm = 70; }
  if (kind == "puff") { wide = 4.2f; high = 3.2f; fps = 36; look = { 13, 0, .80f, 3.9f, 9, 10, .62f, 0, 0, 2 }; BR = 11; BU = 1.0f; WH = .10f; SC = 1.5f; par("SC", SC); pw = 1.5f; STIR = 8; SS = 4.5f; BD = 2.9f; DR = 2.2f; }
  if (kind == "dust") { wide = 4.4f; high = 2.8f; fps = 30; look = { 9, 0, .62f, 4.0f, 9, 10, .62f, 0, 0, 2 }; }
  if (kind == "ink") { wide = 3.0f; high = 3.0f; fps = 30; look = { 16, 0, 1.2f, 3.0f, 9, 10, .5f, 0, 0, 2 }; }
  par("BR", BR); par("FU", FU); par("DN", DN); par("DR", DR); par("BT", BT); par("BS", BS); par("BD", BD); par("CL0", CL0); par("CL1", CL1); par("BU", BU); par("WH", WH); par("EXT", look.ext); par("GLOW", look.glow); par("LO", look.lo); par("HI", look.hi); par("PW", pw); par("STIR", STIR); par("SS", SS); par("PITCH", look.pitch); par("SKIN", look.skin); par("THIN", look.thin); par("POW", look.pw); par("YC", look.yc); par("WD", look.wd); NX = NZ = (N + 15) / 16 * 16; H = wide / NX; NY = (int)(high / H + 15) / 16 * 16; u.init(NX + 1, NY, NZ); v.init(NX, NY + 1, NZ); w.init(NX, NY, NZ + 1); T.init(NX, NY, NZ); S.init(NX, NY, NZ); Q.init(NX, NY, NZ); D.init(NX, NY, NZ);
  for (int x = NX, y = NY, z = NZ; ; x /= 2, y /= 2, z /= 2) { L l; l.a = x; l.b = y; l.c = z; l.p.init(x, y, z); l.r.init(x, y, z); mg.push_back(l); if (x % 2 || y % 2 || z % 2 || min(x, min(y, z)) <= 6) break; }
  FLOOR = kind != "ink"; const float cx = wide / 2, cz = wide / 2; auto cell = [&](function<void(int, int, int, float, float, float)> f) {
#pragma omp parallel for schedule(static)
    for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) f(i, j, k, (i + .5f) * H - cx, (j + .5f) * H, (k + .5f) * H - cz); };
  // what there is at the start
  struct B { float x, y, z, r, a, b, c; }; vector<B> bl; { srand(seed); auto R = [&](float p, float q) { return p + (q - p) * rand() / (float)RAND_MAX; }; bool pf = kind == "puff"; if (kind == "fire" || pf) for (int i = 0; i < (pf ? 22 : 17); i++) { float an = i * 2.39996f + R(-.3f, .3f), up = R(-.05f, pf ? .62f : 1), c = sqrtf(1 - up * up), d = R(.10f, .27f), sp = R(2.2f, 6.2f) * pw; bl.push_back({ cosf(an) * c * d * SC, .30f + (.08f + up * d) * SC, sinf(an) * c * d * SC, R(.10f, .19f) * SC, cosf(an) * c * sp, up * sp * .8f + .6f, sinf(an) * c * sp }); } }
  auto thrown = [&](float X, float Y, float Z, float *vv) { float f = 0, W = 1e-4f; vv[0] = vv[1] = vv[2] = 0; for (auto &q : bl) { float x = X - q.x, y = Y - q.y, z = Z - q.z, d = sqrtf(x * x + y * y + z * z) / q.r; if (d > 1.6f) continue; float k = sm(1.25f, .55f, d + .5f * (fb(X * 7 + 3, Y * 7, Z * 7 + 9, 3) - .5f)); f = max(f, k); vv[0] += k * q.a; vv[1] += k * q.b; vv[2] += k * q.c; W += k; } for (int i = 0; i < 3; i++) vv[i] = vv[i] / max(W, .25f); return f; };
  if (kind == "fire" || kind == "puff") { cell([&](int i, int j, int k, float x, float y, float z) { float q[3], f = thrown(x, y, z, q); Q.at(i, j, k) = f; T.at(i, j, k) = f * .62f; if (kind == "puff") S.at(i, j, k) = f * .9f; });
#pragma omp parallel for schedule(dynamic, 2)
    for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) { float q[3]; if (i) { thrown(i * H - cx, (j + .5f) * H, (k + .5f) * H - cz, q); u.at(i, j, k) = q[0]; } if (j) { thrown((i + .5f) * H - cx, j * H, (k + .5f) * H - cz, q); v.at(i, j, k) = q[1]; } if (k) { thrown((i + .5f) * H - cx, (j + .5f) * H, k * H - cz, q); w.at(i, j, k) = q[2]; } } stir(STIR, SS, &Q, seed * 3.7f); }
  if (kind == "burn") { BO.init(NX, NY, NZ); cell([&](int i, int j, int k, float x, float y, float z) { float r = sqrtf(x * x + z * z), R = y < .18f ? .30f : y < .34f ? .30f - .5f * (y - .18f) : y < .80f ? .15f : 0; float hy = y - .95f, hd = sqrtf(r * r + hy * hy); float sd = min(r - R, hd - .20f); BO.at(i, j, k) = sm(H, -H, sd); }); BD2.init(NX, NY, NZ); cell([&](int i, int j, int k, float x, float y, float z) { float r = sqrtf(x * x + z * z), hy = y - .92f, hd = sqrtf(r * r + hy * hy) - .12f, st = max(r - .075f, y - .9f), ba = max(r - (.22f - .5f * max(0.f, y - .14f)), y - .36f); BD2.at(i, j, k) = sm(.05f, -.03f, min(hd, min(st, ba))); }); }
  if (kind == "dust") cell([&](int i, int j, int k, float x, float y, float z) { float r = sqrtf(x * x + y * y * 5.f + z * z), m = .50f * (0.5f + 1.0f * fb(x * 4.5f + 3, y * 4.5f, z * 4.5f + 9, 4)); S.at(i, j, k) = sm(m + .06f, m - .06f, r) * 1.6f; });
  if (kind == "dust") {
#pragma omp parallel for schedule(dynamic, 2)
    for (int k = 0; k < NZ; k++) for (int j = 0; j <= NY; j++) for (int i = 0; i < NX; i++) { float x = (i + .5f) * H - cx, y = j * H, z = (k + .5f) * H - cz, r = sqrtf(x * x + z * z); v.at(i, j, k) = -DN * sm(.52f, .22f, r) * sm(0, .10f, y) * sm(1.1f, .5f, y) * (.3f + 1.4f * fb(x * 4 + 2, 3, z * 4 + 8, 2)); } G one; one.init(NX, NY, NZ); cell([&](int i, int j, int k, float x, float y, float z) { one.at(i, j, k) = sm(.7f, .3f, sqrtf(x * x + z * z)) * sm(.9f, .4f, y); }); stir(STIR * .5f, SS, &one, seed * 3.7f); }
  if (kind == "ink") cell([&](int i, int j, int k, float x, float y, float z) { float Y = y - .5f, r = sqrtf(x * x + Y * Y * 1.4f + z * z), m = .26f * (0.6f + .85f * fb(x * 5 + 3, y * 5, z * 5 + 9, 4)); S.at(i, j, k) = sm(m + .05f, m - .05f, r) * 2.4f; });
  FILE *fo = fopen(a[2], "wb"); vector<float> pic((size_t)px * px * 4); const float dt = 1 / (fps * sub), s = dt / H; int total = frames + warm;
  for (int f = 0; f < total; f++) { for (int q = 0; q < sub; q++) { float t = (f + q / sub) / fps;
      carry(T, .5f, .5f, .5f, s); carry(S, .5f, .5f, .5f, s); carry(Q, .5f, .5f, .5f, s); { G U = u, V = v, W2 = w; static G cu, cv, cw; cu = u; cv = v; cw = w; carry(cu, 0, .5f, .5f, s); carry(cv, .5f, 0, .5f, s); carry(cw, .5f, .5f, 0, s); u.d.swap(cu.d); v.d.swap(cv.d); w.d.swap(cw.d); }
      fill(D.d.begin(), D.d.end(), 0.f);
      if (kind == "fire") { cell([&](int i, int j, int k, float x, float y, float z) { float &q1 = Q.at(i, j, k), &T1 = T.at(i, j, k), &S1 = S.at(i, j, k); float air = 1 - q1, hot = sm(.15f, .45f, T1), b = min(q1, BR * q1 * (.10f + 3.2f * air * air) * dt * hot); q1 -= b; T1 += b * BT; S1 += b * BS; T1 = max(0.f, T1 - (CL0 + CL1 * T1 * T1) * dt); S1 *= expf(-dt * .8f); D.at(i, j, k) = H * b / dt * BD * (t < .2f ? 1.6f : .6f); });
        for (int k = 0; k < NZ; k++) for (int j = 1; j < NY; j++) for (int i = 0; i < NX; i++) v.at(i, j, k) += dt * (BU * .5f * (T.at(i, j, k) + T.at(i, j - 1, k)) - .5f * .5f * (S.at(i, j, k) + S.at(i, j - 1, k))); whirl(WH, &T, 2.2f); }
      if (kind == "flame") { cell([&](int i, int j, int k, float x, float y, float z) { float &q1 = Q.at(i, j, k), &T1 = T.at(i, j, k), &S1 = S.at(i, j, k); float r = sqrtf(x * x + z * z), src = sm(.40f, .22f, r) * sm(.16f, .04f, y) * sm(.34f, .62f, fb(x * 5 + 7, y * 3 - t * 2.2f, z * 5 + t * .6f, 3)); q1 = max(q1, src * 1.1f); if (src > .1f) T1 = max(T1, .55f * src); float hot = sm(.12f, .4f, T1), b = min(q1, 4.6f * q1 * dt * hot); q1 -= b; T1 += b * 2.3f; S1 += b * .35f; T1 = max(0.f, T1 - (.55f + 1.7f * T1 * T1) * dt); S1 *= expf(-dt * 2.2f); D.at(i, j, k) = H * b / dt * .35f; });
        for (int k = 0; k < NZ; k++) for (int j = 1; j < NY; j++) for (int i = 0; i < NX; i++) v.at(i, j, k) += dt * 8.5f * .5f * (T.at(i, j, k) + T.at(i, j - 1, k)); whirl(.05f, &T, 2.2f); }
      if (kind == "puff") { cell([&](int i, int j, int k, float x, float y, float z) { float &q1 = Q.at(i, j, k), &T1 = T.at(i, j, k), &S1 = S.at(i, j, k); float air = 1 - q1, b = min(q1, BR * q1 * (.10f + 3.2f * air * air) * dt); q1 -= b; S1 += b * .5f; T1 *= expf(-dt * 1.8f); S1 *= expf(-dt * (t < .5f ? .5f : 1.5f)); D.at(i, j, k) = H * b / dt * BD * (t < .2f ? 1.6f : .6f); }); float dr = expf(-dt * (t < .10f ? .3f : DR)); for (auto &x : u.d) x *= dr; for (auto &x : w.d) x *= dr; for (auto &x : v.d) x *= dr;
        for (int k = 0; k < NZ; k++) for (int j = 1; j < NY; j++) for (int i = 0; i < NX; i++) v.at(i, j, k) += dt * (BU * .5f * (T.at(i, j, k) + T.at(i, j - 1, k)) - .25f * .5f * (S.at(i, j, k) + S.at(i, j - 1, k))); whirl(WH, &S, 2); }
      if (kind == "burn") { cell([&](int i, int j, int k, float x, float y, float z) { float &q1 = Q.at(i, j, k), &T1 = T.at(i, j, k), &S1 = S.at(i, j, k); float near = max(max(BO.cla(i - 2, j, k), BO.cla(i + 2, j, k)), max(BO.cla(i, j, k - 2), BO.cla(i, j, k + 2))), src = BO.at(i, j, k) > .5f ? 0 : near * sm(.44f, .60f, fb(x * 4 + 7, y * 2.2f - t * 1.5f, z * 4 + t * .9f, 2)) * sm(1.15f, .55f, y); q1 = max(q1, src * FU); if (src > .1f) T1 = max(T1, .55f * src); float hot = sm(.12f, .4f, T1), b = min(q1, BR * .8f * q1 * dt * hot); q1 -= b; T1 += b * BT; S1 += b * .5f; T1 = max(0.f, T1 - (.5f + 1.7f * T1 * T1) * dt); S1 *= expf(-dt * 2.0f); D.at(i, j, k) = H * b / dt * .5f; });
        for (int k = 0; k < NZ; k++) for (int j = 1; j < NY; j++) for (int i = 0; i < NX; i++) v.at(i, j, k) += dt * BU * .5f * (T.at(i, j, k) + T.at(i, j - 1, k)); whirl(WH, &T, 2.2f); }
      if (kind == "wisp") { cell([&](int i, int j, int k, float x, float y, float z) { float &T1 = T.at(i, j, k), &S1 = S.at(i, j, k); float X = x - .05f * sinf(t * 1.9f), Z = z - .05f * cosf(t * 1.3f), r = sqrtf(X * X + Z * Z), src = sm(.10f, .05f, r) * sm(.10f, .03f, y); if (src > .05f) { T1 = max(T1, src * .9f); S1 = max(S1, src * 1.6f); } T1 *= expf(-dt * .75f); S1 *= expf(-dt * .55f); });
        for (int k = 0; k < NZ; k++) for (int j = 1; j < NY; j++) for (int i = 0; i < NX; i++) v.at(i, j, k) += dt * BU * .5f * (T.at(i, j, k) + T.at(i, j - 1, k)); whirl(WH, &S, 3); }
      if (kind == "dust") { if (t < .12f) cell([&](int i, int j, int k, float x, float y, float z) { D.at(i, j, k) = H * BD * 22 * min(1.f, S.at(i, j, k)) * (1 - t / .12f) * (.5f + fb(x * 6, y * 6, z * 6, 2)); }); for (auto &x : S.d) x *= expf(-dt * .55f); float dr = expf(-dt * DR); for (auto &x : u.d) x *= dr; for (auto &x : w.d) x *= dr; for (int k = 0; k < NZ; k++) for (int j = 1; j < NY; j++) for (int i = 0; i < NX; i++) v.at(i, j, k) += dt * (.55f * min(1.f, S.at(i, j, k))); whirl(.05f, &S, 2); }
      if (kind == "ink") { if (t < .12f) cell([&](int i, int j, int k, float x, float y, float z) { D.at(i, j, k) = H * 9 * min(1.f, S.at(i, j, k)) * (1 - t / .12f) * (.2f + 1.6f * fb(x * 5, y * 5, z * 5, 2)); }); for (int k = 0; k < NZ; k++) for (int j = 1; j < NY; j++) for (int i = 0; i < NX; i++) v.at(i, j, k) += dt * (1.5f * .5f * (S.at(i, j, k) + S.at(i, j - 1, k))); for (auto &x : S.d) x *= expf(-dt * .18f); whirl(.045f, &S, 2); }
      project(); block(); }
    if (f >= (int)warm && (f - warm) % every == 0) { draw(look, px, pic.data()); fwrite(pic.data(), 4, pic.size(), fo); } if (f % 8 == 0) { float mx = 0, mt = 0; for (float x : v.d) mx = max(mx, x); for (float x : T.d) mt = max(mt, x); fprintf(stderr, "%d/%d up %.2f hot %.2f\n", f, total, mx, mt); } }
  fclose(fo); fprintf(stderr, "%d x %d x %d\n", NX, NY, NZ); }
