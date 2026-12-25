// Puts each group's triangles in an order that lets the graphics card reuse the corners it has just
// worked out (Tom Forsyth's linear-speed method), and numbers the vertices in the order they are first
// used, which also makes the file smaller. Reads and writes raw uint32:
//   in:  groups, then for each: vertices, indices, index...
//   out: for each: vertices still used, (old number of each new vertex)..., index...
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <vector>
using namespace std;

static const int CACHE = 32;
static float score(int pos, int left) {
  if (!left) return -1;
  float s = 0;
  if (pos >= 0) s = pos < 3 ? 0.75f : powf(1.0f - (pos - 3) / float(CACHE - 3), 1.5f);
  return s + 2.0f * powf(float(left), -0.5f);
}

static void order(vector<uint32_t>& ix, uint32_t n) {
  const uint32_t nt = ix.size() / 3;
  vector<uint32_t> start(n + 1, 0), tris(ix.size());
  for (uint32_t v : ix) start[v + 1]++;
  for (uint32_t i = 0; i < n; i++) start[i + 1] += start[i];
  vector<uint32_t> fill(start.begin(), start.end() - 1);
  for (uint32_t t = 0; t < nt; t++) for (int k = 0; k < 3; k++) tris[fill[ix[t * 3 + k]]++] = t;
  vector<int> left(n), pos(n, -1); vector<float> vs(n), ts(nt, 0); vector<char> done(nt, 0);
  for (uint32_t i = 0; i < n; i++) { left[i] = start[i + 1] - start[i]; vs[i] = score(-1, left[i]); }
  for (uint32_t t = 0; t < nt; t++) for (int k = 0; k < 3; k++) ts[t] += vs[ix[t * 3 + k]];
  vector<uint32_t> out, cache; out.reserve(ix.size());
  uint32_t scan = 0; long best = -1;
  for (uint32_t c = 0; c < nt; c++) {
    if (best < 0) { while (done[scan]) scan++; best = scan; }   // nothing near is left: the next one in the list
    const uint32_t t = best; done[t] = 1;
    vector<uint32_t> now;
    for (int k = 0; k < 3; k++) { uint32_t v = ix[t * 3 + k]; out.push_back(v); left[v]--; if (find(now.begin(), now.end(), v) == now.end()) now.push_back(v); }
    for (uint32_t v : cache) if (find(now.begin(), now.end(), v) == now.end()) now.push_back(v);
    best = -1; float top = -1;
    for (size_t i = 0; i < now.size(); i++) {
      const uint32_t v = now[i]; pos[v] = i < CACHE ? int(i) : -1;
      const float s = score(pos[v], left[v]), d = s - vs[v]; vs[v] = s;
      for (uint32_t j = start[v]; j < start[v + 1]; j++) if (!done[tris[j]]) ts[tris[j]] += d;
    }
    if (now.size() > CACHE) now.resize(CACHE);
    for (uint32_t v : now) for (uint32_t j = start[v]; j < start[v + 1]; j++) { const uint32_t q = tris[j]; if (!done[q] && ts[q] > top) { top = ts[q]; best = q; } }
    cache.swap(now);
  }
  ix.swap(out);
}

int main(int argc, char** argv) {
  if (argc < 3) return 1;
  FILE* f = fopen(argv[1], "rb"); FILE* o = fopen(argv[2], "wb");
  if (!f || !o) return 1;
  auto in = [&]() { uint32_t x = 0; if (fread(&x, 4, 1, f) != 1) exit(1); return x; };
  for (uint32_t g = in(); g; g--) {
    const uint32_t n = in(), ni = in(); vector<uint32_t> ix(ni);
    if (ni && fread(ix.data(), 4, ni, f) != ni) return 1;
    order(ix, n);
    vector<uint32_t> num(n, UINT32_MAX), old;
    for (uint32_t& v : ix) { if (num[v] == UINT32_MAX) { num[v] = old.size(); old.push_back(v); } v = num[v]; }
    const uint32_t used = old.size();
    fwrite(&used, 4, 1, o); fwrite(old.data(), 4, used, o); fwrite(ix.data(), 4, ni, o);
  }
  fclose(f); fclose(o);
}
