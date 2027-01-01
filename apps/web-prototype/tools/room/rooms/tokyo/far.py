"""Tokyo from a roof two hundred metres high, half an hour after sunset, Mount Fuji before the last of the light:
    /opt/bv/bin/python rooms/tokyo/far.py OUT SKY SAMPLES SCALE LAYERS
Three layers all round (far.json): city, to the north, where the sun went down; east; west.
One unit is a metre here (seen from one point, a town twice as far and twice as large looks the same)."""
import math, os, sys
import numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(here, '../..'), here]
import vista as W
from surfaces import field, ss
from vista import TAU, Kit, material, tube

EYE, HIGH = (0.0, 5.5, 0.0), 205.0
G = EYE[1] - HIGH                                         # the streets
SUN = np.array((.05, .02, -1.0))
HAZE = (7000, (.150, .125, .27), (.60, .27, .25))         # the air away from the glow, and before it
f32 = np.float32
rad = math.radians


def there(a, far):
    """the place at bearing a (degrees, 0 = north, east is +)"""
    return far * np.sin(np.radians(a)), -far * np.cos(np.radians(a))


# ---- lit windows, drawn ------------------------------------------------------------------------------------------------------

def windows(out):
    """three sheets of 64 by 64 windows: offices lit by the floor, flats lit one by one, glass towers"""
    r = np.random.default_rng(3)
    n, q = 64, 16
    y, x = np.mgrid[0:n * q, 0:n * q]
    X, Y, u, v = x // q, y // q, (x % q + .5) / q, (y % q + .5) / q

    def sheet(name, wall, lit, tone, shape, dim):
        T = tone[r.integers(0, len(tone), (n, n))] * r.uniform(.45, 1.0, (n, n, 1))
        L = np.where(lit[..., None], T, np.array(dim) * r.uniform(.6, 1.4, (n, n, 1)))
        c = np.where(shape[..., None], L[Y, X] * (1 - .25 * v)[..., None], np.array(wall) * (1 + .1 * r.standard_normal((n * q, 1, 1))))
        Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)[::-1]).save(os.path.join(out, name + '.png'))
    white = np.array([(1, .86, .64), (1, .82, .56), (.86, .93, 1.0), (1, .78, .50), (1, .90, .72)])
    warm = np.array([(1, .66, .34), (1, .76, .46), (1, .84, .60), (1, .60, .28), (.80, .90, 1)])
    run = np.zeros((n, n), bool)
    for j in range(n):
        k = 0
        share = r.choice([.92, .75, .45, .12], p=[.34, .28, .22, .16])
        while k < n:
            m = int(r.integers(2, 11))
            run[j, k:k + m] = r.random() < share
            k += m
    sheet('office', (.085, .092, .135), run, white, (np.abs(u - .5) < .42) & (np.abs(v - .52) < .27), (.020, .024, .040))
    sheet('flats', (.135, .125, .150), r.random((n, n)) < .46, warm, (np.abs(u - .5) < .28) & (np.abs(v - .5) < .30), (.014, .016, .026))
    run2 = np.repeat(r.random((n, 1)) < .62, n, 1) & (r.random((n, n)) < .86)
    sheet('glass', (.050, .065, .110), run2, white, (np.abs(u - .5) < .46) & (np.abs(v - .5) < .36), (.016, .024, .044))


# ---- houses by the thousand ----------------------------------------------------------------------------------------------------

