// Takes away the triangles nobody would miss: simplify IN OUT, called by write.py.
// Corner after corner is drawn into a neighbour as long as every corner the mesh began with still lies on
// what is left, and all that it carried (the way it faces, its light, its place in the picture) still reads
// the same there. Seams, creases and open edges keep their line. No corner is moved or made: what comes
// back is a shorter list of triangles between the same corners.
//   IN   meshes, then for each: corners, indices, values a corner; how far a corner may drift and an edge,
//        and how far each value may; positions; values; indices     (all 32 bit)
//   OUT  for each mesh: the number of indices, and them
//   g++ -O3 -march=native -fopenmp -o simplify simplify.cpp
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <queue>
#include <string>
#include <unordered_map>
#include <vector>
using std::vector;
typedef uint32_t u32;
struct V3 { float x, y, z; };
static V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static V3 operator*(V3 a, float k) { return {a.x * k, a.y * k, a.z * k}; }
static float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static V3 cross(V3 a, V3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }

struct Mesh {
  int n, na; float drift, edge; vector<float> tol, val; vector<V3> pos; vector<u32> idx;
  // ---- what is worked with
  vector<int> spot;                       // corner -> the place it lies on (corners that differ only in what they carry share one)
  vector<V3> at; vector<vector<int>> round; // place -> its triangles
  vector<char> gone; vector<vector<int>> held;  // triangle -> the corners that were taken away and now lie on it

  // where on triangle a b c the point p is nearest: its shares, and the distance squared
  static float nearest(V3 p, V3 a, V3 b, V3 c, float w[3]) {
    V3 ab = b - a, ac = c - a, ap = p - a; float d1 = dot(ab, ap), d2 = dot(ac, ap);
    auto ret = [&](float u, float v, float s) { w[0] = u; w[1] = v; w[2] = s; V3 q = p - (a * u + b * v + c * s); return dot(q, q); };
    if (d1 <= 0 && d2 <= 0) return ret(1, 0, 0);
    V3 bp = p - b; float d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return ret(0, 1, 0);
    float vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { float v = d1 / (d1 - d3); return ret(1 - v, v, 0); }
    V3 cp = p - c; float d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return ret(0, 0, 1);
    float vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { float s = d2 / (d2 - d6); return ret(1 - s, 0, s); }
    float va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { float s = (d4 - d3) / (d4 - d3 + d5 - d6); return ret(0, 1 - s, s); }
    float k = 1 / (va + vb + vc); return ret(1 - (vb + vc) * k, vb * k, vc * k);
  }
  int corner(int t, int place) const { for (int k = 0; k < 3; k++) if (spot[idx[t * 3 + k]] == place) return k; return -1; }

