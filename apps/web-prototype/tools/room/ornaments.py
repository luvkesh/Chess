"""Single carved ornaments of a classical room: a mirror's crest, consoles, rosettes, sprays for the corners
of frames. Run with Blender's Python: ornaments.py OUT WORK HORSE.npz
Each is drawn as a height picture (relief.py); its relief is modelled lightly and wears a picture of
the rest. Leaves OUT/orn-n.png, orn-r.png (one sheet, 8 by 8 units) and OUT/<name>.part, so that gilt,
plaster, marble and wood can all be made of them."""
import math, os, sys
import numpy as np
from relief import Relief, TAU, PX, blur, slopes, openness, shrink, save_two, show
from trims import curve, spiral
import sdf
import parts as P

W = 8.0
d = lambda a: np.array([math.cos(a), math.sin(a)])


def spray(c, p, t, l, w, k, bend=0.6, lobes=4, base=0.0, tip=0.2):
    """an acanthus leaf that leaves p at angle t and curls by `bend`"""
    p = np.asarray(p, float)
    c.leaf(curve(p, p + d(t) * l * .35, p + d(t + bend * .45) * l * .72, p + d(t + bend) * l, n=40), w, k, lobes=lobes, base=base, folds=0.15, tip=tip)


def scallop(c, x, y, R, a0, spread, n, k, base=0.0):
    """a shell opening from (x, y) toward a0"""
    for i in range(n):
        a = a0 + ((i + .5) / n - .5) * spread
        r = R * (1 - 0.10 * abs((i + .5) / n - .5) * 2)
        w = R * math.sin(spread / n / 2) * 1.02
        c.stroke([np.array([x, y]) + d(a) * R * .10, np.array([x, y]) + d(a) * r * .6, np.array([x, y]) + d(a) * (r - w)], [0.03, w * .62, w], [k * .45, k * .85, k * 1.0], 'round', base)
    c.dome(x + d(a0)[0] * R * .06, y + d(a0)[1] * R * .06, R * .21, R * .17, k * 1.1, rot=a0 - math.pi / 2, base=base)


def crest():
    """right half; the middle is x = 0, the frame's top edge runs through (0, 1.45) and falls away"""
    c = Relief(3.4, 3.2, ground=-9)
    scallop(c, 0.0, 1.72, 1.32, math.pi / 2, 2.9, 11, 0.30, 0.05)
    path = curve((0.10, 1.50), (0.62, 1.38), (1.20, 1.24), (1.72, 1.02), (2.18, 0.70), (2.62, 0.28), n=100)
    c.stroke(path, [0.10, 0.12, 0.115, 0.10, 0.08, 0.05], [0.16, 0.19, 0.18, 0.16, 0.13, 0.08], 'gouge')
    s = spiral(1.62, 1.56, 0.44, 0.10, -0.62 * math.pi, 1.42, 130)
    c.stroke(s, [0.085, 0.080, 0.065, 0.040], [0.20, 0.20, 0.17, 0.12], 'gouge', 0.02)
    c.flower(1.62, 1.56, 0.20, 0.17, petals=6, layers=2, base=0.06)
    s = spiral(2.52, 0.86, 0.30, 0.07, -0.55 * math.pi, 1.36, 110)
    c.stroke(s, [0.060, 0.055, 0.045, 0.030], [0.15, 0.15, 0.12, 0.09], 'gouge', 0.01)
    c.dome(2.52, 0.86, 0.085, 0.085, 0.15, base=0.04)
    for p, t, l, w, b in (((0.45, 1.42), 1.10, 0.95, 0.20, -0.9), ((0.95, 1.33), 1.35, 0.72, 0.16, 0.9), ((1.28, 1.90), 1.9, 0.62, 0.15, -1.0), ((1.95, 1.75), 0.75, 0.60, 0.14, -0.9), ((2.05, 1.28), 0.35, 0.62, 0.13, 0.8),
                          ((2.10, 0.78), -0.35, 0.40, 0.10, -0.7), ((2.63, 1.02), 0.9, 0.42, 0.10, -0.9), ((2.62, 0.30), -0.85, 0.50, 0.11, 0.35), ((1.55, 1.10), -0.75, 0.42, 0.11, 0.5), ((0.80, 1.36), -0.35, 0.40, 0.10, -0.2)):
        spray(c, p, t, l, w, 0.21, b, 4, 0.03)
    c.dome(0.0, 1.50, 0.24, 0.20, 0.34, base=0.12)
    c.stroke([(0.24 * math.cos(a) * 1.12, 1.50 + 0.20 * math.sin(a) * 1.16) for a in np.linspace(-1.7, 1.7, 40)], 0.035, 0.09, 'round', 0.20)
    return c.soften(0.006)


