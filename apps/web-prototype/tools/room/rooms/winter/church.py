"""The Church of the Savior on Spilled Blood in the snow, for the far view of the Winter Palace (far.py), in metres.
Its long side looks to +z, its bell tower stands in the west (-x), its three apses in the east; far.py turns it a little so
that one sees all its domes: the tall tent over the middle, four enamelled onions round it, the golden one of the tower."""
import math
import numpy as np
from fronts import Front, M, repeat
from vista import Kit, TAU, arched, filled, framed, reveal, spun, tube, turned

BLUE, WHITE, GOLD, GREEN, YELLOW, TURQ, RED = (.020, .075, .42), (.80, .80, .76), (.92, .55, .10), (.018, .235, .085), (.86, .50, .045), (.020, .33, .36), (.42, .045, .03)


def ring(k, one, n, r, start=0.0, at=(0, 0, 0), size=1.0):
    """the same piece (a Kit that looks to +z, its foot at 0) n times round an axis, each looking outward, r from it"""
    P = [(np.asarray(V) * size + [0, 0, r], F, m, o) for V, F, m, o in one.parts()]
    for i in range(n):
        k.more += turned(P, start + i / n * TAU, at)


def moved(k, one, at=(0, 0, 0), turn=0.0, size=1.0):
    k.more += turned(one.parts(), turn, at, size)


def curve(P, n):
    """a smooth line through points"""
    P = np.asarray(P, float)
    Q = np.concatenate([[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]])
    u = np.linspace(0, len(P) - 1 - 1e-9, n)
    i = u.astype(int)
    t = (u - i)[:, None]
    a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]
    return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)


ONION = [(.66, 0), (.83, .13), (.955, .31), (1.0, .50), (.975, .70), (.875, .92), (.70, 1.14), (.50, 1.36), (.315, 1.57), (.175, 1.78), (.085, 1.97), (.035, 2.20)]


# ---- the enamel of the domes: how high and what colour at a turn a (0..1) and a height t (0..1) --------------------------

def tri(x):
    return np.abs((x % 1) * 2 - 1)


def pick(colours, i):
    return np.asarray(colours, float)[np.asarray(i).astype(int) % len(colours)]


def swirl(colours, pairs, twist, thread=.10):
    """ribs that wind up to the tip, a golden thread between them"""
    def f(a, t):
        p = a * pairs * len(colours) + t * twist * len(colours)
        q = p % 1
        c = pick(colours, np.floor(p))
        c = np.where(((q < thread) | (q > 1 - thread))[..., None], np.array(GOLD), c)
        return np.sin(np.pi * q) ** .7, c
    return f


def studs(colours, n=15, k=6.4):
    """cut stones set close, each a small pyramid"""
    def f(a, t):
        u, v = a * n + t * k, a * n - t * k
        x = np.maximum(np.abs(u % 1 - .5), np.abs(v % 1 - .5)) * 2
        c = pick(colours, np.floor(u) + 2 * np.floor(v))
        return 1.25 * (1 - x), np.where((x > .90)[..., None], np.array(WHITE) * .8, c * (1.15 - .3 * x)[..., None])
    return f


def zigzag(colours, n=11, k=8.5):
    def f(a, t):
        p = t * k + .55 * tri(a * n)
        q = p % 1
        return np.sin(np.pi * q) ** .6, np.where((q < .09)[..., None], np.array(GOLD), pick(colours, np.floor(p)))
    return f


def scales(colours, n=16, k=12):
    """roof tiles like the scales of a fish, each with a golden rim"""
    def f(a, t):
        v = t * k
        r = np.floor(v)
        def cell(r):
            x = 2 * np.abs((a * n + .5 * (r % 2)) % 1 - .5)
            return (v - r) - .62 * (1 - np.sqrt(np.maximum(1 - x * x, 0)))
        e = cell(r)
        low = e < 0
        e = np.where(low, e * 0 + (v - r) + .45, e)
        c = pick(colours, np.where(low, r - 1, r))
        return .9 * (1 - np.clip(e, 0, 1)), np.where(((e < .15) & ~low)[..., None], np.array(GOLD), c)
    return f


