// The detail baker: what a dense model looks like from each spot of a light one, as pictures.
//   detail WORK WIDTH HEIGHT CAGE REACH [SAMPLES RAYS]
// WORK holds low.f32 (24 numbers a triangle: 3 corners, 3 normals, 3 picture coordinates, v up) and
// high.f32 (22: 3 corners, 3 normals, colour, height mask). Rays start CAGE outside the light model and look in.
// Leaves out.f32, 8 numbers a texel: the normal's two tangent parts (x right, y up in the picture), how
// open the spot is to light within REACH, colour, mask, and whether anything was found. The tangent frame
// is the one the room's shader works out from the picture coordinates, so nothing has to be stored.
#include "trace.h"

int main(int c, char** a) {
  string D = a[1]; int W = atoi(a[2]), H = atoi(a[3]); float cage = atof(a[4]), reach = atof(a[5]); int SQ = c > 6 ? max(1, (int)sqrtf(atoi(a[6]))) : 2, RAYS = c > 7 ? atoi(a[7]) : 16;
  auto lo = rd(D + "/low.f32"), hi = rd(D + "/high.f32"); size_t nl = lo.size() / 24, nh = hi.size() / 22;
  vector<V> P(nh * 3); for (size_t i = 0; i < nh; i++) for (int k = 0; k < 3; k++) P[i * 3 + k] = V(hi[i * 22 + k * 3], hi[i * 22 + k * 3 + 1], hi[i * 22 + k * 3 + 2]);
  vector<int> ids(nh); for (size_t i = 0; i < nh; i++) ids[i] = i; Tree tree; tree.make(P, ids);
  Spots sp(W, H, 0.85f); for (size_t i = 0; i < nl; i++) { float uv[6]; for (int k = 0; k < 3; k++) { uv[k * 2] = lo[i * 24 + 18 + k * 2]; uv[k * 2 + 1] = 1 - lo[i * 24 + 19 + k * 2]; } sp.add(i, uv); }
  vector<float> o(W * H * 8, 0.f);
  #pragma omp parallel for schedule(dynamic, 16)
  for (int Y = 0; Y < H; Y++) for (int X = 0; X < W; X++) {
    int q = Y * W + X, id = sp.tid[q]; if (id < 0) continue; Rng R(q + 5); const float* t = &lo[id * 24];
    V p[3], n[3]; float x[3], y[3]; for (int k = 0; k < 3; k++) { p[k] = V(t[k * 3], t[k * 3 + 1], t[k * 3 + 2]); n[k] = V(t[9 + k * 3], t[10 + k * 3], t[11 + k * 3]); x[k] = t[18 + k * 2] * W; y[k] = (1 - t[19 + k * 2]) * H; }
    float ar = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]);
    // how the surface runs as the picture's x and (upward) y grow
    float du1 = t[20] - t[18], dv1 = t[21] - t[19], du2 = t[22] - t[18], dv2 = t[23] - t[19]; V e1 = p[1] - p[0], e2 = p[2] - p[0];
    float s[8] = {0}; int got = 0;
    for (int k = 0; k < SQ * SQ; k++) {
      float jx = ((k % SQ) + R.f()) / SQ - .5f, jy = ((k / SQ) + R.f()) / SQ - .5f, u = sp.u[q] + (jx * (y[2] - y[0]) - (x[2] - x[0]) * jy) / ar, v = sp.v[q] + ((x[1] - x[0]) * jy - jx * (y[1] - y[0])) / ar; if (u < 0 || v < 0 || u + v > 1) { u = sp.u[q]; v = sp.v[q]; }
      V N = norm(n[0] * (1 - u - v) + n[1] * u + n[2] * v), pp = p[0] * (1 - u - v) + p[1] * u + p[2] * v; Hit h;
      if (!tree.trace(pp + N * cage, N * -1, cage * 2, &h)) continue;
      const float* g = &hi[h.id * 22]; float w0 = 1 - h.u - h.v; V hn = norm(V(g[9], g[10], g[11]) * w0 + V(g[12], g[13], g[14]) * h.u + V(g[15], g[16], g[17]) * h.v);
      if (dot(hn, N) < -0.2f) hn = hn * -1;
      // the shader's frame: across the interpolated normal, scaled by the longer of the two
      V p2 = cross(e2, N), p1 = cross(N, e1), T = p2 * du1 + p1 * du2, B = p2 * dv1 + p1 * dv2; float mx = max(dot(T, T), dot(B, B)), sc = mx > 0 ? 1 / sqrtf(mx) : 0; T = T * sc; B = B * sc;
      // the two parts (a, b) with a T + b B + c N closest to hn
      float tt = dot(T, T), tb = dot(T, B), bb = dot(B, B), ht = dot(hn, T), hb = dot(hn, B), det = tt * bb - tb * tb, A = 0, C = 0;
      if (det > 1e-9f) { A = (ht * bb - hb * tb) / det; C = (hb * tt - ht * tb) / det; }
      // the shader puts N's share at sqrt(1 - a a - b b): scale the pair so that the direction comes out right
      float cn = max(0.05f, dot(hn, N)), k1 = 1 / sqrtf(cn * cn + A * A + C * C); A *= k1; C *= k1; float l = sqrtf(A * A + C * C); if (l > 0.97f) { A *= 0.97f / l; C *= 0.97f / l; }
      float open = 0; V hp = pp + N * (cage - h.t) + hn * (reach * 0.004f), t1, b1; basis(hn, t1, b1);
      for (int r = 0; r < RAYS; r++) { float u1 = (r + R.f()) / RAYS, u2 = R.f() * 6.2831853f, rr = sqrtf(u1); V d = t1 * (rr * cosf(u2)) + b1 * (rr * sinf(u2)) + hn * sqrtf(max(0.f, 1 - u1)); Hit oh; if (tree.trace(hp, d, reach, &oh)) { float f = oh.t / reach; open += f * f; } else open += 1; }
      s[0] += A; s[1] += C; s[2] += RAYS ? open / RAYS : 1; s[3] += g[18]; s[4] += g[19]; s[5] += g[20]; s[6] += g[21]; got++;
    }
    if (got) { for (int k = 0; k < 7; k++) o[q * 8 + k] = s[k] / got; o[q * 8 + 7] = 1; }
  }
  // spread outward over the gaps
  for (int it = 0; it < 8; it++) { auto b = o; for (int Y = 0; Y < H; Y++) for (int X = 0; X < W; X++) { int q = Y * W + X; if (o[q * 8 + 7] > 0) continue; float s[7] = {0}; int n = 0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { int xx = X + i, yy = Y + j; if (xx < 0 || yy < 0 || xx >= W || yy >= H || o[(yy * W + xx) * 8 + 7] <= 0) continue; for (int k = 0; k < 7; k++) s[k] += o[(yy * W + xx) * 8 + k]; n++; } if (n) { for (int k = 0; k < 7; k++) b[q * 8 + k] = s[k] / n; b[q * 8 + 7] = 0.5f; } } o.swap(b); }
  wr(D + "/out.f32", o);
}
