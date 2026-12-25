"""Solid shapes as distance functions, for the modelled parts: each function takes points (n, 3) and gives
how far outside the shape they lie. mesh() turns one into a fine, exactly smooth surface."""
import math
import numpy as np

f32 = np.float32
len2 = lambda a, b: np.sqrt(a * a + b * b)


def smin(a, b, k):
    """the two shapes together, their joint filled to about k"""
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def box(p, c, half, r=0.0):
    q = np.abs(p - np.asarray(c, f32)) - (np.asarray(half, f32) - r)
    return np.sqrt((np.maximum(q, 0) ** 2).sum(1)) + np.minimum(q.max(1), 0) - r


def ball(p, c, r):
    return np.sqrt(((p - np.asarray(c, f32)) ** 2).sum(1)) - r


def egg(p, c, r):
    """an ellipsoid: near enough a distance close to its surface"""
    r = np.asarray(r, f32)
    q = p - np.asarray(c, f32)
    a = np.sqrt(((q / r) ** 2).sum(1))
    b = np.sqrt(((q / (r * r)) ** 2).sum(1))
    return a * (a - 1) / np.maximum(b, 1e-6)


def bar(p, a, b, ra, rb=None):
    """a rod from a to b, its thickness running from ra to rb"""
    a, b = np.asarray(a, f32), np.asarray(b, f32)
    d = b - a
    t = np.clip(((p - a) @ d) / max(float(d @ d), 1e-12), 0, 1)
    return np.sqrt(((p - a - t[:, None] * d) ** 2).sum(1)) - (ra + ((ra if rb is None else rb) - ra) * t)


def rope(p, pts, r, closed=False):
    """a cord along points; r: one thickness, or one a point"""
    P = np.asarray(pts, f32)
    if closed:
        P = np.vstack([P, P[:1]])
    R = np.broadcast_to(np.asarray(r, f32), (len(P),))
    out = np.full(len(p), 1e9, f32)
    lo, hi = P.min(0) - .5, P.max(0) + .5
    near = ((p > lo) & (p < hi)).all(1)
    q = p[near]
    best = np.full(len(q), 1e9, f32)
    for i in range(len(P) - 1):
        a, d = P[i], P[i + 1] - P[i]
        t = np.clip(((q - a) @ d) / max(float(d @ d), 1e-12), 0, 1)
        best = np.minimum(best, np.sqrt(((q - a - t[:, None] * d) ** 2).sum(1)) - (R[i] + (R[i + 1] - R[i]) * t))
    out[near] = best
    far = ~near
    out[far] = np.sqrt((np.maximum(np.maximum(lo - p[far], p[far] - hi), 0) ** 2).sum(1)) + .4
    return out


def studs(p, pts, r, flat=0.6, normals=None):
    """a row of round-headed nails"""
    P = np.asarray(pts, f32)
    out = np.full(len(p), 1e9, f32)
    for i in range(0, len(P), 64):
        d = ((p[:, None] - P[None, i:i + 64]) ** 2).sum(2)
        out = np.minimum(out, np.sqrt(d.min(1)) - r)
    return out


def ring(p, c, R, r, axis=1):
    q = p - np.asarray(c, f32)
    o = [i for i in range(3) if i != axis]
    return len2(len2(q[:, o[0]], q[:, o[1]]) - R, q[:, axis]) - r


def rod(p, c, r, half, axis=1, round=0.0):
    """a cylinder"""
    q = p - np.asarray(c, f32)
    o = [i for i in range(3) if i != axis]
    a, b = len2(q[:, o[0]], q[:, o[1]]) - r + round, np.abs(q[:, axis]) - half + round
    return np.minimum(np.maximum(a, b), 0) + len2(np.maximum(a, 0), np.maximum(b, 0)) - round


def outline(p2, pts):
    """signed distance to a closed outline in the plane"""
    P = np.asarray(pts, f32)
    Q = np.roll(P, -1, 0)
    d = np.full(len(p2), 1e9, f32)
    inside = np.zeros(len(p2), bool)
    for a, b in zip(P, Q):
        e = b - a
        w = p2 - a
        t = np.clip((w @ e) / max(float(e @ e), 1e-12), 0, 1)
        d = np.minimum(d, ((w - t[:, None] * e) ** 2).sum(1))
        c = (p2[:, 1] >= a[1]) != (p2[:, 1] >= b[1])
        x = a[0] + (p2[:, 1] - a[1]) * e[0] / (e[1] if abs(e[1]) > 1e-12 else 1e-12)
        inside ^= c & (p2[:, 0] < x)
    return np.sqrt(d) * np.where(inside, -1, 1)