def houses(x, z, w, d, h, turn, sx, sy, r, foot=0.0):
    """boxes: their walls, with windows sx by sy metres, and their roofs"""
    n = len(x)
    c, s = np.cos(turn), np.sin(turn)
    A = np.array([(-1, 1), (1, 1), (1, -1), (-1, -1)], float)                          # corners as one walks round, from the front
    P = np.stack([x[:, None] + A[:, 0] * (w / 2)[:, None] * c[:, None] + A[:, 1] * (d / 2)[:, None] * s[:, None],
                  z[:, None] - A[:, 0] * (w / 2)[:, None] * s[:, None] + A[:, 1] * (d / 2)[:, None] * c[:, None]], 2)
    lo, hi = np.full(n, G + foot) if np.ndim(foot) == 0 else G + foot, G + h
    V = np.concatenate([np.stack([P[..., 0], np.repeat(lo[:, None], 4, 1), P[..., 1]], 2), np.stack([P[..., 0], np.repeat(hi[:, None], 4, 1), P[..., 1]], 2)], 1).reshape(-1, 3)
    b = np.arange(n)[:, None] * 8
    F = np.concatenate([b + np.array([i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4]) for i in range(4)], 1).reshape(-1, 4)
    wide = np.stack([w, d, w, d], 1)
    k = np.maximum(1, np.round(wide / np.reshape(sx, (-1, 1)))) / 64                    # whole windows on every wall
    t = np.maximum(1, np.round((hi - lo) / sy)) / 64
    o, p = r.integers(0, 64, (n, 4)) / 64, r.integers(0, 64, n) / 64
    U = np.stack([np.stack([o, np.repeat(p[:, None], 4, 1)], 2), np.stack([o + k, np.repeat(p[:, None], 4, 1)], 2), np.stack([o + k, np.repeat((p + t)[:, None], 4, 1)], 2), np.stack([o, np.repeat((p + t)[:, None], 4, 1)], 2)], 2).reshape(-1, 2)
    R = (b + np.array([4, 5, 6, 7])).reshape(-1, 4)
    return V, F, U, R


def near(x, z, road, gap):
    """how many metres it is to a road"""
    P = np.asarray(road, float)
    out = np.full(len(x), 1e9)
    for a, b in zip(P[:-1], P[1:]):
        t = np.clip(((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / ((b - a) ** 2).sum(), 0, 1)
        out = np.minimum(out, np.hypot(x - a[0] - t * (b[0] - a[0]), z - a[1] - t * (b[1] - a[1])))
    return out < gap


def curve(P, n=60):
    P = np.asarray(P, float)
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(P) - 2):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]
        a, b, c, d = P[i - 1:i + 3]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(out + [P[-2:-1]])


ROADS = [curve([(-60, -420), (-90, -900), (-20, -1700), (-150, -3000), (-300, -5200), (-420, -8600)]),
         curve([(250, -380), (330, -1000), (600, -1900), (820, -3400), (1500, -6200), (1900, -8600)]),
         curve([(-2600, -1500), (-1500, -1250), (-620, -1420), (100, -1240), (900, -1500), (1900, -1350), (3200, -1900)]),
         curve([(-480, -400), (-900, -1100), (-1750, -1900), (-2600, -3500), (-5200, -6600)])]
KEEP = []                                                 # (x, z, reach): places kept free