def horse_relief(V, F, w, k):
    """the knight's head seen from its side, as heights: w units wide"""
    r = np.random.default_rng(1)
    a, b, q = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    pts = [np.concatenate([a, b, q, (a + b + q) / 3])]
    for _ in range(14):
        u = r.random((len(F), 2))
        u = np.where(u.sum(1, keepdims=True) > 1, 1 - u, u)
        pts.append(a + (b - a) * u[:, :1] + (q - a) * u[:, 1:])
    p = np.concatenate(pts)
    x0, x1, y0 = V[:, 0].min(), V[:, 0].max(), V[:, 1].min()
    s = w / (x1 - x0)
    c = Relief(w + 0.1, (V[:, 1].max() - y0) * s + 0.1, ground=-9)
    i, j = ((p[:, 0] - x0) * s * PX + 0.05 * PX).astype(int), ((p[:, 1] - y0) * s * PX + 0.05 * PX).astype(int)
    z = np.full(c.z.shape, -9, np.float32)
    np.maximum.at(z, (j.clip(0, z.shape[0] - 1), i.clip(0, z.shape[1] - 1)), p[:, 2].astype(np.float32))
    for _ in range(3):                                  # close the pinholes between samples
        hole = z < -1
        n = np.max([np.roll(z, q, (0, 1)) for q in ((0, 1), (0, -1), (1, 0), (-1, 0))], 0)
        full = np.sum([np.roll(z, q, (0, 1)) > -1 for q in ((0, 1), (0, -1), (1, 0), (-1, 0))], 0) >= 3
        z = np.where(hole & full, n, z)
    m = z > -1
    zz = np.where(m, np.clip(z, 0, None) / V[:, 2].max(), 0)
    c.z = np.where(m, k * (0.22 + 0.78 * zz ** 0.75), -9).astype(np.float32)
    return c


def tablet(H):
    """a knight's head in a wreath of laurel, with scrolls to each side"""
    c = Relief(3.0, 1.3, ground=-9)
    x, y = 1.5, 0.65
    h = horse_relief(*H, 0.56, 0.20)
    c.paste(h, x - h.w / 2 + 0.02, y - 0.40, base=0.03)
    for s in (-1, 1):
        for i in range(11):
            a = -math.pi / 2 + s * (0.16 + i * 0.262)
            q = np.array([x, y]) + d(a) * 0.505
            for o, l in ((0.42, 0.24), (-0.42, 0.24)):
                spray(c, q, a + s * math.pi / 2 + o * s, l, 0.055, 0.10, -o * s * .8, 0, 0.02, 0.1)
            if i % 2:
                e = np.array([x, y]) + d(a + 0.1 * s) * 0.60
                c.dome(e[0], e[1], 0.034, 0.034, 0.09, base=0.02)
        c.stroke([np.array([x, y]) + d(-math.pi / 2 + s * q) * 0.505 for q in np.linspace(0, 2.85, 50)], 0.022, 0.07, 'round', 0.0)
        # ribbon and scroll
        c.stroke(curve((x + s * 0.02, y - 0.50), (x + s * 0.26, y - 0.555), (x + s * 0.50, y - 0.47), (x + s * 0.74, y - 0.53), n=60), [0.045, 0.040, 0.046, 0.012], [0.12, 0.06, 0.10, 0.04], 'round')
        p = curve((x + s * 0.60, y - 0.10), (x + s * 0.85, y + 0.12), (x + s * 1.12, y - 0.02), (x + s * 1.40, y - 0.20), n=60)
        c.stroke(p, [0.03, 0.04, 0.04, 0.02], [0.08, 0.10, 0.09, 0.05], 'gouge')
        sp = spiral(x + s * 1.06, y + 0.24, 0.20, 0.05, -math.pi / 2, s * 1.3, 90)
        c.stroke(sp, [0.040, 0.038, 0.026], [0.10, 0.10, 0.07], 'gouge', 0.01)
        c.dome(x + s * 1.06, y + 0.24, 0.06, 0.06, 0.12, base=0.02)
        for q, t, l, w, b in (((0.74, 0.05), 1.2, 0.42, 0.09, 0.6), ((0.70, -0.06), -0.7, 0.40, 0.09, 0.7), ((1.02, 0.02), -1.0, 0.34, 0.08, 0.7), ((1.16, 0.33), 0.75, 0.28, 0.065, -0.8), ((1.24, -0.10), 0.15, 0.24, 0.06, -0.6)):
            t = t if s > 0 else math.pi - t
            spray(c, (x + s * q[0], y + q[1]), t, l, w, 0.12, b * s, 3, 0.02)
    c.dome(x, y - 0.52, 0.08, 0.06, 0.13, base=0.03)
    return c.soften(0.005)