def onion(k, R, y, pattern=None, at=(0, 0), rows=110, seg=220, tall=1.0, high=.055):
    """a dome of radius R whose foot is at y; pattern: one of the enamels, or None for gold"""
    x, z = at
    P = curve(ONION, rows + 1) * [R, R * tall]
    if pattern is None:
        a = np.arange(seg) / seg * TAU
        rib = 1 + .012 * np.abs(np.sin(a * 14))
        V = np.stack([P[:, :1] * np.cos(a) * rib + x, np.broadcast_to(P[:, 1:] + y, (rows + 1, seg)), P[:, :1] * np.sin(a) * rib + z], -1).reshape(-1, 3)
        i, j = np.meshgrid(np.arange(rows), np.arange(seg), indexing='ij')
        i, j, j1 = i.reshape(-1), j.reshape(-1), (j.reshape(-1) + 1) % seg
        k.shape('dome', V, np.stack([i * seg + j, (i + 1) * seg + j, (i + 1) * seg + j1, i * seg + j1], 1))
    else:
        t, a = np.linspace(0, 1, rows + 1), np.arange(seg + 1) / seg
        A, T = np.meshgrid(a, t)
        h, _ = pattern(A, T)
        r = P[:, :1] * (1 + high * h * np.clip(P[:, :1] / R * 2, 0, 1))
        V = np.stack([r * np.cos(A * TAU) + x, np.broadcast_to(P[:, 1:] + y, A.shape), r * np.sin(A * TAU) + z], -1)
        q = lambda di, dj: V[di:rows + di, dj:seg + dj].reshape(-1, 3)
        W = np.stack([q(0, 0), q(1, 0), q(1, 1), q(0, 1)], 1).reshape(-1, 3)
        C = pattern(*np.meshgrid((np.arange(seg) + .5) / seg, (np.arange(rows) + .5) / rows))[1].reshape(-1, 3)
        k.shape('enamel', W, np.arange(len(W)).reshape(-1, 4), smooth=False, col=np.repeat(C, 4, 0))
    top = y + R * tall * 2.2
    k.shape('gold', *spun([(R * .72, y - .35), (R * .80, y - .18), (R * .72, y), (R * .66, y + .05)], 40)) if x == 0 and z == 0 else k.shape('gold', *(lambda s: (s[0] + [x, 0, z], s[1]))(spun([(R * .72, y - .35), (R * .80, y - .18), (R * .72, y), (R * .66, y + .05)], 40)))
    return top


def cross(k, y, h, at, face=0.0):
    """with three bars, gilt, on a ball; it looks to the palace"""
    c = Kit(M)
    w = .06 * h
    c.shape('gilt', *(lambda s: (s[0], s[1]))(spun([(.02, -.10 * h), (.075 * h, -.04 * h), (.085 * h, .02 * h), (.06 * h, .08 * h), (.02, .11 * h)], 14)))
    c.add('gilt', (-w / 2, w / 2, 0, h, -w / 2, w / 2), (-.24 * h, .24 * h, .58 * h, .58 * h + w, -w / 2, w / 2), (-.12 * h, .12 * h, .78 * h, .78 * h + w * .8, -w / 2, w / 2))
    V, F = tube([(-.14 * h, .36 * h, 0), (.14 * h, .27 * h, 0)], w * .5, 4)
    c.shape('gilt', V, F)
    for x, u in ((-.24, .58 + .0275), (.24, .58 + .0275), (0, 1.0)):
        c.shape('gilt', *(lambda s: (s[0] * .045 * h + [x * h, u * h, 0], s[1]))(spun([(.02, -1), (.7, -.7), (1, 0), (.7, .7), (.02, 1)], 8)))
    moved(k, c, (at[0], y, at[1]), face)


# ---- the pieces of the walls ------------------------------------------------------------------------------------------

def koko(w, h, heart='blue', band='green', deep=.7, sun=False, window=False):
    """a gable shaped like the head-dress of a bride: white and coloured frames one within the other, snow on its back"""
    k = Kit(M)
    L = lambda f, g=None: arched(w * f, h * (g or f), h * .30 * (g or f), 'ogee', 14)
    k.shape('brick', *filled(L(1), 0), smooth=False).shape('white', *reveal(L(1), -deep, 0), smooth=False)
    k.shape('white', *framed(L(.93, .945), w * .035, 0, .22), smooth=False)
    k.shape(band, *filled(L(.84, .88), .05), smooth=False).shape('white', *framed(L(.84, .88), w * .022, 0, .16), smooth=False)
    k.shape('white', *framed(L(.70, .77), w * .03, .05, .15), smooth=False)
    k.shape('brick', *filled(L(.70, .77), .07), smooth=False)
    c = h * .33
    if window:
        q = arched(w * .30, h * .50, h * .36) + [0, h * .06]
        k.shape('glow', *filled(q, .09, h * .06), smooth=False).shape('white', *framed(q, w * .045, .05, .22), smooth=False)
    else:
        r = min(w * .24, h * .26)
        disc = lambda f, z: (lambda s: (np.stack([s[0][:, 0], s[0][:, 2] + c, s[0][:, 1] + z], 1), s[1]))(spun([(r * f, 0), (r * f, .05), (.01, .06)], 28))
        k.shape('gold', *disc(1.10, .05)).shape(heart, *disc(.96, .08))
        a = np.arange(97) / 96 * TAU                                # a flower of eight petals round a golden heart
        q = r * (.30 + (.56 if sun else .48) * np.abs(np.cos(a * 4)) ** .7)
        V = np.concatenate([[(0, c, .24)], np.stack([q * np.cos(a), q * np.sin(a) + c, 0 * a + .14], 1)])
        k.shape('gold' if sun else 'white', V, np.array([(0, i + 1, i + 2) for i in range(96)]), smooth=False)
        k.shape('red' if sun else 'gold', *disc(.26, .22))
    top = L(1.0)[1:-1]
    k.shape('snow', *framed(top, min(.34, h * .06), -deep - .15, .10), smooth=True)
    return k