def town(M):
    r = np.random.default_rng(2026)
    ring = [(430, 1500, 40, 1.0), (1500, 3200, 56, 1.0), (3200, 8900, 104, 1.0)]
    for i, (lo, hi, cell, fill) in enumerate(ring):
        m = int(hi / cell) + 1
        a, b = np.meshgrid(np.arange(-m, m + 1), np.arange(-m, m + 1))
        a, b = a.ravel() * cell + r.uniform(-.13, .13, a.size) * cell, b.ravel() * cell + r.uniform(-.13, .13, a.size) * cell
        turn0 = .32 * np.sin(a / 1900 + 1) + .30 * np.cos(b / 2300)                       # quarters whose streets run each their own way
        far = np.hypot(a, b)
        ok = (far > lo) & (far < hi) & (r.random(a.size) < .93)
        for road in ROADS:
            ok &= ~near(a, b, road, 13 + cell * .42)
        for x, z, reach in KEEP:
            ok &= np.hypot(a - x, b - z) > reach
        x, z, t, far = a[ok], b[ok], turn0[ok], far[ok]
        n = len(x)
        tall = np.exp(1.1 * W.look(W.BIG, x, z, 5200))                                   # some quarters are higher than others
        h = np.clip(r.gamma(2.2, 11, n) * tall + 12, 9, 150) * (1.15 if i == 2 else 1)
        spike = r.random(n) < .045
        h = np.where(spike, r.uniform(90, 178, n), h)
        a = np.degrees(np.arctan2(x, -z))
        free = np.interp(np.abs(a + 1), [0, 13, 22], [-3.2, -3.2, 3.0])                    # how high the houses may stand, seen from here, so that the mountain is free
        h = np.where(np.abs(a + 1) < 22, np.minimum(h, np.maximum(9, HIGH + far * np.tan(np.radians(free)))), h)
        w, d = cell * r.uniform(.52, .84, n), cell * r.uniform(.50, .82, n)
        kind = np.where(h > 80, r.choice([0, 2, 1], n, p=[.45, .35, .20]), r.choice([0, 1, 2], n, p=[.32, .58, .10]))
        parts = []
        for j, (name, sx, sy) in enumerate((('office', 3.4, 3.9), ('flats', 3.6, 3.1), ('glass', 3.0, 4.0))):
            k = kind == j
            V, F, U, R = houses(x[k], z[k], w[k], d[k], h[k], t[k], np.full(k.sum(), sx * (1 if i < 2 else 1.7)), sy * (1 if i < 2 else 1.7), r)
            parts += [(V, F, M[name], {'uv': U}), (V, R, M['roof'])]
            if i < 2:                                                                    # lift houses, tanks
                q = r.random(k.sum()) < .8
                X, Z = x[k][q], z[k][q]
                w2, d2 = w[k][q] * r.uniform(.2, .5, q.sum()), d[k][q] * r.uniform(.2, .5, q.sum())
                V, F, U, R = houses(X + r.uniform(-.2, .2, q.sum()) * w[k][q], Z + r.uniform(-.2, .2, q.sum()) * d[k][q], w2, d2, h[k][q] + r.uniform(2.5, 7, q.sum()), t[k][q], np.full(q.sum(), 4.0), 4.0, r, h[k][q] - 1)
                parts += [(V, F, M['dull']), (V, R, M['dull'])]
        W.put(W.mesh('town%d' % i, parts))
        top = h > 62
        if i < 2:
            W.scatter(DOT['red'], np.stack([x, G + h + 3, z], 1)[top], 0.0, np.clip(far[top] / 900, .8, 2.4))
        s = r.random(n) < (.055 if i == 0 else .035 if i == 1 else 0)                    # signs that shine, on roofs and fronts
        if s.any():
            tone = np.array([(2.4, .35, .75), (.30, 1.7, 2.2), (2.6, 1.3, .30), (.45, 2.0, .75), (2.2, 2.1, 1.9), (2.5, .30, .20), (.7, .65, 2.6)])
            a = np.arctan2(-x[s], -z[s]) + r.normal(0, .5, s.sum())                       # they look at us, more or less
            W.scatter(DOT['sign'], np.stack([x[s], G + h[s] + 3, z[s]], 1), a, np.stack([r.uniform(7, 17, s.sum()), np.ones(s.sum()), r.uniform(3, 8, s.sum())], 1), tone[r.integers(0, len(tone), s.sum())] * r.uniform(.5, 1, (s.sum(), 1)))
        if i < 2:                                                                       # lamps in the streets between them
            e = r.random(n) < .9
            W.scatter(DOT['street'], np.stack([x + cell * .5, np.full(n, G + 7.0), z + cell * .5], 1)[e], 0.0, np.clip(far[e] / 1100, .9, 2.2))


# ---- the towers one knows ------------------------------------------------------------------------------------------------------------

def tall(M, a, far, w, d, h, kind, turn=None, crown='flat'):
    """one tower at bearing a, `far` metres off, h metres high"""
    r = np.random.default_rng(int(abs(a) * 100 + far))
    x, z = there(a, far)
    t = -rad(a) if turn is None else turn
    sx, sy = {'office': (3.4, 3.9), 'flats': (3.6, 3.2), 'glass': (3.0, 4.0)}[kind]
    one = lambda x, z, w, d, h, foot=0.0: houses(np.array([x]), np.array([z]), np.array([float(w)]), np.array([float(d)]), np.array([float(h)]), np.array([t]), np.array([sx]), sy, r, np.array([float(foot)]))
    parts = []

    def block(w, d, h, foot=0.0, m=kind):
        V, F, U, R = one(x, z, w, d, h, foot)
        parts.append((V, F, M[m], {'uv': U}))
        parts.append((V, R, M['roof']))
    block(w, d, h)
    if crown == 'steps':
        for i, k in enumerate((.78, .56, .34)):
            block(w * k, d * k, h + 11 * (i + 1), h + 11 * i - .5, 'crown' if i == 1 else kind)
    elif crown == 'lit':
        block(w * 1.012, d * 1.012, h + 5, h - 3, 'crown')
        block(w * .6, d * .6, h + 13, h + 4, 'dull')
    elif crown == 'mast':
        block(w * .5, d * .5, h + 12, h - 1, 'dull')
        parts.append((*tube([(x, G + h + 10, z), (x, G + h + 58, z)], 1.5)[:2], M['white']))
    else:
        block(w * .62, d * .5, h + 8, h - 1, 'dull')
    W.put(W.mesh('tall', parts))
    c, s = math.cos(t), math.sin(t)
    W.scatter(DOT['red'], [(x + (p * w * c + q * d * s) / 2, G + h + 6, z + (-p * w * s + q * d * c) / 2) for p in (-1, 1) for q in (-1, 1)], 0.0, far / 700)