def roundel():
    c = Relief(1.4, 1.4, ground=-9)
    x = 0.7
    c.stroke([(x + 0.60 * math.cos(a), x + 0.60 * math.sin(a)) for a in np.linspace(0, TAU, 120)], 0.055, 0.12, 'round')
    for i in range(24):
        a = i / 24 * TAU
        c.dome(x + 0.60 * math.cos(a), x + 0.60 * math.sin(a), 0.042, 0.042, 0.10, base=0.075)
    for i in range(8):                           # a ring of acanthus, a ring of plain leaves behind it
        a = (i + .5) / 8 * TAU
        c.leaf([(x + math.cos(a) * r, x + math.sin(a) * r) for r in (0.10, 0.3, 0.53)], 0.13, 0.12, rib=.5)
    for i in range(8):
        a = i / 8 * TAU
        c.leaf([(x + math.cos(a) * r, x + math.sin(a) * r) for r in (0.06, 0.28, 0.50)], 0.165, 0.18, lobes=3, folds=0.18, base=0.02, tip=0.35)
    c.flower(x, x, 0.24, 0.16, petals=8, layers=2, hub=0.34, base=0.14)
    return c.soften(0.005)


def console():
    """the front of a scrolled bracket: a reeded roll above, a long leaf hanging from it"""
    c = Relief(1.4, 3.3, ground=-9)
    x = 0.7
    j, i = np.mgrid[0:c.z.shape[0], 0:c.z.shape[1]]
    X, Y = (i + .5) / PX - x, (j + .5) / PX
    half = 0.60 - 0.12 * np.clip((2.6 - Y) / 2.4, 0, 1)
    body = 0.10 + 0.34 * np.exp(-((Y - 2.86) / 0.30) ** 2) + 0.16 * np.exp(-((Y - 0.28) / 0.22) ** 2)
    ribs = 0.030 * np.abs(np.cos(X / half * math.pi * 2.5)) ** 0.6
    c.z = np.where((np.abs(X) < half) & (Y > 0.04) & (Y < 3.24), body + ribs * np.clip((half - np.abs(X)) / 0.05, 0, 1), -9).astype(np.float32)
    for s in (-1, 1):
        c.stroke([(x + s * 0.555, 3.22), (x + s * 0.555, 2.6), (x + s * 0.44, 0.10)], 0.05, [0.44, 0.24, 0.24], 'round')
    # the leaf: pipes turning out into lobes from the top down
    c.leaf(curve((x, 2.62), (x, 1.9), (x, 1.1), (x, 0.36), n=60), 0.47, 0.20, lobes=7, rib=0.25, folds=0.20, base=0.13, tip=0.5, sharp=0.55)
    c.stroke([(x, 2.60), (x, 1.4), (x, 0.55)], [0.07, 0.05, 0.03], [0.24, 0.22, 0.20], 'three', 0.12)
    for s in (-1, 1):
        for f, l in ((2.30, .52), (1.92, .50), (1.55, .44), (1.20, .36)):
            spray(c, (x + s * 0.05, f), -math.pi / 2 + s * 0.55, l, 0.075, 0.15, s * 0.75, 0, 0.20, 0.5)
    c.stroke([(x - 0.50, 2.66), (x + 0.50, 2.66)], 0.055, 0.40, 'round')
    for k in range(9):
        c.dome(x - 0.44 + k * 0.11, 2.66, 0.05, 0.05, 0.10, base=0.36)
    return c.soften(0.006)


