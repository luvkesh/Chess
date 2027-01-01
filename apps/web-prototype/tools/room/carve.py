"""For statues and carved pieces: a solid (sdf.py) becomes a part in few triangles that wears the exact normals of the
fine one, its picture one field of a sheet of stuffs (stuffs.py).
    W = Sheet(['clay', 'gloss', ...]); W.save(file, [W.solid(fn, lo, hi, cell, triangles, 'gold', tint), ...])"""
import numpy as np
import parts as P
import sdf as S
from sdf import f32


def mirrored(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    return q


class Sheet:
    def __init__(self, names, picture='things'):
        self.names, self.picture = names, picture

    def lay(self, V, stuff, wide):
        """picture coordinates inside a field, `wide` units across it, folded back at its edges"""
        fold = lambda t: np.abs(np.mod(t, 2) - 1)
        u, v = fold((V[:, 0] + V[:, 2] * .8) / wide), fold((V[:, 1] + V[:, 2] * .3) / wide)
        k = self.names.index(stuff)
        return np.stack([(k % 4 + .05 + .90 * u) / 4, 1 - (k // 4 + .05 + .90 * v) / 4], 1).astype(f32)

    def dress(self, V, F, N, stuff, tint=None, wide=2.4):
        t = np.ones(3, f32) if tint is None else tint(V, N) if callable(tint) else np.asarray(tint, f32)
        return dict(mat=self.picture, V=V, F=F, N=N, UV=self.lay(V, stuff, wide), tint=np.broadcast_to(np.asarray(t, f32), V.shape).copy())

    def boxed(self, g, stuff, wide):
        """the same part with its picture laid on from the side each triangle looks to: one field covers `wide` units, unfolded"""
        V, F, N = g['V'], g['F'], g['N']
        n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        side = np.argmax(np.abs(n), 1)
        key, back = np.unique(np.stack([F.ravel(), np.repeat(side, 3)], 1), axis=0, return_inverse=True)
        i, s = key[:, 0], key[:, 1]
        a = np.array([[2, 1], [0, 2], [0, 1]])[s]
        t = np.clip(np.take_along_axis(V[i], a, 1) / wide + .5, 0, 1)
        k = self.names.index(stuff)
        uv = np.stack([(k % 4 + .04 + .92 * t[:, 0]) / 4, 1 - (k // 4 + .04 + .92 * (1 - t[:, 1])) / 4], 1).astype(f32)
        return dict(g, V=V[i], N=N[i], F=back.reshape(-1, 3).astype(F.dtype), UV=uv, tint=g['tint'][i])

    def solid(self, fn, lo, hi, cell, n, stuff, tint=None, wide=2.4):
        v, f, _ = S.mesh(fn, lo, hi, cell)
        v, f = P.lighter(v, f, n)
        for _ in range(3):                      # corners go back onto the surface the thinning lifted them from
            d = fn(v.astype(f32))
            v = (v - S.normals(fn, v.astype(f32), cell * .5) * d[:, None] * .9).astype(f32)
        return self.dress(v, f, S.normals(fn, v, cell * .6), stuff, tint, wide)

    def save(self, file, gs, whole=True):
        if whole:
            m = P.join(*[(g['V'], g['F'], g['N'], g['UV'], g['tint']) for g in gs])
            gs = [dict(mat=self.picture, V=m[0], F=m[1], N=m[2], UV=m[3], tint=m[4])]
        P.save(file, gs)


def lit(gs, out, size=(700, 900), eye=(0, 0, 1), tones=None, up=1):
    """a quick look at parts, in plain light: numbers of stuffs do not show, tints do"""
    from PIL import Image
    V, F, N, C = P.join(*[(g['V'], g['F'], g['N'], g['tint'] * (tones or {}).get(g.get('stuff'), .7)) for g in gs])
    e = np.asarray(eye, float)
    e /= np.linalg.norm(e)
    r = np.cross([0, 1, 0], e)
    r /= np.linalg.norm(r)
    u = np.cross(e, r)
    q = np.stack([V @ r, V @ u, V @ e], 1)
    lo, hi = q.min(0), q.max(0)
    W, H = size
    k = min(W / (hi[0] - lo[0]), H / (hi[1] - lo[1])) * .95
    x, y, z = (q[:, 0] - (lo[0] + hi[0]) / 2) * k + W / 2, H / 2 - (q[:, 1] - (lo[1] + hi[1]) / 2) * k, q[:, 2]
    img, Z = np.full((H, W, 3), .13, f32), np.full((H, W), -1e9)
    L = r * .5 + u * .62 + e * .6
    L /= np.linalg.norm(L)
    col = C * (np.clip(N @ L, 0, 1) * .85 + .22 * (N @ u * .5 + .5) + .05)[:, None]
    for a, b, c in F:
        X, Y = x[[a, b, c]], y[[a, b, c]]
        x0, x1, y0, y1 = int(max(0, X.min())), int(min(W - 1, X.max() + 1)), int(max(0, Y.min())), int(min(H - 1, Y.max() + 1))
        d = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0])
        if x1 < x0 or y1 < y0 or abs(d) < 1e-9:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
        s = ((gx - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (gy - Y[0])) / d
        t = ((X[1] - X[0]) * (gy - Y[0]) - (gx - X[0]) * (Y[1] - Y[0])) / d
        zz = z[a] * (1 - s - t) + z[b] * s + z[c] * t
        ok = (s >= -1e-4) & (t >= -1e-4) & (s + t <= 1.0001) & (zz > Z[y0:y1 + 1, x0:x1 + 1])
        Z[y0:y1 + 1, x0:x1 + 1][ok] = zz[ok]
        img[y0:y1 + 1, x0:x1 + 1][ok] = (col[a] * (1 - s - t)[..., None] + col[b] * s[..., None] + col[c] * t[..., None])[ok]
    Image.fromarray((P.srgb(img) * 255).astype(np.uint8)).save(out)