def lattice(line, sides, levels, r0, stuff, M, turn=0.0, cross=True):
    """an open tower of steel: line: [(height, half its width)]"""
    H, B = np.array(line, float).T
    ys = np.interp(np.linspace(0, 1, levels) ** .8, (H - H[0]) / (H[-1] - H[0]), H)
    P = []
    for y in ys:
        b = float(np.interp(y, H, B))
        P.append([(b * math.sqrt(2) * math.cos(turn + (k + .5) * TAU / sides), y, b * math.sqrt(2) * math.sin(turn + (k + .5) * TAU / sides)) for k in range(sides)])
    parts = []
    for i in range(levels - 1):
        r = r0 * (.45 + .55 * float(np.interp(ys[i], H, B)) / B[0])
        for k in range(sides):
            a, b, c, d = P[i][k], P[i][(k + 1) % sides], P[i + 1][k], P[i + 1][(k + 1) % sides]
            for p, q, e in ((a, c, 1.5), (c, d, .8)) + (((a, d, .6), (b, c, .6)) if cross else ()):
                parts.append((*tube([p, q], r * e, 4)[:2], M[stuff]))
    return parts


def tokyo_tower(M):
    line = [(0, 46), (30, 32), (62, 22), (100, 14.5), (145, 9.6), (200, 6.0), (250, 3.4), (262, 3.0)]
    parts = lattice(line, 4, 30, 1.7, 'orange', M, turn=.35)
    for y0, y1, w, m in ((58, 66, 17, 'gold'), (143, 149, 13.5, 'gold'), (149, 155, 14.5, 'deck'), (155, 158, 13, 'gold'), (247, 256, 5.0, 'deck')):
        V, F, U = W.slabs(np.array([(-w, w, y0, y1, -w, w)], float))
        c, s = math.cos(.35), math.sin(.35)
        V = np.stack([V[:, 0] * c + V[:, 2] * s, V[:, 1], -V[:, 0] * s + V[:, 2] * c], 1)
        parts.append((V, F, M[m]))
    for y0, y1, r, m in ((256, 288, 2.2, 'white'), (288, 312, 1.6, 'orange'), (312, 333, .9, 'white')):
        parts.append((*tube([(0, y0, 0), (0, y1, 0)], r, 6)[:2], M[m]))
    x, z = there(-20.5, 1120)
    W.put(W.mesh('tower', parts), (x, G + 18, z))
    W.scatter(DOT['red'], [(x, G + 18 + 334, z)], 0.0, 2.2)
    r = np.random.default_rng(5)                                                    # the park at its foot, cherries lit from below among dark trees
    a, q = r.uniform(0, TAU, 700), 170 * np.sqrt(r.random(700))
    ok = q > 42
    x, z, q = x + np.cos(a[ok]) * q[ok], z + np.sin(a[ok]) * q[ok] * 1.2, q[ok]
    pink = r.random(len(x)) < .42
    W.scatter(DOT['bush'], np.stack([x, np.full(len(x), G + 14.0), z], 1)[~pink], a[ok][~pink], r.uniform(6, 10, (~pink).sum()))
    W.scatter(DOT['bloom'], np.stack([x, np.full(len(x), G + 12.0), z], 1)[pink], a[ok][pink], r.uniform(5, 8, pink.sum()))


def skytree(M):
    line = [(0, 33), (60, 28), (150, 22), (250, 17), (345, 14.5), (430, 11), (500, 6)]
    parts = lattice(line, 8, 34, 2.1, 'violet', M)
    parts.append((*W.spun([(b * .8, y) for y, b in line], 20)[:2], M['core']))
    for y0, y1, w0, w1, m in ((338, 352, 17, 27, 'violet'), (352, 366, 27, 28, 'deck'), (366, 372, 28, 20, 'violet'), (445, 455, 13, 18, 'violet'), (455, 463, 18, 17, 'deck')):
        parts.append((*W.spun([(w0, y0), (w1, y1), (.1, y1 + .5)], 24)[:2], M[m]))
    parts.append((*tube([(0, 470, 0), (0, 634, 0)], 3.6, 8)[:2], M['white']))
    x, z = there(104, 2350)
    W.put(W.mesh('skytree', parts), (x, G, z))
    W.scatter(DOT['red'], [(x, G + 636, z), (x, G + 560, z)], 0.0, 3.2)