def drop():
    """a fall of bellflowers from a bow"""
    c = Relief(1.1, 3.6, ground=-9)
    x = 0.55
    y = 3.02
    for s in (-1, 1):
        c.stroke(curve((x, y), (x + s * 0.20, y + 0.24), (x + s * 0.42, y + 0.20), (x + s * 0.36, y - 0.02), (x + s * 0.12, y - 0.02), (x, y), n=80), [0.05, 0.075, 0.08, 0.075, 0.05], [0.08, 0.14, 0.12, 0.10, 0.08], 'flat')
        c.stroke(curve((x, y - .02), (x + s * 0.16, y - 0.22), (x + s * 0.30, y - 0.34), (x + s * 0.28, y - 0.62), n=60), [0.045, 0.065, 0.06, 0.05], [0.10, 0.06, 0.10, 0.05], 'flat')
    c.dome(x, y, 0.085, 0.10, 0.18, base=0.04)
    q = y - 0.16
    for k in range(8):
        s = 1.0 - 0.085 * k
        for a, l in ((-0.42, .36), (0.42, .36), (0, .42)):
            c.leaf(curve((x, q), (x + math.sin(a) * l * s * .62, q - math.cos(a) * l * s * .5), (x + math.sin(a) * l * s * 0.80, q - math.cos(a) * l * s), n=20), 0.105 * s, 0.13 * s, rib=0.35, base=0.02 + (0.03 if a == 0 else 0), tip=0.4)
        c.dome(x, q, 0.075 * s, 0.065 * s, 0.17 * s, base=0.02)
        q -= 0.42 * s
        c.dome(x, q + 0.03, 0.032 * s, 0.032 * s, 0.09, base=0.02)
    return c.soften(0.005)


def rose():
    """a sixteenth of the ceiling's rose, stem at the bottom: one great leaf, halves of plain ones beside it"""
    c = Relief(1.7, 3.5, ground=-9)
    x = 0.85
    for s in (-1, 1):
        a = math.pi / 2 + s * TAU / 32
        p = [np.array([x, -0.75]) + d(a) * r for r in (1.0, 2.4, 3.9)]
        c.leaf(p, 0.30, 0.17, rib=0.5, base=0.0, sharp=0.75)
    c.leaf(curve((x, 0.05), (x, 1.1), (x, 2.2), (x, 3.42), n=80), 0.62, 0.26, lobes=7, rib=0.3, folds=0.20, base=0.05, tip=0.55, sharp=0.85)
    c.stroke([(x, 0.05), (x, 1.6), (x, 3.0)], [0.075, 0.06, 0.03], [0.22, 0.26, 0.24], 'three', 0.10)
    for s in (-1, 1):
        for f, l in ((0.55, .45), (1.05, .60), (1.6, .66), (2.15, .60)):
            spray(c, (x + s * 0.05, f), math.pi / 2 - s * 0.5, l, 0.085, 0.16, -s * 0.8, 0, 0.18, 0.5)
    return c.soften(0.008)


def corner():
    """a shell for the corner of a frame, sprays running along both sides from it"""
    c = Relief(2.1, 2.1, ground=-9)
    for m in (0, 1):
        f = (lambda p: p) if not m else (lambda p: np.asarray(p)[..., ::-1])
        c.stroke(f(curve((0.60, 0.42), (0.95, 0.30), (1.35, 0.42), (1.95, 0.30), n=70)), [0.075, 0.08, 0.07, 0.03], [0.16, 0.18, 0.15, 0.07], 'gouge')
        sp = f(spiral(1.12, 0.62, 0.24, 0.06, -0.5 * math.pi, 1.3, 90))
        c.stroke(sp, [0.05, 0.045, 0.03], [0.15, 0.15, 0.10], 'gouge', 0.02)
        c.dome(*f((1.12, 0.62)), 0.08, 0.08, 0.15, base=0.05)
        for q, t, l, w, b in (((0.85, 0.32), -0.25, .50, .11, .55), ((1.35, 0.42), 0.55, .46, .10, -.9), ((1.45, 0.38), -0.55, .40, .09, .7), ((0.80, 0.40), 1.0, .42, .10, .7), ((1.75, 0.34), 0.1, .33, .07, .25)):
            t2, b2 = (t, b) if not m else (math.pi / 2 - t, -b)
            spray(c, f(q), t2, l, w, 0.18, b2, 3, 0.02)
    scallop(c, 0.62, 0.62, 0.60, math.pi * 1.25, 2.7, 9, 0.24, 0.06)
    c.dome(0.68, 0.68, 0.17, 0.17, 0.30, base=0.06)
    return c.soften(0.005)


