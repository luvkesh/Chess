"""The sheet of running ornament that every moulding of a classical room is cut from:
   python3 trims.py OUTDIR
leaves trim-n.png (which way it faces), trim-r.png (roughness, openness) and trim.json (where each
band lies; shapes.js reads it). One sheet, 8 by 8 units, serves gilt, plaster, marble and wood alike."""
import json, math, os, sys
import numpy as np
from relief import Relief, TAU, PX, blur, slopes, openness, shrink, save_two, show

W = 8.0


def curve(*p, n=60):
    """a soft line through points"""
    P = np.asarray(p, float)
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    t = np.linspace(0, 1, n // (len(P) - 3) + 2, endpoint=False)[:, None]
    out = [0.5 * (2 * P[i] + (P[i + 1] - P[i - 1]) * t + (2 * P[i - 1] - 5 * P[i] + 4 * P[i + 1] - P[i + 2]) * t ** 2 + (3 * P[i] - P[i - 1] - 3 * P[i + 1] + P[i + 2]) * t ** 3) for i in range(1, len(P) - 2)]
    return np.vstack(out + [P[-2][None]])


def spiral(x, y, r0, r1, a0, turns, n=120):
    t = np.linspace(0, 1, n)
    a = a0 + turns * TAU * t
    r = r0 + (r1 - r0) * t ** 0.8
    return np.stack([x + np.cos(a) * r, y + np.sin(a) * r], 1)


def repeat(motif, m, h, over=0.6):
    """a motif drawn on its own canvas (centred at x = m / 2 + over) laid down again and again"""
    c = Relief(m + 2 * over, h, ground=-9)
    motif(c, over + m / 2)
    b = Relief(W, h, wrap=True)
    for i in range(round(W / m)):
        b.paste(c, i * m - over, 0)
    return b


# ---- the bands
def acanthus(h=1.25, m=1.0):
    def leaf(c, x, H, w, k, base):
        # pipes that rise beside the stem and turn out into lobes, the lowest in front
        for j, (f, out) in enumerate([(0.86, 0.62), (0.70, 0.86), (0.50, 0.98), (0.29, 0.92)]):
            for s in (-1, 1):
                tipx, tipy = x + s * w * out, H * f
                p = curve((x + s * 0.012, H * f * 0.10), (x + s * w * 0.13, H * f * 0.52), (x + s * w * 0.42 * out, H * f * 0.86), (tipx, tipy))
                c.stroke(p, [0.02, 0.05, 0.085, 0.10, 0.075, 0.02], [k * .55, k * .85, k * 1.02, k * .86, k * .6], 'gouge', base + 0.012 * j)
                for q, g, l in ((0.80, 0.9, 0.15), (0.80, -0.75, 0.13)):      # each lobe ends in three
                    b = p[int(len(p) * q)]
                    d = p[-1] - p[int(len(p) * 0.7)]
                    a = math.atan2(d[1], d[0]) + s * g
                    c.leaf(curve(b, b + np.array([math.cos(a), math.sin(a)]) * l * 0.6, b + np.array([math.cos(a + s * 0.25), math.sin(a + s * 0.25)]) * l, n=20), 0.045, k * 0.78, rib=0.2, base=base + 0.01 * j)
        c.stroke(curve((x, 0.0), (x, H * 0.5), (x, H * 0.88)), [0.055, 0.045, 0.05], [k * .9, k * 1.1, k * 1.25], 'gouge', base)
        # the tip rolls forward and hangs over in five small lobes
        for a, l in ((0, 0.20), (-0.55, 0.19), (0.55, 0.19), (-1.05, 0.17), (1.05, 0.17)):
            e = (x + math.sin(a) * l * 1.05, H * 0.93 - math.cos(a) * l * 0.92)
            c.leaf(curve((x + math.sin(a) * 0.05, H * 0.985), ((x + e[0]) / 2 + math.sin(a) * 0.05, (H * 0.99 + e[1]) / 2 + 0.02), e, n=20), 0.062, k * 1.0, rib=0.15, base=base + k * 0.95 - abs(a) * 0.02)
        c.dome(x, H * 0.965, w * 0.52, 0.062, k * 0.55, base=base + k * 0.95)
    def motif(c, x):
        for s in (-1, 1):                    # a plain leaf standing behind, between each two
            c.leaf([(x + s * m / 2, 0.02), (x + s * m / 2, h * 0.55), (x + s * m / 2, h * 0.93)], 0.17, 0.13, rib=0.45, sharp=0.55)
        leaf(c, x, h * 0.985, 0.47, 0.15, 0.05)
    return repeat(motif, m, h).soften(0.004)


def egg(h=0.70, m=2 / 3):
    def motif(c, x):
        c.dome(x, h * 0.60, 0.170, 0.300, 0.24, 2.2)
        for r, w, k in ((0.232, 0.036, 0.15), (0.288, 0.020, 0.085)):         # the shell the egg sits in
            p = [(x - r, h * 0.99), (x - r * 1.03, h * 0.72), (x - r * 0.92, h * 0.42), (x - r * 0.52, h * 0.60 - r * 1.42), (x, h * 0.60 - r * 1.62)]
            c.stroke(curve(*p, *[(2 * x - a, b) for a, b in p[-2::-1]], n=120), w, k, 'round')
        for s in (-1, 1):                    # the dart
            d = x + s * m / 2
            c.stroke([(d, h * 0.99), (d, h * 0.36)], [0.018, 0.022, 0.026], 0.13, 'round')
            c.leaf([(d, h * 0.52), (d, h * 0.28), (d, h * 0.02)], 0.062, 0.15, rib=-0.25, sharp=0.5)
    return repeat(motif, m, h).soften(0.004)


def waterleaf(h=0.5, m=0.5):
    def motif(c, x):
        for s in (-1, 1):
            c.leaf([(x + s * m / 2, h), (x + s * m / 2, h * .5), (x + s * m / 2, h * 0.04)], 0.05, 0.10, rib=-0.3, sharp=0.5)
            p = curve((x, h * 0.995), (x + s * 0.12, h * 0.93), (x + s * 0.195, h * 0.70), (x + s * 0.155, h * 0.40), (x, h * 0.03))
            c.stroke(p, [0.045, 0.062, 0.070, 0.055, 0.018], [0.08, 0.13, 0.14, 0.12, 0.10], 'gouge')
        c.leaf([(x, h * 0.98), (x, h * .5), (x, h * 0.03)], 0.10, 0.12, rib=0.5, sharp=0.5)
    return repeat(motif, m, h).soften(0.004)


def guilloche(h=0.75, m=1.0):
    b = Relief(W, h, wrap=True)
    n = round(W / m)
    x = np.linspace(0, m / 2, 26)
    def y(q, s):
        return h / 2 + s * h * 0.335 * np.sin(q / m * TAU)
    for i in range(2 * n):                   # two bands; at each crossing the other one lies on top
        for s in (-1, 1):
            q = x + (i - 0.5) * m / 2
            up = (i % 2 == 0) == (s > 0)
            c = Relief(W, h, wrap=True, ground=-9)
            c.stroke(np.stack([q + m / 4, y(q + m / 4, s)], 1), 0.082, 0.085, 'gouge', 0.045 if up else 0.0)
            b.z = np.maximum(b.z, c.z)
    for i in range(2 * n):
        c = i * m / 2 + m / 4
        b.flower(c, h / 2, 0.125, 0.085, petals=6, layers=1, hub=0.34, rot=0.3)
        for s in (-1, 1):
            b.dome(i * m / 2, h / 2 + s * h * 0.36, 0.030, 0.030, 0.045)
    return b.soften(0.004)


def laurel(h=0.6, m=0.5):
    b = Relief(W, h, wrap=True)
    n = round(W / m)
    yy = (np.arange(b.z.shape[0]) + .5) / b.px
    r = lambda y: 0.15 * np.sqrt(np.maximum(0, 1 - ((y / h - .5) / .5) ** 2))
    b.z[:] = r(yy)[:, None]                  # a round bundle of leaves, each lying over the one behind
    for i in range(n * 2):
        x = i * m / 2
        rows = ((0.10, -0.20), (0.50, 0.0), (0.90, 0.20)) if i % 2 else ((0.30, -0.10), (0.70, 0.10))
        for y, a in rows:
            p = curve((x, y * h), (x + 0.26, y * h + a * 0.10), (x + 0.50, y * h + a * 0.26), n=20)
            at, S, A, D, L = b.trace(p, 0.11)
            s = np.clip(S, 0, 1)
            t = np.abs(A) / np.maximum(0.098 * np.sin(math.pi * s ** 0.72) ** 0.8, 1e-6)
            z = float(r(np.array(y * h))) + 0.070 * s - 0.02 + 0.050 * np.maximum(0, 1 - t ** 2.4) ** 0.5 - 0.030 * np.exp(-(A / 0.012) ** 2) * np.clip((0.96 - s) * 6, 0, 1)
            b.top(at, np.where((t < 1) & (S > 0) & (S < 1), z, -9))
        if i % 2 == 0:
            for y in (0.13, 0.5, 0.87):
                b.dome(x + 0.10, y * h, 0.034, 0.034, 0.05, base=float(r(np.array(y * h))) + 0.055)
    return b.soften(0.003)


def bead(h=0.25, m=0.5):
    def motif(c, x):
        c.dome(x, h / 2, 0.135, h * 0.47, 0.115)
        for s in (-1, 1):
            c.dome(x + s * 0.177, h / 2, 0.026, h * 0.46, 0.100, 2.6)
            c.dome(x + s * 0.226, h / 2, 0.022, h * 0.36, 0.075, 2.6)
    return repeat(motif, m, h).soften(0.003)


def pearl(h=0.1875, m=0.2):
    return repeat(lambda c, x: c.dome(x, h / 2, 0.092, h * 0.47, 0.085), m, h, 0.2).soften(0.002)


def rope(h=0.25, m=0.25):
    b = Relief(W, h, wrap=True)
    H, N = b.z.shape
    x, y = np.meshgrid((np.arange(N) + .5) / b.px, (np.arange(H) + .5) / b.px)
    v = (y - h / 2) / (h * 0.48)
    lay = np.sqrt(np.maximum(0, 1 - v * v))
    f = ((x - 0.16 * np.arcsin(np.clip(v, -1, 1))) / m) % 1.0
    b.z = (0.11 * lay * (0.62 + 0.38 * np.sqrt(np.maximum(0, 1 - ((f - .5) * 2) ** 2))) * (1 - 0.10 * np.exp(-((f - 0.5) / 0.06) ** 2))).astype(np.float32)
    return b.soften(0.003)


def rinceau(h=1.25, m=8 / 3):
    """a running scroll of acanthus: the stem swings under a coil, then over the next"""
    def grow(c, P, t, s, l, w, k, base, lobes=4, bend=0.75, lift=0.25):
        d = lambda a: np.array([math.cos(a), math.sin(a)])
        c.leaf(curve(P, P + d(t) * l * .5, P + d(t + s * bend) * l, n=30), w, k, lobes=lobes, base=base, folds=0.14, tip=lift)
    def motif(c, x):
        half, R = m / 2, h * 0.415
        for q, s in ((0, 1), (1, -1)):
            X = x - m / 2 + q * half
            cx, cy = X + half / 2, h / 2
            a = np.linspace(math.pi, TAU, 50)                              # the stem's swing
            stem = np.stack([cx + np.cos(a) * half / 2, cy + s * np.sin(a) * R * np.minimum(1, 0.35 + 0.65 * np.abs(np.sin(a)) + 0.0)], 1)
            c.stroke(stem, [0.036, 0.052, 0.056, 0.050, 0.036], [0.07, 0.09, 0.095, 0.09, 0.07], 'gouge')
            t = np.linspace(0, 1, 140)                                      # the coil that leaves it
            a = -0.42 * math.pi + 1.42 * TAU * t
            r = np.interp(t, [0, 0.25, 0.6, 1], [0.99, 0.90, 0.60, 0.26]) * R
            sp = np.stack([cx + 0.02 + np.cos(a) * r * 1.12, cy + s * np.sin(a) * r], 1)
            c.stroke(sp, [0.050, 0.050, 0.044, 0.030], [0.10, 0.105, 0.10, 0.08], 'gouge', 0.01)
            c.flower(cx + 0.02, cy, R * 0.36, 0.15, petals=8, layers=2, hub=0.24, base=0.03, rot=0.2)
            tan = lambda i: math.atan2(*(sp[min(i + 2, 139)] - sp[max(i - 2, 0)])[::-1])
            for f, g, l, w in ((0.10, -0.10, 0.40, 0.095), (0.215, -0.30, 0.42, 0.10), (0.33, -0.35, 0.40, 0.095), (0.445, -0.25, 0.34, 0.085), (0.565, -0.15, 0.27, 0.070)):
                i = int(f * 139)
                grow(c, sp[i], tan(i) + s * g, s, l, w, 0.115, 0.035)
            for f, l in ((0.28, 0.20), (0.50, 0.17), (0.70, 0.14)):          # small leaves on the inside
                i = int(f * 139)
                grow(c, sp[i], tan(i) + s * 0.55, s, l, 0.045, 0.075, 0.02, lobes=2, bend=0.3)
            # leaves off the stem fill the corners between one coil and the next
            for f, g, l, w in ((0.70, -0.55, 0.42, 0.095), (0.62, -1.05, 0.30, 0.07), (0.16, -0.75, 0.34, 0.08)):
                i = int(f * 49)
                t0 = math.atan2(*(stem[i + 1] - stem[i - 1])[::-1])
                grow(c, stem[i], t0 + s * g, -s, l, w, 0.11, 0.03, bend=0.5)
            B = stem[33]
            for g, l, w in ((0.10, 0.40, 0.09), (0.60, 0.32, 0.075)):         # and a cup of them where the coil starts
                grow(c, B, math.atan2(*(stem[35] - stem[31])[::-1]) + s * g, s, l, w, 0.125, 0.05, bend=0.4)
            c.dome(B[0], B[1], 0.055, 0.085, 0.14, rot=0.5 * s)
    return repeat(motif, m, h, 0.9).soften(0.004)


def flute(h=0.75, m=0.25):
    b = Relief(W, h, wrap=True, ground=0.075)
    H, N = b.z.shape
    x, y = np.meshgrid((np.arange(N) + .5) / b.px, (np.arange(H) + .5) / b.px)
    u = (x / m % 1.0 - .5) * m
    r = m * 0.385
    d = np.hypot(u, np.maximum(0, np.maximum(0.05 + r - y, y - (h - 0.05 - r))))
    b.z = (0.075 - 0.075 * np.sqrt(np.maximum(0, 1 - (d / r) ** 2))).astype(np.float32)
    return b.soften(0.004)


def key(h=0.6, m=0.8):
    def motif(c, x):
        x0 = x - m / 2
        a, b = h * 0.12, h * 0.88
        p = [(x0, a), (x0 + m * 0.86, a), (x0 + m * 0.86, h * 0.66), (x0 + m * 0.36, h * 0.66), (x0 + m * 0.36, h * 0.40), (x0 + m * 0.62, h * 0.40)]
        for i in range(len(p) - 1):
            c.stroke([p[i], p[i + 1]], 0.040, 0.05, 'flat')
        for i in ((x0 + m * 0.12, a, b), ):
            c.stroke([(i[0], i[1]), (i[0], i[2])], 0.040, 0.05, 'flat')
        c.stroke([(x0 + m * 0.12, b), (x0 + m * 1.12, b)], 0.040, 0.05, 'flat')
        c.stroke([(x0 + m * 0.86, a), (x0 + m * 1.12, a)], 0.040, 0.05, 'flat')
    return repeat(motif, m, h).soften(0.004)


def plain(h=0.5):
    r = np.random.default_rng(4)
    b = Relief(W, h, wrap=True)
    b.z = blur(r.standard_normal(b.z.shape).astype(np.float32), 9) * 0.030 + blur(r.standard_normal(b.z.shape).astype(np.float32), 40) * 0.16
    return b


BANDS = [('acanthus', acanthus, 1.0), ('rinceau', rinceau, 8 / 3), ('guilloche', guilloche, 1.0), ('flute', flute, 0.25), ('egg', egg, 2 / 3), ('laurel', laurel, 0.5), ('key', key, 0.8),
         ('waterleaf', waterleaf, 0.5), ('plain', plain, 0.5), ('bead', bead, 0.5), ('rope', rope, 0.25), ('pearl', pearl, 0.2)]


def main(out, only=None):
    os.makedirs(out, exist_ok=True)
    H = round(8 * PX)
    N, R = np.zeros((2, H, H), np.float32), np.ones((2, H, H), np.float32)
    N[:] = 0.5
    y, bands = 0, {}
    for name, make, m in BANDS:
        if only and name not in only:
            continue
        b = make()
        h = b.z.shape[0]
        z = b.z - b.z.min()
        nx, ny = slopes(z, PX)
        o = openness(z, PX, 0.22)
        if only:
            show(f'{out}/{name}.png', z, PX, ao=o)
            continue
        assert y + h <= H, (name, y, h)
        N[0, y:y + h], N[1, y:y + h] = nx * .5 + .5, ny * .5 + .5
        hi = np.clip(z / max(z.max(), 1e-3), 0, 1)
        R[0, y:y + h] = 1.0 - 0.42 * np.clip(hi * 1.5 - 0.45, 0, 1) if name != 'plain' else 0.72       # high places are rubbed smooth
        R[1, y:y + h] = o ** 1.15
        e = 1.5 / H                          # stay clear of the neighbours
        bands[name] = dict(v0=y / H + e, v1=(y + h) / H - e, h=h / PX, m=m, n=round(W / m))
        y += h
        print(name, 'height', round(float(z.max()), 3), flush=True)
    if only:
        return
    print('used', round(y / H * 100), '%')
    N, R = [shrink(a, 1) for a in N], [shrink(a, 1) for a in R]
    save_two(out + '/trim-n.png', *N)
    save_two(out + '/trim-r.png', *R)
    json.dump(dict(w=W, bands=bands), open(out + '/trim.json', 'w'), indent=1)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2].split(',') if len(sys.argv) > 2 else None)
