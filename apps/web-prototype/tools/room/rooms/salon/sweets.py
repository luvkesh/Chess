"""Chocolates and macarons for the tiered stand and the bowl, and the roses. Run with Blender's Python:
   sweets.py OUT WORK HORSE.npz     one picture (sweets-*.png) serves them all"""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'))
import parts as P, sdf
from sdf import smin, smax, box, egg, step, f32, len2
from ornaments import horse_relief
from relief import PX

OUT, WORK, HORSE = sys.argv[1:4]
DARK, MILK, WHITE, NUT, GOLD = [0.042, 0.0155, 0.0085], [0.150, 0.062, 0.028], [0.62, 0.47, 0.30], [0.36, 0.17, 0.065], [0.80, 0.53, 0.20]
z = np.load(HORSE)
HR = horse_relief(z['V'].astype(np.float64), z['F'], 0.22, 0.045)


def dome(p, r, h, sharp=2.4):
    """a round chocolate with a flat foot"""
    q = np.abs(len2(p[:, 0], p[:, 2])) / r
    return np.maximum(((q ** sharp + np.abs(p[:, 1] / h) ** sharp) ** (1 / sharp) - 1) * min(r, h), -p[:, 1])


def truffle(p):
    a, r = np.arctan2(p[:, 2], p[:, 0]), len2(p[:, 0], p[:, 2])
    f = (a / (2 * math.pi) * 1 + p[:, 1] * 11 + 0.0 * r) % 1.0                       # a piped coil, narrowing to a point
    R = 0.205 * (1 - np.clip(p[:, 1] / 0.33, 0, 1) ** 1.6) ** 0.62
    d = r - R - 0.020 * np.abs(np.sin(math.pi * f)) ** 0.7 * np.clip(R * 14, 0, 1) + 0.010
    return np.maximum(np.maximum(d * 0.62, -p[:, 1]), p[:, 1] - 0.335)


def square(p):
    return smax(box(p, (0, 0.085, 0), (0.185, 0.095, 0.185), 0.035), -p[:, 1], 0.01)


def drizzle(p):
    d = np.full(len(p), 9, f32)
    top = np.abs(square(p) - 0.004) - 0.010
    for k in range(-3, 4):
        u = (p[:, 0] + p[:, 2]) / math.sqrt(2) - k * 0.075 - 0.012 * np.sin(p[:, 0] * 30 + k)
        d = np.minimum(d, np.abs(u) - 0.011)
    return smax(np.maximum(d, 0.10 - p[:, 1]), top, 0.008) * 0.8


def nutty(p):
    return dome(p, 0.20, 0.185)


def almond(p):
    q = sdf.turn(p, 0.35, 0, (0, 0.20, 0))
    e = egg(q, (0, 0.205, 0), (0.062, 0.050, 0.115))
    return e + 0.0035 * np.cos(q[:, 0] * 170)


def coin(p):
    b = smax(box(p, (0, 0.06, 0), (0.20, 0.07, 0.20), 0.03), -p[:, 1], 0.01)
    u, v = (p[:, 0] + HR.w / 2) * PX, (-p[:, 2] + HR.h / 2) * PX
    i, j = u.astype(int).clip(0, HR.z.shape[1] - 1), v.astype(int).clip(0, HR.z.shape[0] - 1)
    h = np.where((u < 0) | (v < 0) | (u >= HR.z.shape[1]) | (v >= HR.z.shape[0]), -1, HR.z[j, i])
    frame = np.abs(np.maximum(np.abs(p[:, 0]), np.abs(p[:, 2])) - 0.150) - 0.010
    d = np.minimum(b, np.where(h > 0, np.maximum(p[:, 1] - 0.13 - h * 0.9, 0.12 - p[:, 1]) * 0.5, 9))
    return smin(d, np.maximum(frame, np.abs(p[:, 1] - 0.13) - 0.014), 0.008)