def plate():
    """a sconce's back: a long oval boss between two leaves"""
    c = Relief(1.1, 2.5, ground=-9)
    x = 0.55
    for s, y in ((1, 1.62), (-1, 0.88)):
        c.leaf(curve((x, y), (x, y + s * .4), (x, y + s * 0.84), n=40), 0.30, 0.19, lobes=5, folds=0.2, tip=0.5, base=0.01)
        for q in (-1, 1):
            spray(c, (x + q * 0.10, y), s * (math.pi / 2 - q * s * 0.75), 0.50, 0.11, 0.16, q * -0.8, 3, 0.01)
    c.dome(x, 1.25, 0.30, 0.46, 0.20, base=0.05)
    c.stroke([(x + 0.345 * math.cos(a), 1.25 + 0.505 * math.sin(a)) for a in np.linspace(0, TAU, 90)], 0.042, 0.13, 'round', 0.03)
    for i in range(26):
        a = i / 26 * TAU
        c.dome(x + 0.345 * math.cos(a), 1.25 + 0.505 * math.sin(a), 0.036, 0.036, 0.08, base=0.13)
    return c.soften(0.005)


def bracket():
    """the scrolled side of a mantel clock"""
    c = Relief(1.2, 1.9, ground=-9)
    s = curve((0.42, 1.66), (0.20, 1.40), (0.34, 1.02), (0.70, 0.72), (0.86, 0.42), (0.62, 0.20), n=90)
    c.stroke(s, [0.09, 0.12, 0.13, 0.13, 0.12, 0.09], [0.22, 0.24, 0.24, 0.24, 0.24, 0.22], 'gouge')
    c.stroke(spiral(0.58, 1.52, 0.23, 0.05, 0.75 * math.pi, -1.25, 80), [0.075, 0.07, 0.045], [0.23, 0.23, 0.16], 'gouge', 0.01)
    c.stroke(spiral(0.50, 0.40, 0.26, 0.05, -0.30 * math.pi, -1.3, 80), [0.085, 0.08, 0.05], [0.23, 0.23, 0.16], 'gouge', 0.01)
    c.dome(0.58, 1.52, 0.09, 0.09, 0.22, base=0.04)
    c.dome(0.50, 0.40, 0.10, 0.10, 0.22, base=0.04)
    for q, t, l, w, b in (((0.30, 1.12), 2.4, .42, .11, -.9), ((0.50, 0.86), 0.9, .50, .12, -.9), ((0.72, 0.70), 0.35, .42, .10, .8), ((0.62, 0.20), -0.15, .48, .11, .7), ((0.24, 1.36), 1.7, .40, .10, -.6)):
        spray(c, q, t, l, w, 0.20, b, 3, 0.05)
    return c.soften(0.005)


def spraysheet():
    """an upright spray of leaves for finials, handles and feet"""
    c = Relief(1.0, 1.4, ground=-9)
    x = 0.5
    for a, l, w in ((0.95, .62, .12), (0.52, .85, .14), (0.0, 1.22, .17)):
        for s in ((-1, 1) if a else (1,)):
            spray(c, (x, 0.10), math.pi / 2 - s * a * .5, l, w, 0.18, -s * a * .8, 4 if a else 5, 0.02 if a else 0.06, 0.4)
    c.dome(x, 0.12, 0.17, 0.10, 0.24, base=0.03)
    return c.soften(0.005)


# name: (maker, where it lies on the sheet, scale there, triangles)
ITEMS = dict(crest=(crest, (0.02, 0.02), 0.94, 1200), console=(console, (3.30, 0.02), 0.92, 460), drop=(drop, (4.66, 0.02), 0.88, 460), rose=(rose, (5.68, 0.02), 0.94, 260), corner=(corner, (0.02, 3.10), 0.92, 430),
             tablet=(None, (2.02, 3.24), 0.72, 900), roundel=(roundel, (4.24, 3.34), 0.90, 340), plate=(plate, (0.02, 5.10), 0.86, 270), bracket=(bracket, (1.02, 5.10), 0.86, 520), spray=(spraysheet, (2.10, 5.10), 0.86, 220))