def turn(p, a, axis=1, c=(0, 0, 0)):
    """the points turned back by the angle a about an axis through c: the shape itself turns by a"""
    q = p - np.asarray(c, f32)
    i, j = [k for k in range(3) if k != axis]
    if axis == 1:
        i, j = j, i
    s, k = math.sin(a), math.cos(a)
    o = q.copy()
    o[:, i], o[:, j] = q[:, i] * k + q[:, j] * s, -q[:, i] * s + q[:, j] * k
    return o + np.asarray(c, f32)


def grad(f, p, e):
    g = np.zeros_like(p)
    for k in range(3):
        d = np.zeros(3, f32)
        d[k] = e
        g[:, k] = (f(p + d) - f(p - d)) / (2 * e)
    return g


def normals(f, V, e):
    g = grad(f, V, e)
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)


def mesh(f, lo, hi, cell, slack=1.6):
    """the surface where f = 0, as a fine mesh: V, F (triangles, facing out), N"""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    B = 8
    n = (np.ceil((hi - lo) / cell / B).astype(int) * B)
    D = np.full(n + 1, 1.0, f32)
    # only blocks the surface can pass through are filled in finely
    c = np.stack(np.meshgrid(*[np.arange(0, n[k], B) + B / 2 for k in range(3)], indexing='ij'), -1).reshape(-1, 3)
    d = f((lo + c * cell).astype(f32))
    R = B * cell * math.sqrt(3) / 2 * slack
    D[:] = 1.0
    ins = d < 0
    for b in c[ins & (np.abs(d) >= R)].astype(int) - B // 2:
        D[b[0]:b[0] + B + 1, b[1]:b[1] + B + 1, b[2]:b[2] + B + 1] = -1.0
    todo = c[np.abs(d) < R].astype(int) - B // 2
    o = np.stack(np.meshgrid(*[np.arange(B + 1)] * 3, indexing='ij'), -1).reshape(-1, 3)
    for i in range(0, len(todo), 600):
        t = todo[i:i + 600]
        q = (t[:, None] + o[None]).reshape(-1, 3)
        D[q[:, 0], q[:, 1], q[:, 2]] = f((lo + q * cell).astype(f32))
    s = D < 0
    m = np.zeros(n, np.int8)
    for a in (0, 1):
        for b in (0, 1):
            for e in (0, 1):
                m += s[a:n[0] + a, b:n[1] + b, e:n[2] + e]
    act = np.stack(np.nonzero((m > 0) & (m < 8)), 1)
    ids = np.full(n, -1, np.int32)
    ids[act[:, 0], act[:, 1], act[:, 2]] = np.arange(len(act))
    acc, cnt = np.zeros((len(act), 3), f32), np.zeros(len(act), f32)
    cor = [(a, b, e) for a in (0, 1) for b in (0, 1) for e in (0, 1)]
    val = {k: D[act[:, 0] + k[0], act[:, 1] + k[1], act[:, 2] + k[2]] for k in cor}
    for k in cor:
        for ax in range(3):
            if k[ax]:
                continue
            j = list(k)
            j[ax] = 1
            a, b = val[k], val[tuple(j)]
            x = (a < 0) != (b < 0)
            t = np.where(x, a / np.where(x, a - b, 1), 0)
            q = np.tile(np.array(k, f32), (len(act), 1))
            q[:, ax] = t
            acc[x] += q[x]
            cnt += x
    V = (lo + (act + acc / cnt[:, None]) * cell).astype(f32)
    F = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3
        a = np.take(s, range(0, n[ax]), ax)
        b = np.take(s, range(1, n[ax] + 1), ax)
        e = np.stack(np.nonzero(a != b), 1)
        e = e[(e[:, u] > 0) & (e[:, v] > 0) & (e[:, u] < n[u]) & (e[:, v] < n[v])]
        neg = a[e[:, 0], e[:, 1], e[:, 2]]
        def at(du, dv):
            q = e.copy()
            q[:, u] -= du
            q[:, v] -= dv
            return ids[q[:, 0], q[:, 1], q[:, 2]]
        q = np.stack([at(1, 1), at(0, 1), at(0, 0), at(1, 0)], 1)
        q[~neg] = q[~neg][:, ::-1]
        F.append(q)
    Q = np.concatenate(F)
    Q = Q[(Q >= 0).all(1)]
    F = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
    for _ in range(3):                       # onto the surface itself
        d = f(V)
        g = grad(f, V, cell * .25)
        V = V - g * np.clip(d / np.maximum((g * g).sum(1), .05), -cell, cell)[:, None]
    return V, F, normals(f, V, cell * .3)