  void begin() {
    std::unordered_map<std::string, int> seen; spot.resize(n);
    for (int i = 0; i < n; i++) { std::string k((const char*)&pos[i], 12); auto f = seen.emplace(k, (int)at.size()); if (f.second) at.push_back(pos[i]); spot[i] = f.first->second; }
    int nt = idx.size() / 3; round.resize(at.size()); gone.assign(nt, 0); held.resize(nt);
    for (int t = 0; t < nt; t++) {
      int a = spot[idx[t * 3]], b = spot[idx[t * 3 + 1]], c = spot[idx[t * 3 + 2]];
      if (a == b || b == c || a == c) { gone[t] = 1; continue; }
      round[a].push_back(t); round[b].push_back(t); round[c].push_back(t);
    }
  }
  // the places next to p, each with how many triangles share the edge
  void neighbours(int p, vector<std::pair<int, int>>& out) const {
    out.clear();
    for (int t : round[p]) for (int k = 0; k < 3; k++) {
      int q = spot[idx[t * 3 + k]]; if (q == p) continue;
      size_t i = 0; while (i < out.size() && out[i].first != q) i++;
      if (i == out.size()) out.push_back({q, 1}); else out[i].second++;
    }
  }
  struct Lie { int s, t; };
  // what drawing p into q would cost: above 1 is too much. lies: where each corner taken away comes to lie
  float cost(int p, int q, const vector<std::pair<int, int>>& np, vector<Lie>* lies) const {
    static thread_local vector<std::pair<int, int>> nq; static thread_local vector<int> stay;
    int shared = 0, rim[8], rims = 0; for (auto& e : np) { if (e.second > 2) return 9; if (e.second == 1 && rims < 8) rim[rims++] = e.first; if (e.first == q) shared = e.second; }
    if (rims) {   // on an open edge: only along it, and only where it runs straight
      if (rims != 2 || shared != 1) return 9;
      V3 a = at[q], b = at[rim[0] == q ? rim[1] : rim[0]], d = b - a; float l = dot(d, d); if (l < 1e-16f) return 9;
      float u = dot(at[p] - a, d) / l; V3 r = at[p] - (a + d * u); if (u < 0 || u > 1 || dot(r, r) > edge * edge) return 9;
    }
    neighbours(q, nq); int common = 0; for (auto& a : np) for (auto& b : nq) if (a.first == b.first) common++;
    if (common != shared) return 9;
    // each corner that lies on p goes to the one on q across the same side of a seam
    int from[12], to[12], nm = 0; stay.clear();
    for (int t : round[p]) {
      int kq = corner(t, q); if (kq < 0) { stay.push_back(t); continue; }
      int a = idx[t * 3 + corner(t, p)], b = idx[t * 3 + kq]; int i = 0; while (i < nm && from[i] != a) i++;
      if (i == nm) { if (nm == 12) return 9; from[nm] = a; to[nm++] = b; } else if (to[i] != b) return 9;
    }
    if (stay.empty()) return 9;
    struct T { int a, t; V3 p[3]; int c[3]; }; static thread_local vector<T> fan; fan.clear(); float worst = 0;
    for (int t : stay) {
      int k = corner(t, p), a = idx[t * 3 + k], i = 0; while (i < nm && from[i] != a) i++; if (i == nm) return 9;
      T f; f.a = a; f.t = t; V3 o[3]; for (int j = 0; j < 3; j++) { f.c[j] = j == k ? to[i] : (int)idx[t * 3 + j]; f.p[j] = pos[f.c[j]]; o[j] = pos[idx[t * 3 + j]]; }
      V3 n0 = cross(o[1] - o[0], o[2] - o[0]), n1 = cross(f.p[1] - f.p[0], f.p[2] - f.p[0]); float l0 = dot(n0, n0), l1 = dot(n1, n1);
      if (dot(n0, n1) < 0.5f * std::sqrt(l0 * l1)) return 9;
      float e = 0, e0 = 0; for (int j = 0; j < 3; j++) { V3 d = f.p[(j + 1) % 3] - f.p[j], g = o[(j + 1) % 3] - o[j]; e = std::max(e, dot(d, d)); e0 = std::max(e0, dot(g, g)); }
      if (l1 < 4e-4f * e * e && l1 / (e * e) < 0.7f * l0 / (e0 * e0 + 1e-20f)) return 9;   // no new splinters
      fan.push_back(f);
    }
    auto lay = [&](int s, int side) {
      float best = 1e30f, w[3], bw[3] = {1, 0, 0}; const T* on = nullptr;
      for (auto& f : fan) if (f.a == side) { float d = nearest(pos[s], f.p[0], f.p[1], f.p[2], w); if (d < best) { best = d; on = &f; memcpy(bw, w, 12); } }
      if (!on) return 9.f;
      float c = std::sqrt(best) / drift; if (c > 1) return c;
      for (int k = 0; k < na; k++) { float v = 0; for (int j = 0; j < 3; j++) v += bw[j] * val[(size_t)on->c[j] * na + k]; c = std::max(c, std::fabs(v - val[(size_t)s * na + k]) / tol[k]); if (c > 1) return c; }
      if (lies) lies->push_back({s, on->t});
      return c;
    };
    for (int i = 0; i < nm; i++) { worst = std::max(worst, lay(from[i], from[i])); if (worst > 1) return worst; }
    for (int t : round[p]) { if (held[t].empty()) continue; int side = idx[t * 3 + corner(t, p)]; for (int s : held[t]) { worst = std::max(worst, lay(s, side)); if (worst > 1) return worst; } }
    V3 d = at[p] - at[q]; return worst + 1e-3f * std::sqrt(dot(d, d));
  }
  void draw(int p, int q) {
    vector<std::pair<int, int>> np; neighbours(p, np); vector<Lie> lies; cost(p, q, np, &lies);
    vector<int> mine = round[p]; int from[12], to[12], nm = 0;
    for (int t : mine) { int kq = corner(t, q); held[t].clear(); if (kq >= 0) { from[nm] = idx[t * 3 + corner(t, p)]; to[nm++] = idx[t * 3 + kq]; } }
    for (int t : mine) {
      if (corner(t, q) >= 0) { gone[t] = 1; for (int k = 0; k < 3; k++) { auto& r = round[spot[idx[t * 3 + k]]]; r.erase(std::find(r.begin(), r.end(), t)); } continue; }
      int k = corner(t, p), i = 0; while (from[i] != (int)idx[t * 3 + k]) i++; idx[t * 3 + k] = to[i]; round[q].push_back(t);
    }
    round[p].clear(); for (auto& l : lies) held[l.t].push_back(l.s);
  }
  void run() {
    begin(); struct Go { float c; int p, q; u32 v; bool operator<(const Go& o) const { return c > o.c; } };
    std::priority_queue<Go> heap; vector<u32> age(at.size(), 0); vector<std::pair<int, int>> np;
    auto best = [&](int p) { if (round[p].empty()) return; neighbours(p, np); Go g{1.0001f, p, -1, age[p]}; for (auto& e : np) { float c = cost(p, e.first, np, nullptr); if (c < g.c) { g.c = c; g.q = e.first; } } if (g.q >= 0) heap.push(g); };
    for (size_t p = 0; p < at.size(); p++) best(p);
    while (!heap.empty()) {
      Go g = heap.top(); heap.pop(); if (g.v != age[g.p] || round[g.p].empty()) continue;
      draw(g.p, g.q); vector<std::pair<int, int>> near; neighbours(g.q, near); age[g.q]++; best(g.q); for (auto& e : near) { age[e.first]++; best(e.first); }
    }
    vector<u32> out; for (size_t t = 0; t < gone.size(); t++) if (!gone[t]) out.insert(out.end(), {idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]}); idx.swap(out);
  }
};

int main(int c, char** v) {
  FILE* f = fopen(v[1], "rb"); u32 k; auto rd = [&](void* p, size_t n) { if (fread(p, 4, n, f) != n) { fprintf(stderr, "short file\n"); exit(1); } };
  rd(&k, 1); vector<Mesh> M(k);
  for (auto& m : M) { u32 h[3]; rd(h, 3); m.n = h[0]; m.na = h[2]; rd(&m.drift, 1); rd(&m.edge, 1); m.tol.resize(m.na); m.pos.resize(m.n); m.val.resize((size_t)m.n * m.na); m.idx.resize(h[1]); rd(m.tol.data(), m.na); rd(m.pos.data(), (size_t)m.n * 3); rd(m.val.data(), m.val.size()); rd(m.idx.data(), h[1]); }
  fclose(f);
  #pragma omp parallel for schedule(dynamic, 1)
  for (size_t i = 0; i < M.size(); i++) M[i].run();
  f = fopen(v[2], "wb"); for (auto& m : M) { u32 n = m.idx.size(); fwrite(&n, 4, 1, f); fwrite(m.idx.data(), 4, n, f); } fclose(f);
}