def main(out, work, horse, only=None):
    os.makedirs(out, exist_ok=True)
    z = np.load(horse)
    H = (z['V'].astype(np.float64), z['F'])
    P.clear()
    S = round(W * PX) // 2                                   # the sheet: 128 dots a unit
    N, R = np.full((2, S, S), .5, np.float32), np.ones((2, S, S), np.float32)
    for name, (make, at, sc, tris) in ITEMS.items():
        if only and name not in only:
            continue
        c = make() if make else tablet(H)
        ground = c.z < -1
        z0 = np.where(ground, 0, np.maximum(c.z, 0)).astype(np.float32)
        nx, ny = slopes(np.where(ground, 0, c.z), PX, False)
        o = openness(z0, PX, 0.25, wrapx=False)
        if only:
            show(f'{work}/{name}.png', z0, PX, False, ao=o)
            continue
        # into the sheet, by averaging
        h, w = round(c.h * sc * S / W), round(c.w * sc * S / W)
        x0, y0 = round(at[0] * S / W), round(at[1] * S / W)
        assert x0 + w <= S and y0 + h <= S, name
        from PIL import Image
        small = lambda a: np.asarray(Image.fromarray(a.astype(np.float32)).resize((w, h), Image.BOX))
        nx, ny, o2 = small(np.where(ground, 0, nx)), small(np.where(ground, 0, ny)), small(o)
        N[0, y0:y0 + h, x0:x0 + w], N[1, y0:y0 + h, x0:x0 + w] = nx * .5 + .5, ny * .5 + .5
        hi = small(np.clip(z0 / max(z0.max(), 1e-3), 0, 1))
        R[0, y0:y0 + h, x0:x0 + w] = 1.0 - 0.42 * np.clip(hi * 1.5 - 0.45, 0, 1)
        R[1, y0:y0 + h, x0:x0 + w] = o2 ** 1.15
        # its relief, as a solid standing on z = 0
        zs = np.where(ground, -0.12, np.maximum(c.z, 0.012)).astype(np.float32)
        zs = blur(zs, 2.2, False)
        def f(p, zs=zs):
            u, v = p[:, 0] * PX - .5, p[:, 1] * PX - .5
            i, j = np.floor(u).astype(int), np.floor(v).astype(int)
            a, b = u - i, v - j
            i0, i1, j0, j1 = i.clip(0, zs.shape[1] - 1), (i + 1).clip(0, zs.shape[1] - 1), j.clip(0, zs.shape[0] - 1), (j + 1).clip(0, zs.shape[0] - 1)
            g = (zs[j0, i0] * (1 - a) + zs[j0, i1] * a) * (1 - b) + (zs[j1, i0] * (1 - a) + zs[j1, i1] * a) * b
            return (p[:, 2] - g) * 0.45
        cell = 0.030
        V, F, _ = sdf.mesh(f, (-0.03, -0.03, -0.06), (c.w + 0.03, c.h + 0.03, float(z0.max()) + 0.08), cell)
        V, F = P.cut(V, F, lambda v: v[:, 2] > -0.03)
        if name == 'crest':
            V, F = P.cut(V, F, lambda v: v[:, 0] > -0.001)
        V, F = P.lighter(V, F, tris)
        V = V.astype(np.float32)
        V[:, 2] = np.maximum(V[:, 2], -0.02)
        UV = np.stack([(at[0] + V[:, 0] * sc) / W, (at[1] + V[:, 1] * sc) / W], 1)
        n = np.zeros_like(V)
        n[:, 2] = 1
        P.save(f'{out}/{name}.part', [dict(mat='orn', V=V, F=F, N=n, UV=UV)])
    if only:
        return
    # the knight's head in the round: chocolate under its glass dome, gilt on the clock
    V, F = z['V'] - np.array([0, z['V'][:, 1].min(), 0], np.float32), z['F']
    k = 1 / V[:, 1].max()
    V = V * k
    n = P.smooth(V, F)
    v, f = P.lighter(V, F, 1900)
    v, f, m, uv = P.unwrap(v, f, angle=60, margin=0.008)
    q = 416
    d8 = P.detail(work, (v, f, m, uv), [(V, F, n, np.ones(3), 0.0)], q * 2, 0.02, 0.05, samples=4, rays=32)[::-1]
    d8 = shrink(d8, 1)
    x0, y0 = S - q - 8, S - q - 4
    N[0, y0:y0 + q, x0:x0 + q], N[1, y0:y0 + q, x0:x0 + q] = d8[..., 0] * .5 + .5, d8[..., 1] * .5 + .5
    R[0, y0:y0 + q, x0:x0 + q] = 0.62 + 0.38 * (1 - np.clip(d8[..., 2], 0, 1))
    R[1, y0:y0 + q, x0:x0 + q] = np.clip(d8[..., 2], 0, 1) ** 1.3
    P.save(f'{out}/horse.part', [dict(mat='orn', V=v, F=f, N=m, UV=np.stack([(x0 + uv[:, 0] * q) / S, (y0 + uv[:, 1] * q) / S], 1))])
    np.savez(work + '/orn-sheet.npz', N=N, R=R)
    save_two(out + '/orn-n.png', *N)
    save_two(out + '/orn-r.png', *R)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4].split(',') if len(sys.argv) > 4 else None)