def cocoon(M, a, far, h):
    """a tower like a cocoon: white threads wound over dark glass"""
    line = [(24 * math.sin(math.pi * (.16 + .80 * t)) ** .62, h * t) for t in np.linspace(0, 1, 30)]
    V, F, U = W.spun(line, 40)[:3] if len(W.spun(line, 40)) > 2 else (*W.spun(line, 40), None)
    n = len(F)
    parts = [(V, F, M['glass'], {'uv': np.stack([np.tile([0, 1 / 40, 1 / 40, 0], n) * .75 + np.repeat(np.arange(n) % 40, 4) / 40 * .75, V[F.reshape(-1), 1] / (4 * 64)], 1)})]
    R = lambda t: float(np.interp(t, np.linspace(0, 1, 30), [p[0] for p in line])) * 1.02
    for k in range(9):
        for q in (-1, 1):
            parts.append((*tube([(R(t) * math.cos(k / 9 * TAU + q * t * 2.6), h * t, R(t) * math.sin(k / 9 * TAU + q * t * 2.6)) for t in np.linspace(0, 1, 26)], .75, 4)[:2], M['white']))
    x, z = there(a, far)
    W.put(W.mesh('cocoon', parts), (x, G, z))


def towers(M):
    for a, far, w, d, h, kind, crown in (
            (11.6, 1650, 52, 40, 262, 'office', 'flat'), (14.4, 1180, 44, 34, 251, 'glass', 'lit'), (21.9, 1320, 40, 40, 318, 'glass', 'lit'), (25.4, 1550, 58, 36, 246, 'office', 'flat'), (28.4, 1080, 38, 34, 262, 'flats', 'mast'), (32.6, 1400, 50, 42, 284, 'office', 'steps'), (37.5, 1700, 46, 40, 250, 'glass', 'lit'), (42.5, 1050, 40, 34, 232, 'office', 'flat'),
            (48.5, 1500, 48, 40, 276, 'glass', 'lit'), (55.5, 980, 40, 36, 240, 'flats', 'lit'), (63.0, 1300, 52, 38, 262, 'office', 'steps'), (-13.0, 2300, 60, 46, 252, 'office', 'lit'), (-28.8, 1500, 46, 40, 256, 'glass', 'lit'), (-34.5, 1750, 56, 50, 300, 'office', 'steps'), (-39.5, 1150, 38, 36, 238, 'flats', 'mast'), (-46.0, 1450, 50, 38, 268, 'glass', 'lit'), (-53.5, 1080, 44, 38, 246, 'office', 'flat'), (-62.0, 1500, 48, 40, 274, 'office', 'lit'),
            (74, 1100, 42, 36, 258, 'glass', 'lit'), (82, 1500, 50, 40, 280, 'office', 'steps'), (91, 1200, 40, 36, 240, 'flats', 'mast'), (117, 1300, 46, 40, 264, 'office', 'lit'), (127, 1000, 40, 34, 236, 'glass', 'flat'), (139, 1500, 52, 40, 290, 'office', 'steps'), (151, 1100, 40, 38, 246, 'flats', 'lit'), (163, 1350, 48, 40, 270, 'glass', 'lit'), (174, 1150, 42, 36, 244, 'office', 'flat'),
            (-75, 1250, 46, 40, 262, 'glass', 'lit'), (-85, 1000, 40, 36, 238, 'office', 'flat'), (-95, 1500, 52, 40, 296, 'office', 'steps'), (-107, 1150, 42, 38, 250, 'flats', 'mast'), (-118, 1350, 50, 40, 272, 'glass', 'lit'), (-131, 1050, 40, 36, 242, 'office', 'lit'), (-143, 1450, 50, 42, 284, 'office', 'steps'), (-155, 1100, 42, 36, 248, 'glass', 'lit'), (-167, 1300, 46, 40, 262, 'flats', 'flat')):
        tall(M, a, far, w, d, h, kind, crown=crown)
    cocoon(M, 17.9, 1150, 268)
    x, z = there(35.6, 1120)                                                        # two towers on one foot
    for q in (-1, 1):
        a = 35.6 + q * 1.45
        tall(M, a, 1120, 34, 34, 252, 'office', turn=-rad(35.6))
        tall(M, a, 1118, 24, 24, 268, 'office', turn=-rad(35.6) + math.pi / 4)
    tall(M, 35.6, 1122, 84, 40, 172, 'office')