def shell(p):
    q = p - np.array([0, 0, 0.13], f32)
    a, r = np.arctan2(q[:, 0], -q[:, 2]), len2(q[:, 0], q[:, 2])
    fan = 0.33 * (1 - 0.18 * np.abs(a / 1.35) ** 2) + 0.012 * np.cos(a * 15)
    h = 0.155 * np.abs(np.sin(np.clip(r / fan, 0, 1) ** 0.75 * math.pi)) ** 0.7 * (1 + 0.13 * np.cos(a * 15) * np.clip(r / fan * 1.5, 0, 1)) + 0.03
    d = np.maximum((p[:, 1] - h) * 0.5, (r - fan) * 0.8)
    return np.maximum(np.maximum(d, (np.abs(a) - 1.42) * np.maximum(r, 0.03)), -p[:, 1])


def heart(p):
    x, y = np.abs(p[:, 0]), -p[:, 2] + 0.02
    a = len2(x - 0.095, y - 0.055) - 0.112
    s = math.sqrt(.5)
    b = np.maximum((x * s - (y + 0.19) * s) * 1.0, y - 0.075)
    d = smin(a, np.maximum(b, x - 0.2), 0.02)
    return smax(smax(d, p[:, 1] - 0.15 - 0.10 * np.clip(-d, 0, .12), 0.05), -p[:, 1], 0.01) * 0.85


def macaron(p):
    y, r, a = p[:, 1] - 0.115, len2(p[:, 0], p[:, 2]), np.arctan2(p[:, 2], p[:, 0])
    Y = np.abs(y)
    cap = np.maximum(((r / 0.205) ** 2.6 + np.clip((Y - 0.045) / 0.075, 0, 9) ** 2.6) ** (1 / 2.6) - 1, 0.045 / 0.075 * 0 - 1) * 0.075
    cap = np.maximum(cap, 0.040 - Y)
    foot = np.maximum(np.abs(Y - 0.036) - 0.014, r - 0.208 - 0.007 * np.sin(a * 23 + np.sin(a * 5) * 2) - 0.005 * np.sin(a * 41))
    fill = np.maximum(Y - 0.026, r - 0.188)
    return np.minimum(np.minimum(cap, foot), fill) * 0.8


def bonbon(p):
    return dome(p - np.array([0, 0.055, 0], f32), 0.165, 0.165, 2.1)


def cup(p):
    a, r = np.arctan2(p[:, 2], p[:, 0]), len2(p[:, 0], p[:, 2])
    R = 0.165 + 0.055 * p[:, 1] / 0.13 + 0.011 * np.cos(a * 28)
    return np.maximum(np.maximum(np.abs(r - R) - 0.007, p[:, 1] - 0.135), -p[:, 1]) * 0.8


ITEMS = [('truffle', [(truffle, DARK, 0)], 190), ('square', [(square, DARK, 0), (drizzle, WHITE, 0)], 110), ('almond', [(nutty, MILK, 0), (almond, NUT, 0)], 150), ('coin', [(coin, MILK, 0)], 110),
         ('shell', [(shell, WHITE, 0)], 170), ('heart', [(heart, DARK, 0)], 120), ('macaron', [(macaron, [0.72, 0.72, 0.72], 0)], 190), ('cup', [(bonbon, MILK, 0), (cup, GOLD, 1)], 170)]