def melon(h, r):
    """a white column with a bulb at its waist"""
    return spun([(r * 1.6, 0), (r * 1.6, r * .8), (r, r * 1.1), (r, h * .40), (r * 1.25, h * .425), (r * 1.75, h * .47), (r * 1.75, h * .53), (r * 1.25, h * .575), (r, h * .60), (r, h - r * 1.6), (r * 1.5, h - r * 1.1), (r * 1.7, h)], 12)


def shafts(k, P, h, r, rings=(0, .5, 1)):
    """columns of brick with white rings"""
    k.shape('brick', *repeat(*spun([(r, 0), (r, h)], 12), P))
    for q in rings:
        V, F = spun([(r * 1.05, -.42), (r * 1.5, -.30), (r * 1.5, .06), (r * 1.25, .16), (r * 1.25, .30), (r * 1.02, .42)], 12)
        k.shape('white', *repeat(V + [0, min(max(q * h, .42), h - .42), 0], F, P))


def belt(s, x0, x1, y, h, seed=0):
    """a band of sunk squares, a glazed tile in the heart of each"""
    n = max(1, round((x1 - x0) / (h * 1.02)))
    w = (x1 - x0) / n
    s.k.add('white', (x0, x1, y, y + h * .10, 0, .26), (x0, x1, y + h * .90, y + h, 0, .26), *[(x0 + i * w - w * .07, x0 + i * w + w * .07, y + h * .1, y + h * .9, 0, .20) for i in range(n + 1)])
    for i in range(n):
        c = x0 + (i + .5) * w
        s.k.add(('turq', 'yellow', 'green')[(i + seed) % 3], (c - w * .33, c + w * .33, y + h * .18, y + h * .82, 0, .07))
        s.k.add(('yellow', 'blue', 'white')[(i + seed) % 3], (c - w * .15, c + w * .15, y + h * .35, y + h * .65, 0, .13))


def strings(s, x0, x1, y0, y1, step=1.35):
    """white courses in the brick"""
    s.k.add('white', *[(x0, x1, y, y + .22, 0, .05) for y in np.arange(y0 + step * .6, y1 - .3, step)])


def corbels(s, x0, x1, y, h, step=.95):
    """small arches on brackets under a cornice"""
    n = max(1, round((x1 - x0) / step))
    w = (x1 - x0) / n
    s.k.add('white', *[(x0 + i * w - .13, x0 + i * w + .13, y, y + h * .62, 0, .34) for i in range(n + 1)], (x0, x1, y + h * .62, y + h, 0, .46), (x0, x1, y + h, y + h + .16, 0, .66))
    s.k.add('snow', (x0, x1, y + h + .16, y + h + .42, -.3, .60))


def window(s, x0, x1, y0, y1, cx, w, h, sill, hood='round', pane=None):
    """an arched window between small columns, under a white hood"""
    s.hole(x0, x1, y0, y1, cx, w, h, None, 'round', sill, .55, w * .13, .14, s.pane(.96) if pane is None else pane)
    y = y0 + sill
    V, F = melon(h - w * .5, w * .10)
    s.k.shape('white', *repeat(V, F, [(cx - w * .72, y, .30), (cx + w * .72, y, .30)]))
    L = arched(w * 1.58, w * (1.30 if hood == 'keel' else .98), w * .12, 'ogee' if hood == 'keel' else 'round', 10) + [cx, y + h - w * .56]
    s.k.shape('white', *framed(L, w * .17, 0, .42), smooth=False)
    s.k.shape('snow', *framed(L[1:-1] * [1, 1] + [0, w * .17], .16, .02, .46), smooth=True)
    s.k.add('white', (cx - w * .92, cx + w * .92, y - .34, y - .05, 0, .46))
    s.k.add('snow', (cx - w * .92, cx + w * .92, y - .05, y + .13, 0, .42))


# ---- the great parts ------------------------------------------------------------------------------------------------------