# ---- Fuji, the hills before it, the last lights of the plain ----------------------------------------------------------------------------------

def fuji(M):
    far, H = 8400.0, 8400 * math.tan(rad(5.6))
    px = np.array([0, .085, .115, .22, .40, .62, .90, 1.25, 1.70, 2.3, 3.1, 4.2, 5.6]) * H
    py = np.array([.955, .975, 1.0, .895, .755, .615, .475, .345, .232, .140, .072, .024, -.01]) * H
    nr, na = 200, 720
    R, A = np.meshgrid(np.concatenate([np.linspace(0, .5, 90) ** 1.0 * H, np.linspace(.5, 5.4, nr - 90)[0:] * H]), np.arange(na) / na * TAU, indexing='ij')
    k = np.clip((R / H - .10) / .5, 0, 1)
    n1, n2 = W.look(W.BIG, A / TAU * 1000, np.full_like(A, 77.0), 500), W.look(W.FINE, A / TAU * 1000, R / H * 60, 260)
    ribs = np.abs(W.look(W.BIG, A / TAU * 1000 + 40 * np.sin(R / H * 2), np.full_like(A, 300.0), 125))
    Y = np.interp(R, px, py) + H * k * (.020 * n1 - .034 * ribs + .010 * n2) * np.clip(2.2 - R / H, .3, 1)
    Y += H * .035 * np.exp(-((A - 2.62) * 9) ** 2 - ((R / H - .62) * 9) ** 2)                 # the small crater on its side
    X, Z = R * np.cos(A), R * np.sin(A)
    V = np.stack([X, Y, Z], 2)
    gx, gy = np.gradient(V, axis=0), np.gradient(V, axis=1)
    N = np.cross(gy, gx)
    N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-9
    N *= np.sign(N[..., 1:2] + 1e-9)
    up = Y / H
    line = .60 + .055 * n1 + .16 * (ribs - .5) + .03 * n2
    snow = ss(line - .02, line + .05, up)
    # painted: a dark shape before the glow; its snow keeps some blue of the sky, warmer to the left and right where the glow reaches round it
    sky = .45 + .55 * np.clip(N[..., 1], 0, 1)
    side = np.clip(np.abs(N[..., 0]) * .9, 0, 1)
    rock = np.array((.135, .105, .215))
    ice = np.array((.36, .30, .52)) * sky[..., None] + np.array((.34, .15, .15)) * side[..., None]
    c = rock * (.75 + .5 * sky[..., None]) * (1 + .10 * n2)[..., None] * (1 - snow[..., None]) + ice * (1 - .45 * ribs)[..., None] * snow[..., None]
    low = ss(.42, .02, up)[..., None]                                                          # its foot is lost in the evening haze
    c = c * (1 - low * .86) + np.array((.50, .245, .27)) * low * .86
    i = (np.arange(nr - 1)[:, None] * na + np.arange(na)[None]).ravel()
    j = (np.arange(nr - 1)[:, None] * na + (np.arange(na)[None] + 1) % na).ravel()
    F = np.stack([i, i + na, j + na, j], 1)
    W.put(W.mesh('fuji', [(V.reshape(-1, 3), F, M['painted'], {'col': c.reshape(-1, 3), 'smooth': True})]), (*[v for v in (there(0, far)[0], EYE[1], there(0, far)[1])],))
    for far, high, seed, col, foot in ((7900, 1.62, 1, (.225, .150, .275), (.40, .21, .27)), (7000, 1.10, 2, (.165, .115, .235), (.33, .18, .25))):       # the hills
        a = np.linspace(-79, 79, 1600)
        ridge = high * (.62 + .26 * W.look(W.BIG, a * 9 + seed * 300, a * 0 + 50 * seed, 700) + .10 * W.look(W.FINE, a * 9, a * 0 + 20 * seed, 700)) * (1 - .42 * np.exp(-(a / 13) ** 2))
        ts = np.linspace(-1.8, 1, 12)
        P = np.stack([np.stack([there(a, far)[0], EYE[1] + far * np.tan(np.radians(np.where(t > 0, ridge * t, .9 * t))), there(a, far)[1]], 1) for t in ts])
        C = np.stack([np.array(col) * ss(-.6, .9, t) + np.array(foot) * (1 - ss(-.6, .9, t)) for t in ts])[:, None].repeat(len(a), 1)
        i = (np.arange(len(ts) - 1)[:, None] * len(a) + np.arange(len(a) - 1)[None]).ravel()
        W.put(W.mesh('hills', [(P.reshape(-1, 3), np.stack([i, i + 1, i + 1 + len(a), i + len(a)], 1), M['painted'], {'col': C.reshape(-1, 3)})]))
    a = np.linspace(78, 282, 500)                                                                # where there are none: the edge of the plain, blue as the night that comes from there
    P = np.concatenate([np.stack([there(a, 8700)[0], EYE[1] + 8700 * np.tan(np.radians(e + .10 * W.look(W.BIG, a * 9, a * 0, 700) * (e > 0))), there(a, 8700)[1]], 1) for e in (-1.9, -.5, .28)])
    C = np.repeat(np.array([(.17, .125, .23), (.15, .12, .25), (.115, .10, .245)]), len(a), 0)
    i = (np.arange(2)[:, None] * len(a) + np.arange(len(a) - 1)[None]).ravel()
    W.put(W.mesh('plain', [(P, np.stack([i, i + 1, i + 1 + len(a), i + len(a)], 1), M['painted'], {'col': C})]))