def rose(seed, open_, n):
    """petals on a spiral round a closed heart; open_: how far the outer ones have fallen back"""
    r = np.random.default_rng(seed)
    out = []
    for k in range(n):
        t = k / (n - 1)                                                 # from the heart outwards
        a0 = k * 2.39996 + r.normal(0, .09)
        nu, nv = (4, 3) if t < .40 else (5, 4)
        wide = (1.55 - 0.45 * t) * (1 + r.normal(0, .05))               # half the angle it wraps round
        rb, R = 0.015 + 0.05 * t, 0.055 + 0.255 * t ** 0.9
        top = R * (0.55 + 0.62 * t) * (1 + 0.16 * open_ * t)
        H = 0.375 - 0.03 * t - 0.06 * t * t * open_ + 0.012 * r.random()
        curl = 0.115 * t ** 1.4 * (0.55 + 0.55 * open_)
        V, T = [], []
        for jv in range(nv + 1):
            v = (jv / nv) ** 0.92
            for ju in range(nu + 1):
                u = ju / nu * 2 - 1
                a = a0 + u * wide * (0.62 + 0.38 * math.sin(math.pi * min(1, .20 + .62 * v)))
                rad = rb + (R - rb) * math.sin(math.pi / 2 * min(1, v / .58)) if v < .58 else R + (top - R) * ((v - .58) / .42) ** 1.3
                c = max(0, (v - .66) / .34)
                rad += curl * c ** 1.5 * (1 - .30 * u * u) + 0.010 * t * math.sin(u * 5 + k * 1.7) * v
                y = H * v * (1 - 0.17 * abs(u) ** 2.4 * v) - curl * 0.80 * c ** 2.4 * (1 - .2 * u * u)
                V.append([math.cos(a) * rad, y, math.sin(a) * rad])
                T.append((v, abs(u), t, c))
        V, T = np.array(V), np.array(T)
        F = np.array([q for jv in range(nv) for ju in range(nu) for q in ((lambda i: ([i, i + nu + 1, i + 1], [i + 1, i + nu + 1, i + nu + 2]))(jv * (nu + 1) + ju))])
        N = P.smooth(V, F)
        c = V.copy(); c[:, 1] = 0
        if (N * c).sum() < 0:
            N, F = -N, F[:, ::-1]
        deep, pale = np.array([0.80, 0.19, 0.21]), np.array([1.16, 0.86, 0.74])
        m = np.clip(0.04 + 0.60 * T[:, 2] + 0.45 * T[:, 0] ** 2 * (0.4 + T[:, 2]) - 0.15 * (1 - T[:, 0]), 0, 1)[:, None]
        shade = np.clip(0.44 + 0.66 * T[:, 0] ** 1.2 * (0.50 + 0.50 * T[:, 2]) + 0.10 * T[:, 3], 0, 1)
        out.append((V, F, N, np.zeros((len(V), 2)), deep * (1 - m) + pale * m, shade[:, None]))
    V, F, N, UV, col, sh = P.join(*out)
    return dict(mat='petal', V=V, F=F, N=N, UV=UV, tint=col, shade=sh[:, 0])


def main():
    P.clear()
    low, high, spans, n0 = [], [], [], 0
    x = 0.0
    for name, solids, tris in ITEMS:
        at = np.array([x, 0, 0], f32)
        whole = lambda p, s=solids: np.min([f(p) for f, _, _ in s], 0)
        for f, col, metal in solids:
            V, F, N = sdf.mesh(f, (-0.30, -0.02, -0.30), (0.30, 0.40, 0.30), 0.0085)
            high.append((V + at, F, N, np.array(col, f32), float(metal)))
        if name == 'cup':                                             # its pleats are left to the picture
            whole = lambda p: np.minimum(bonbon(p), np.maximum(np.maximum(len2(p[:, 0], p[:, 2]) - 0.165 - 0.055 * p[:, 1] / 0.13, p[:, 1] - 0.128), -p[:, 1]))
        if name == 'square':                                          # and so is what is drizzled over this one
            whole = square
        V, F, _ = sdf.mesh(whole, (-0.30, -0.02, -0.30), (0.30, 0.40, 0.30), 0.017)
        V, F = P.lighter(V, F, tris * 1.25)
        F = F[(V[F][:, :, 1] > 0.004).any(1)]                          # nobody sees what it stands on
        used, inv = np.unique(F, return_inverse=True)
        V, F = V[used], inv.reshape(-1, 3)
        low.append((V + at, F))
        spans.append((name, x))
        x += 1.0
    V, F = P.join(*low)
    V, F, N, UV = P.unwrap(V, F, angle=66, margin=0.007)
    out = P.detail(WORK, (V, F, N, UV), high, 512, 0.02, 0.05, samples=6, rays=24)
    P.dress(out, OUT, 'sweets', (0.30, 0.30), dirt=0.45)
    mid = V[F].mean(1)[:, 0]
    for name, x in spans:
        k = np.abs(mid - x) < 0.5
        u, inv = np.unique(F[k], return_inverse=True)
        P.save(f'{OUT}/{name}.part', [dict(mat='sweet', V=V[u] - np.array([x, 0, 0]), F=inv.reshape(-1, 3), N=N[u], UV=UV[u])])
    P.save(OUT + '/rose1.part', [rose(3, 1.0, 19)])
    P.save(OUT + '/rose2.part', [rose(5, 0.35, 15)])


main()