def wall(w, H=20.5, seed=3, bays=3):
    """one side of the main block"""
    s = Front(w, 'brick', seed, trim='white', lit=.95)
    a = w / 2
    s.k.add('granite', (-a - .5, a + .5, 0, 1.7, -1, .55))
    s.k.add('white', (-a - .4, a + .4, 1.7, 2.1, -1, .45))
    s.k.add('snow', (-a - .45, a + .45, 2.1, 2.3, -.2, .46), (-a - 1, a + 1, 0, .5, 0, 2.2))
    X = (-a, -a * .40, a * .40, a) if bays == 3 else (-a, a)
    for i, (x0, x1) in enumerate(zip(X, X[1:])):
        c, mid = (x0 + x1) / 2, i == 1 or bays == 1
        n = 3 if mid else 2
        B = (x1 - x0 - 1.5) / n
        for j in range(n):
            xc = c + (j - (n - 1) / 2) * B
            tall = 1.0 if (mid and j == 1) else .86
            window(s, xc - B / 2, xc + B / 2, 2.1, 10.6, xc, min(1.9, B * .50), 6.6 * tall, 1.1, 'keel' if mid else 'round')
        for q in (-1, 1):
            s.plain(*sorted((c + q * (x1 - x0) / 2, c + q * ((x1 - x0) / 2 - .75))), 2.1, 10.6)
        belt(s, x0 + .7, x1 - .7, 10.7, 1.55, i)
        if mid:                                                    # one great window under a great gable
            window(s, x0, x1, 12.3, H - 1.9, c, 3.3, 5.1, .8, 'keel', 1)
            for q in (-1, 1):
                L = arched(1.3, 3.2, 2.5) + [c + q * 3.5, 13.6]
                s.k.shape('blue', *filled(L, .08, 13.6), smooth=False).shape('white', *framed(L, .22, .0, .25), smooth=False)
                s.k.add('gold', (c + q * 3.5 - .28, c + q * 3.5 + .28, 14.2, 15.9, .08, .14))
        else:
            for j in (-1, 1):
                window(s, min(c, c + j * (x1 - x0) / 2), max(c, c + j * (x1 - x0) / 2), 12.3, H - 1.9, c + j * B * .52, 1.55, 4.1, .9)
        corbels(s, x0 + .5, x1 - .5, H - 1.9, 1.3)
    s.plain(-a, a, 10.6, 12.3)
    s.plain(-a, a, H - 1.9, H)
    strings(s, -a, a, 3.0, 10.4)
    strings(s, -a, a, 12.4, H - 2.2)
    for x in X:                                                    # clusters of columns where two bays meet
        d = -.35 * np.sign(x) if abs(x) == a else 0
        for e in (-.62, 0, .62):
            shafts(s.k, [(x + e + d, y, .18 + (.22 if e == 0 else 0)) for y in (2.1, 11.6)], 8.6, .42, (0, .46, .97))
    for i, (x0, x1) in enumerate(zip(X, X[1:])):
        mid = i == 1 or bays == 1
        moved(s.k, koko((x1 - x0) * (.98 if mid else .92), 8.2 if mid else 6.0, 'blue' if mid else 'turq', 'green' if mid else 'yellow', 1.1, sun=mid), ((x0 + x1) / 2, H + .1, .25))
    return s.k