def lights(M):
    """roads with lamps and cars, and the glimmer of the plain as far as the hills"""
    r = np.random.default_rng(9)
    for road in ROADS:
        d = np.gradient(road, axis=0)
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(road, axis=0).T))])
        side = np.stack([-d[:, 1], d[:, 0]], 1)
        L, Q = road + side * 11, road - side * 11
        V = np.concatenate([np.stack([p[:, 0], np.full(len(p), G + 13.0), p[:, 1]], 1) for p in (L, Q)])
        i, n = np.arange(len(road) - 1), len(road)
        W.put(W.mesh('road', [(V, np.stack([i, i + n, i + n + 1, i + 1], 1), M['asphalt'])]))
        at = lambda t, off: np.stack([np.interp(t, s, road[:, 0]) + np.interp(t, s, side[:, 0]) * off, np.full(len(t), G + 15.0), np.interp(t, s, road[:, 1]) + np.interp(t, s, side[:, 1]) * off], 1)
        for off in (-12, 12):
            t = np.arange(0, s[-1], 34.0)
            P = at(t, off)
            P[:, 1] += 7
            W.scatter(DOT['sodium'], P, 0.0, np.clip(np.hypot(P[:, 0], P[:, 2]) / 1300, .8, 3.0))
        out = 1 if road[-1, 1] < road[0, 1] - 500 else 0                                         # cars that go away show red lamps, those that come white ones
        for lane, off in enumerate((-8, -4.6, 4.6, 8)):
            t = np.cumsum(r.gamma(2.0, 13, int(s[-1] / 24)))
            P = at(t[t < s[-1]], off)
            away = (off > 0) if out else (off > 0) ^ True
            W.scatter(DOT['tail' if away else 'head'], P, 0.0, np.clip(np.hypot(P[:, 0], P[:, 2]) / 1200, .8, 3.0))
    n = 12000                                                                               # lights too far for houses
    a, far = r.uniform(-180, 180, n), 3600 + 5000 * r.random(n) ** .8
    x, z = there(a, far)
    tone = np.array([(1.5, .82, .36), (1.5, 1.2, .85), (1.1, 1.2, 1.4), (1.5, .62, .24)])[r.integers(0, 4, n)]
    W.scatter(DOT['far'], np.stack([x, G + r.uniform(8, 60, n), z], 1), 0.0, far / 2300 * r.uniform(.5, 1.25, n), tone)
    W.put(W.mesh('ground', [(np.array([(-8900, G, 8900), (8900, G, 8900), (8900, G, -8900), (-8900, G, -8900)], float), np.array([(0, 1, 2, 3)]), M['ground'])]))