def drum(k, x, z, y0, y1, r, tiles='green', low=5):
    """a round tower with windows, small gables at its foot, a golden or an enamelled dome to come"""
    at = (x, 0, z)
    n = 8
    ring(k, koko(2 * r * .92, 2 * r * .80, 'turq', tiles, .5), n // 2, r * 1.30, math.pi / 4, (x, y0 - 1.2, z))
    ring(k, koko(2 * r * .74, 2 * r * .66, 'blue', 'yellow', .5), n // 2, r * 1.22, 0, (x, y0 + .4, z))
    P = [(r * 1.20, y0 - 1.5), (r * 1.20, y0), (r, y0 + .1), (r, y1 - 1.6), (r * 1.08, y1 - 1.5), (r * 1.08, y1 - 1.3), (r * 1.03, y1 - 1.25), (r * 1.03, y1 - .5), (r * 1.15, y1 - .4), (r * 1.15, y1 - .1), (r * .8, y1)]
    k.shape('brick', *(lambda s: (s[0] + at, s[1]))(spun(P[:4], 32)), smooth=True)
    k.shape('white', *(lambda s: (s[0] + at, s[1]))(spun(P[4:7], 32)), smooth=False)
    k.shape(tiles, *(lambda s: (s[0] + at, s[1]))(spun(P[6:8], 32)), smooth=False)
    k.shape('white', *(lambda s: (s[0] + at, s[1]))(spun(P[8:], 32)), smooth=False)
    h = y1 - 1.6 - y0
    one = Kit(M)
    L = arched(r * .42, h * .62, h * .62 - r * .21, 'round', 8) + [0, h * .20]
    one.shape('glow', *filled(L, .06, h * .20), smooth=False).shape('white', *framed(L, r * .10, 0, .16), smooth=False)
    ring(k, one, n, r, math.pi / 8, (x, y0, z))
    one = Kit(M)
    shafts(one, [(0, 0, 0)], h - .1, r * .075, (.03, .5, .97))
    A = arched(r * .76, r * .42, r * .04, 'round', 8) + [0, h - r * .42]
    two = Kit(M)
    two.shape('white', *framed(A, r * .09, 0, .18), smooth=False)
    ring(k, one, n, r * 1.03, 0, (x, y0, z))
    ring(k, two, n, r * 1.0, math.pi / 8, (x, y0, z))
    one = Kit(M)
    one.add('yellow', (-r * .10, r * .10, y1 - 1.15, y1 - .6, -.1, .10))
    ring(k, one, 14, r * 1.03, .1, at)
    k.shape('snow', *(lambda s: (s[0] + at, s[1]))(spun([(r * 1.15, y1 - .1), (r * 1.13, y1 + .10), (r * .78, y1 + .25)], 32)))


def tent(k, y0, y1, a0, a1, at=(0, 0), bands=((.09, GREEN), (.29, YELLOW), (.49, TURQ), (.69, GREEN)), half=1.05, wide=1.45, cell=.13):
    """an eight-sided spire of brick with white ribs and rows of coloured tiles: diamonds between white lines"""
    e, red = math.tan(math.pi / 8), np.array((.30, .070, .036))
    rows, cols = round((y1 - y0) / cell), max(6, round(2 * a0 * e / cell))
    t, u = np.linspace(0, 1, rows + 1), np.linspace(-1, 1, cols + 1)
    A = a0 + (a1 - a0) * t
    V = np.stack([A[:, None] * e * u[None], np.broadcast_to((y0 + (y1 - y0) * t)[:, None], (rows + 1, cols + 1)), np.broadcast_to(A[:, None], (rows + 1, cols + 1))], -1)
    q = lambda i, j: V[i:rows + i, j:cols + j].reshape(-1, 3)
    W = np.stack([q(0, 0), q(0, 1), q(1, 1), q(1, 0)], 1).reshape(-1, 3)
    X, Y = W.reshape(-1, 4, 3).mean(1)[:, 0], W.reshape(-1, 4, 3).mean(1)[:, 1] - y0
    C = np.where((np.abs((Y / (wide * .72)) % 1 - .5) < .07)[:, None], np.array(WHITE) * .72, red)      # white courses
    for b, c in bands:
        d = np.abs(Y - b * (y1 - y0))
        dia = d / half + np.abs((X / wide + .5) % 1 - .5) * 2
        C = np.where((d < half * 1.45)[:, None], red, C)
        C = np.where(((d > half * 1.18) & (d < half * 1.42))[:, None], np.array(WHITE), C)
        C = np.where((dia < 1.02)[:, None], np.array(WHITE), C)
        C = np.where((dia < .74)[:, None], np.array(c), C)
        C = np.where((dia < .26)[:, None], np.array(GOLD), C)
    P = [(W, np.arange(len(W)).reshape(-1, 4), M['enamel'], dict(smooth=False, col=np.repeat(C, 4, 0)))]
    for i in range(8):
        k.more += turned(P, i * math.pi / 4, (at[0], 0, at[1]))
        q = (i + .5) * math.pi / 4
        r = 1 / math.cos(math.pi / 8)
        V_, F = tube([(at[0] + math.sin(q) * A_ * r, y, at[1] + math.cos(q) * A_ * r) for A_, y in ((a0, y0), (a1, y1))], .034 * a0 + .06, 8)
        k.shape('white', V_, F)
        beads = [(at[0] + math.sin(q) * (a0 + (a1 - a0) * v) * r * 1.02, y0 + (y1 - y0) * v, at[1] + math.cos(q) * (a0 + (a1 - a0) * v) * r * 1.02) for v in np.linspace(.03, .97, int((y1 - y0) / 1.5))]
        V_, F = spun([(.02, -1), (.8, -.6), (1, 0), (.8, .6), (.02, 1)], 8)
        k.shape('green' if i % 2 else 'yellow', *repeat(V_ * (.045 * a0 + .05), F, beads))


def middle(k):
    """the hill of gables, the eight-sided tower on it, the tent and its small dome: 81 m"""
    ring(k, koko(7.4, 6.4, 'blue', 'green', 1.0), 8, 9.0, 0, (0, 21.4, 0))
    ring(k, koko(5.8, 5.4, 'turq', 'yellow', .9), 8, 7.7, math.pi / 8, (0, 25.4, 0))
    k.shape('snow', *spun([(12.5, 20.6), (12.0, 22.6), (8.6, 25.2), (7.0, 28.0), (6.0, 29.5)], 8))
    a, w = 5.7, 2 * 5.7 * math.tan(math.pi / 8)
    s = Front(w, 'brick', 9, trim='white', lit=1.0)
    window(s, -w / 2, w / 2, 0, 9.0, 0, 1.75, 6.0, 1.5, 'keel')
    belt(s, -w / 2 + .3, w / 2 - .3, 9.0, 1.2)
    s.plain(-w / 2, w / 2, 9.0, 11.6)
    corbels(s, -w / 2, w / 2, 10.3, 1.1, .8)
    strings(s, -w / 2, w / 2, 0, 9, 1.2)
    ring(k, s.k, 8, a, 0, (0, 28.2, 0))
    one = Kit(M)
    shafts(one, [(0, 0, 0)], 10.4, .34, (.03, .34, .60, .97))
    ring(k, one, 8, a / math.cos(math.pi / 8), math.pi / 8, (0, 28.2, 0))
    ring(k, koko(w * .98, 4.6, 'blue', 'green', .8, window=True), 8, a + .30, 0, (0, 39.8, 0))
    ring(k, koko(w * .80, 3.8, 'turq', 'yellow', .7), 8, a - .35, math.pi / 8, (0, 41.4, 0))
    k.shape('brick', *spun([(5.9, 39.5), (5.4, 41.5)], 8))
    tent(k, 41.0, 65.6, 5.15, 1.45)
    for y, v, n in ((47.0, .244, 0), (54.6, .553, math.pi / 4)):      # small windows with their own gables
        r = 5.15 + (1.45 - 5.15) * v
        ring(k, koko(1.9 - v, 3.0 - v, 'glow', 'green', .8, window=True), 4, r + .25, n, (0, y, 0))
    k.shape('white', *spun([(1.75, 65.4), (1.95, 65.6), (1.95, 66.0), (1.35, 66.2), (1.35, 70.0), (1.75, 70.3), (1.75, 70.7), (1.3, 70.8)], 24), smooth=False)
    one = Kit(M)
    L = arched(.62, 2.8, 2.5) + [0, .4]
    one.shape('glow', *filled(L, .04, .4), smooth=False).shape('gold', *framed(L, .10, 0, .10), smooth=False)
    ring(k, one, 8, 1.36, 0, (0, 66.2, 0))
    top = onion(k, 2.75, 70.9, swirl((BLUE, WHITE, GREEN, YELLOW), 3, 1.25, .08), tall=.92)
    return top


def belltower(k, x=-21.5):
    """eight sides of brick, an open belfry, and the great golden dome: 63 m"""
    at = (x, 0, 0)
    a, w = 7.1, 2 * 7.1 * math.tan(math.pi / 8)
    s = Front(w, 'brick', 12, trim='white', lit=.9)
    s.k.add('granite', (-w / 2, w / 2, 0, 2.0, -.5, .45)).add('white', (-w / 2, w / 2, 2.0, 2.4, -.5, .36)).add('snow', (-w / 2, w / 2, 2.4, 2.6, -.2, .36), (-w / 2 - .8, w / 2 + .8, 0, .5, 0, 2.2))
    window(s, -w / 2, w / 2, 2.4, 9.2, 0, 2.2, 4.9, 1.0, 'keel')
    belt(s, -w / 2 + .6, w / 2 - .6, 9.2, 1.4)
    s.plain(-w / 2, w / 2, 9.2, 19.0)
    for y in (11.3, 13.9):                                          # rows of small shields
        for i in range(4):
            c = (i - 1.5) * 1.12
            for f, z, stuff in ((1.0, .10, 'white'), (.78, .16, ('blue', 'red', 'gold', 'green', 'yellow', 'turq')[(i + int(y)) % 6])):
                V = np.array([(c - .44 * f, y + 1.0 + .75 * f, z), (c + .44 * f, y + 1.0 + .75 * f, z), (c + .44 * f, y + 1.0 - .15 * f, z), (c + .25 * f, y + 1.0 - .58 * f, z), (c, y + 1.0 - .80 * f, z), (c - .25 * f, y + 1.0 - .58 * f, z), (c - .44 * f, y + 1.0 - .15 * f, z)])
                s.k.shape(stuff, V, np.array([(0, 6, 2, 1), (6, 5, 3, 2)]), smooth=False).shape(stuff, V, np.array([(5, 4, 3)]), smooth=False)
    corbels(s, -w / 2, w / 2, 17.0, 1.5)
    strings(s, -w / 2, w / 2, 2.6, 9.0)
    ring(k, s.k, 8, a, 0, at)
    r = a / math.cos(math.pi / 8)
    shafts(k, [(x + r * math.sin(q), 0, r * math.cos(q)) for q in (np.arange(8) + .5) * math.pi / 4], 19.0, .62, (.02, .13, .47, .57, .86, .98))
    ring(k, koko(w * .98, 5.4, 'blue', 'green', 1.0, sun=True), 8, a + .15, 0, (x, 19.0, 0))
    ring(k, koko(w * .80, 4.6, 'turq', 'yellow', .9), 8, a - .9, math.pi / 8, (x, 21.9, 0))
    k.shape('snow', *(lambda s: (s[0] + at, s[1]))(spun([(7.4, 18.9), (6.4, 23.4), (5.4, 25.6)], 8)))
    a, w = 5.0, 2 * 5.0 * math.tan(math.pi / 8)                      # the belfry, lit from within
    s = Front(w, 'brick', 15, trim='white', lit=1)
    s.hole(-w / 2, w / 2, 0, 12.6, 0, 2.5, 9.9, None, 'round', .9, .7, .30, .26)
    s.k.add('white', *[(q - .07, q + .07, .9, 2.0, -.3, -.1) for q in np.arange(-1.1, 1.2, .37)], (-1.25, 1.25, 2.0, 2.2, -.38, -.02))
    belt(s, -w / 2 + .3, w / 2 - .3, 11.3, 1.2)
    corbels(s, -w / 2, w / 2, 12.6, 1.2, .8)
    s.plain(-w / 2, w / 2, 12.6, 14.0)
    ring(k, s.k, 8, a, 0, (x, 25.4, 0))
    one = Kit(M)
    shafts(one, [(0, 0, 0)], 12.6, .36, (.03, .30, .52, .97))
    ring(k, one, 8, a / math.cos(math.pi / 8), math.pi / 8, (x, 25.4, 0))
    k.shape('hall', *(lambda s: (s[0] + at, s[1]))(spun([(1.9, 25.6), (1.9, 37.5)], 12)))
    bell = spun([(1.0, 0), (.86, .16), (.70, .60), (.58, 1.15), (.40, 1.5), (.10, 1.65), (.08, 2.6)], 16)
    for i in range(8):
        q = i * math.pi / 4
        k.shape('bronze', bell[0] * (1.0 if i % 2 else .78) + [x + 3.4 * math.sin(q), 32.6, 3.4 * math.cos(q)], bell[1])
    ring(k, koko(2.6, 2.7, 'gold', 'blue', .5), 12, 4.75, 0, (x, 39.4, 0))
    P = [(4.9, 39.2), (4.3, 40.9), (4.1, 41.6), (4.1, 44.2), (4.6, 44.4), (4.6, 44.8), (4.0, 45.0)]
    k.shape('white', *(lambda s: (s[0] + at, s[1]))(spun(P, 32)), smooth=False)
    one = Kit(M)
    L = arched(.9, 2.0, 1.55) + [0, .3]
    one.shape('blue', *filled(L, .04, .3), smooth=False).shape('gold', *framed(L, .13, 0, .14), smooth=False)
    ring(k, one, 16, 4.1, 0, (x, 41.7, 0))
    return onion(k, 6.15, 45.1, None, (x, 0), tall=.94)


def apse(k, x, z, r, h):
    """a half-round chapel, arcades in two rows, a small golden dome on its roof"""
    at = (x, 0, z)
    m = lambda s: (s[0] + at, s[1])
    k.shape('granite', *m(spun([(r + .5, 0), (r + .5, 1.8), (r + .35, 2.1)], 32)), smooth=False)
    k.shape('brick', *m(spun([(r, 2.0), (r, h)], 32)))
    k.shape('white', *m(spun([(r + .30, 9.0), (r + .30, 9.5), (r, 9.6)], 32)), smooth=False).shape('white', *m(spun([(r + .2, h - 1.2), (r + .6, h - .4), (r + .7, h - .2), (r + .7, h)], 32)), smooth=False)
    k.shape('snow', *m(spun([(r + .75, h), (r + .7, h + .3), (r * .72, h + 2.6), (r * .34, h + 4.0), (.4, h + 4.6)], 32)))
    for y0, y1, w in ((2.1, 9.0, 1.15), (9.6, h - 1.3, 1.0)):
        one, two = Kit(M), Kit(M)
        t = y1 - y0
        L = arched(w, t * .74, t * .74 - w / 2) + [0, t * .12]
        one.shape('glow', *filled(L, .06, t * .12), smooth=False).shape('white', *framed(L, .20, 0, .20), smooth=False)
        shafts(two, [(0, 0, 0)], t, .16, (.03, .5, .97))
        ring(k, one, 12, r, math.pi / 12, (x, y0, z))
        ring(k, two, 12, r + .16, 0, (x, y0, z))
    ring(k, koko(2.3, 2.3, 'blue', 'green', .5), 12, r + .2, math.pi / 12, (x, h, z))
    y = h + 4.0
    k.shape('white', *m(spun([(1.35, y - .6), (1.15, y), (1.15, y + 3.0), (1.5, y + 3.2), (1.5, y + 3.5), (1.1, y + 3.6)], 24)), smooth=False)
    one = Kit(M)
    L = arched(.45, 1.9, 1.65) + [0, .5]
    one.shape('glow', *filled(L, .04, .5), smooth=False)
    ring(k, one, 8, 1.16, 0, (x, y, z))
    return onion(k, 1.95, y + 3.7, None, (x, z), 60, 90, tall=.95)


def porch(k, x, z, turn=0.0):
    """the way in: two arches under steep gables, a small tent of tiles over each"""
    p = Kit(M)
    for q in (-1, 1):
        c = q * 3.1
        for t in range(4):
            one = Front(6.0, 'brick', 40 + t, trim='white', lit=1)
            line = one.hole(-3.0, 3.0, 0, 7.4, 0, 3.3, 5.6, None, 'round', 0, .9, .42, .30)
            one.k.shape('hall', *filled(line, -.95, 0), smooth=False)
            one.k.add('wood', (-.10, .10, 0, 5.6, -.95, -.80), (-1.7, 1.7, 3.3, 3.55, -.95, -.82), *[(e * .85 - .62, e * .85 + .62, .1, 1.5, -.95, -.84) for e in (-1, 1)], *[(q_, q_ + .12, 0, 3.4, -.95, -.80) for q_ in (-1.68, -.32, .20, 1.56)])
            for e in (-1, 1):
                one.k.shape('white', *repeat(*melon(4.2, .26), [(e * 2.15, 0, .25), (e * 2.75, 0, .20)]))
            corbels(one, -3.0, 3.0, 6.3, .9, .75)
            p.more += turned([(np.asarray(V) + [0, 0, 3.0], F, m, o) for V, F, m, o in one.k.parts()], t * math.pi / 2, (c, 0, 0))
            p.more += turned([(np.asarray(V) + [0, 7.4, 3.05], F, m, o) for V, F, m, o in koko(5.8, 5.0, 'blue' if q < 0 else 'turq', 'green', .8, sun=True).parts()], t * math.pi / 2, (c, 0, 0))
        p.shape('snow', *(lambda s: (s[0] + [c, 0, 0], s[1]))(spun([(4.1, 7.4), (2.6, 10.6), (1.9, 12.0)], 8)))
        tent(p, 10.4, 18.0, 2.2, .35, (c, 0), ((.16, GREEN), (.48, YELLOW), (.76, TURQ)), .62, .95, .12)
        p.shape('gold', *(lambda s: (s[0] + [c, 18.0, 0], s[1]))(spun([(.45, 0), (.30, .2), (.62, .7), (.52, 1.1), (.12, 1.4), (.05, 2.6)], 12)))
    for i in range(5):
        p.add('granite', (-7.4 - .4 * i, 7.4 + .4 * i, 0, 1.0 - i * .2, 0, 4.4 + .45 * i))
    moved(k, p, (x, 0, z), turn)


def build(face):
    """face: how the whole will be turned, so that the crosses can look to the palace"""
    k = Kit(M)
    A, B = 14.0, 13.0
    for i, (w, r) in enumerate(((2 * A, B), (2 * B, A), (2 * A, B), (2 * B, A))):
        k.more += turned([(np.asarray(V) + [0, 0, r], F, m, o) for V, F, m, o in wall(w, seed=3 + i).parts()], i * math.pi / 2)
    k.add('snow', (-A, A, 20.2, 21.6, -B, B))
    P = ((-11.0, 10.0, 24.0, 35.0, 2.75, 3.75, studs((GREEN, YELLOW, WHITE)), 'green'), (11.0, 10.0, 24.0, 33.6, 2.75, 3.75, scales((TURQ, BLUE)), 'turq'),
         (-11.0, -10.0, 26.0, 38.6, 2.75, 3.7, swirl((BLUE, WHITE), 9, 1.9), 'blue'), (11.0, -10.0, 26.0, 40.2, 2.75, 3.7, zigzag((WHITE, GREEN, YELLOW, BLUE)), 'yellow'))
    for x, z, y0, y1, r, R, pattern, tiles in P:
        k.add('brick', (x - r * 1.25, x + r * 1.25, 20, y0 - .6, z - r * 1.25, z + r * 1.25))
        drum(k, x, z, y0, y1, r, tiles)
        cross(k, onion(k, R, y1 + .25, pattern, (x, z)) - .25, 4.4, (x, z), -face)
    cross(k, middle(k) - .2, 5.0, (0, 0), -face)
    cross(k, belltower(k) - .2, 5.2, (-21.5, 0), -face)
    k.add('brick', (-16, -13, 0, 19, -5, 5))
    for z in (-8.6, 8.6):
        cross(k, apse(k, 16.4, z, 3.9, 15.0) - .1, 2.7, (16.4, z), -face)
    cross(k, apse(k, 17.6, 0, 4.4, 16.4) - .1, 2.9, (17.6, 0), -face)
    porch(k, -9.0, 17.2)
    return k.mesh('church')