DOT = {}


def build(tmp):
    os.makedirs(tmp, exist_ok=True)
    windows(tmp)
    m, l = material, W.lamp
    p = lambda n: os.path.join(tmp, n + '.png')
    M = {'office': m('office', rough=.35, picture=p('office'), lit=1.30), 'flats': m('flats', rough=.7, picture=p('flats'), lit=1.35), 'glass': m('glass', rough=.10, picture=p('glass'), lit=1.15),
         'roof': m('roof', (.060, .058, .072), .9, noise=.3, scale=.05), 'dull': m('dull', (.10, .095, .11), .85, noise=.2, scale=.1), 'asphalt': m('asphalt', (.035, .034, .042), .7), 'ground': m('ground', (.050, .042, .052), .9, noise=.4, scale=.01, glow=.22),
         'crown': l('crown', (1.9, 1.35, .75), (.8, .5, .25)), 'white': m('white', (.75, .74, .78), .5, glow=.62), 'deck': l('deck', (2.6, 2.1, 1.3), (1.5, 1.1, .6)), 'gold': l('gold', (2.3, 1.25, .42), (1, .5, .15)),
         'orange': l('orange', (2.35, .72, .115), (1.2, .36, .06)), 'violet': l('violet', (.92, .72, 1.95), (.5, .4, 1.1)), 'core': m('core', (.20, .19, .32), .6, glow=.4), 'painted': l('painted', None, (.2, .12, .15))}
    ball = lambda r, k=5: W.spun([(.02, -r), (r * .8, -r * .6), (r, 0), (r * .8, r * .6), (.02, r)], k)[:2]
    q = np.array([(-.5, 0, 0), (.5, 0, 0), (.5, 1, 0), (-.5, 1, 0)], float)
    box = np.array([(-.5, 0, .5), (.5, 0, .5), (.5, 1, .5), (-.5, 1, .5)], float)
    bush = lambda: (lambda V, F: (V * (1 + .30 * np.sin(V[:, [1, 2, 0]] * 5 + 1)), F))(*W.spun([(.02, -.7), (.75, -.45), (1.0, 0), (.80, .50), (.35, .82), (.02, .9)], 9)[:2])
    for n, mat, s in (('red', l('red', (3.0, .16, .07), (.4, .02, .01)), ball(1.5)), ('street', l('street', (2.6, 1.55, .72), (9, 5, 2.2)), ball(1.2)), ('sodium', l('sodium', (2.9, 1.45, .46), (10, 4.6, 1.4)), ball(1.1)), ('head', l('head', (2.9, 2.6, 2.1), (3, 2.6, 2)), ball(1.0)), ('tail', l('tail', (2.6, .20, .09), (1.5, .1, .04)), ball(1.0))):
        DOT[n] = W.mesh(n, [(*s, mat)])
    DOT['far'] = W.mesh('far', [(*ball(1.5, 4), W.painted(l('farlight', None, (0, 0, 0))))])
    DOT['sign'] = W.mesh('sign', [(box, np.array([(0, 1, 2, 3)]), W.painted(l('signlight', None, (.6, .5, .6))))])
    DOT['bush'] = W.mesh('bush', [(*bush(), m('bush', (.040, .062, .040), .9, noise=.4, scale=.4), {'smooth': True})])
    DOT['bloom'] = W.mesh('bloom', [(*bush(), m('bloom', (.80, .52, .58), .9, noise=.25, scale=.4, glow=.50), {'smooth': True})])
    x, z = there(-20.5, 1120)
    KEEP.extend([(x, z, 215)] + [(*there(a, 1120), 60) for a in (33.5, 35.6, 37.7)] + [(*there(17.9, 1150), 45), (*there(104, 2350), 90)])
    town(M)
    towers(M)
    tokyo_tower(M)
    skytree(M)
    fuji(M)
    lights(M)


def main(out, sky, samples, scale, layers):
    os.makedirs(out, exist_ok=True)
    W.begin('tokyo', EYE, SUN, haze=HAZE)
    build(os.path.join(out, 'win'))
    W.light(np.load(os.path.join(sky, 'sky.npy')) * 1.7, 0.0, (1, 1, 1), .05, 3.0)
    for l in layers:
        W.render(out, l, samples, scale)


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], int(a[2]), float(a[3]), a[4].split(','))
