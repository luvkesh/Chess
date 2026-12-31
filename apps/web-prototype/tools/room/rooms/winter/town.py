"""What stands and walks along a frozen canal of St Petersburg about 1907 (far.py puts it in its places), in metres, each
thing at the origin, looking to +z: palaces, lamps, firs, booths of the winter fair, sleighs, people in furs, skaters."""
import math
import numpy as np
import folk
import sdf as S
from fronts import BALUSTER, Front, M, pillar, repeat
from vista import Kit, TAU, arched, filled, framed, mesh, slabs, spun, tube, turned

BALL = spun([(.02, -1), (.62, -.78), (.97, -.25), (.97, .25), (.62, .78), (.02, 1)], 10)
ANY = np.random.default_rng(1907)


def at(shape, *p):
    return shape[0] + np.array(p, float), shape[1]


def snow(k, x0, x1, y, z0, z1, h=.16):
    """what lies on a ledge, soft and uneven"""
    n = max(2, int((x1 - x0) / .5))
    X, q = np.linspace(x0, x1, n + 1), h * ANY.uniform(.65, 1.2, n + 1)
    q[[0, -1]] *= .5
    d = z1 - z0
    rows = [(z0, 0 * q), (z0, q), (z0 + d * .55, q * 1.1), (z1 - .01, q * .80), (z1 + .05, q * .30), (z1 + .02, 0 * q - .03)]
    V = np.concatenate([np.stack([X, y + u, 0 * X + z], 1) for z, u in rows])
    i = (np.arange(5)[:, None] * (n + 1) + np.arange(n)[None]).reshape(-1)
    k.shape('snow', V, np.stack([i, i + n + 1, i + n + 2, i + 1], 1))


def icicles(k, x0, x1, y, z, many=1.6, long=.55):
    n = int((x1 - x0) * many)
    V, F = spun([(.002, -1), (.030, -.45), (.050, 0)], 5)
    P, L = np.stack([ANY.uniform(x0, x1, n), np.full(n, y), np.full(n, z)], 1), long * (.25 + ANY.random(n) ** 2.5)
    k.shape('icicle', (V[None] * np.stack([.6 + L, L, .6 + L], 1)[:, None] + P[:, None]).reshape(-1, 3), (F[None] + (np.arange(n) * len(V))[:, None, None]).reshape(-1, 4))


# ---- the palaces ----------------------------------------------------------------------------------------------------------

def gable(s, c, y, w, kind, z=.10):
    """the little roof over a window: 0 a triangle, 1 a flat arch, 2 a straight board"""
    k, h = s.k, w * .27
    k.add(s.trim, (c - w / 2, c + w / 2, y, y + .15, 0, .30))
    if kind == 2:
        k.add(s.trim, (c - w / 2 - .06, c + w / 2 + .06, y + .15, y + .27, 0, .40))
        return snow(k, c - w / 2, c + w / 2, y + .27, .02, .38, .11)
    L = np.array([(-w / 2, 0), (0, h), (w / 2, 0)]) if kind == 0 else np.stack([np.linspace(-w / 2, w / 2, 13), h * (1 - np.linspace(-1, 1, 13) ** 2)], 1)
    L = L + [c, y + .15]
    k.shape(s.trim, *filled(L, z, y + .15), smooth=False)
    k.shape(s.trim, *framed(L, .14, 0, .34), smooth=False)
    k.shape('snow', *framed(L + [0, .14], .10, .02, .37), smooth=False)


def pilaster(s, c, y0, y1, w=.72, column=False):
    k, t = s.k, s.trim
    if column:
        V, F = pillar(y1 - y0 - .5, w * .46, 14)
        k.shape(t, V + [c, y0 + .5, .34], F)
        k.add(t, (c - w * .75, c + w * .75, y0, y0 + .5, 0, .34 + w * .75), (c - w * .72, c + w * .72, y1 - .16, y1, 0, .34 + w * .72))
        z = .34 + w * .30
    else:
        k.add(t, (c - w / 2, c + w / 2, y0 + .45, y1 - .75, 0, .20), (c - w * .62, c + w * .62, y0, y0 + .45, 0, .30), (c - w * .66, c + w * .66, y1 - .14, y1, 0, .36))
        z = .22
    for i, (q, h) in enumerate(((.50, .74), (.58, .44))):          # the leaves of its capital
        for e in (-.5, 0, .5):
            k.shape(t, *at(spun([(.02, 0), (w * .20, .06), (w * .16, .20), (w * .24, .32), (.02, .36)], 7), c + e * w * (.9 + .3 * i), y1 - h - .02, z))


def palace(w, wall, seed, bays, H=(5.0, 5.6, 4.5, 0), order=1, tall=0, gate=True, lit=.72, arch=False, pediment=False, balcony=True):
    """three or four storeys. order: 0 plain, 1 pilasters over the upper floors, 2 half columns; tall: how many bays in the
    middle stand forward under a great pediment"""
    s = Front(w, wall, seed, 'white', lit)
    k, a, B, rng = s.k, w / 2, w / bays, s.r
    X = [-a + (i + .5) * B for i in range(bays)]
    y1, m = H[0], bays // 2
    for i, c in enumerate(X):
        x0, x1 = c - B / 2, c + B / 2
        if gate and i == m:
            line = s.hole(x0, x1, 0, y1 - .42, c, min(2.5, B * .72), 3.9, None, 'round', 0, .7, .24, .14, None, wall + 'r')
            k.shape('hall', *filled(line, -.75, 0), smooth=False)
            g = min(2.5, B * .72) / 2
            k.add('wood', (c - g, c + g, 0, 2.5, -.75, -.66), (c - g, c + g, 2.62, 2.74, -.75, -.60), *[(c + g * q - .035, c + g * q + .035, 2.5, 3.9, -.75, -.62) for q in (-.5, 0, .5)])
            k.add('gold', *[(c + q * g * .5 - g * .34, c + q * g * .5 + g * .34, 1.35, 2.25, -.66, -.63) for q in (-1, 1)], *[(c + q * g * .5 - g * .34, c + q * g * .5 + g * .34, .35, 1.1, -.66, -.64) for q in (-1, 1)])
            k.add('iron', (c - g - .5, c + g + .5, 4.05, 4.16, 0, 1.9), *[(c + q * (g + .42) - .03, c + q * (g + .42) + .03, 4.1, 5.0, 0, .05) for q in (-1, 1)])      # its roof of iron
            for q in (-1, 1):
                k.shape('iron', *tube([(c + q * (g + .42), 4.9, .05), (c + q * (g + .42), 4.12, 1.8)], .03, 4))
                k.shape('lantern', *at((BALL[0] * .16, BALL[1]), c + q * (g + .55), 3.0, .42)).add('iron', (c + q * (g + .55) - .02, c + q * (g + .55) + .02, 3.12, 3.4, .0, .44))
            snow(k, c - g - .5, c + g + .5, 4.16, .02, 1.88, .22)
            k.add('granite', *[(c - g - .5 - .3 * j, c + g + .5 + .3 * j, 0, .45 - .15 * j, 0, 1.0 + .35 * j) for j in range(3)])
        else:
            s.hole(x0, x1, 0, y1 - .42, c, B * .40, 2.3, None, 'round' if arch else 'flat', 1.35, .38, .12, .06, s.pane(), wall + 'r')
            snow(k, c - B * .27, c + B * .27, 1.35, -.2, .16, .10)
            k.add('white', (c - .16, c + .16, 3.62, 4.02, 0, .16))
    s.plain(-a, a, y1 - .42, y1, 'white')
    s.band(y1, .30, .42)
    snow(k, -a, a, y1, 0, .28, .15)
    k.add('granite', (-a - .05, a + .05, 0, .75, -.2, .10))
    N = [h for h in H[1:] if h]
    for f, h in enumerate(N):
        y0, y1 = y1, y1 + h
        low = h < 3.6
        for i, c in enumerate(X):
            x0, x1 = c - B / 2, c + B / 2
            W, T = B * .38, (h * .60 if f == 0 else h * .56 if not low else h * .50)
            q = (.85 if f == 0 else .75 if not low else .6)
            forward = tall and abs(i - m) <= tall // 2
            s.hole(x0, x1, y0, y1, c, W, T, None, 'round' if f == 0 and forward else 'flat', q, .34, .14, .10, s.pane(.9 if f == 0 else None))
            snow(k, c - W * .62, c + W * .62, y0 + q, -.2, .20, .11)
            if f == 0:
                if not forward:
                    gable(s, c, y0 + q + T + .30, W * 1.62, (0, 1)[i % 2] if seed % 3 else 2)
                k.shape('white', *repeat(*BALUSTER, [(x, y0 + .02, .10) for x in np.arange(c - W * .5, c + W * .5, .22)]))
                k.add('white', (c - W * .62, c + W * .62, y0 + .74, y0 + .85, 0, .20))
            elif not low:
                gable(s, c, y0 + q + T + .18, W * 1.45, 2)
                k.add('white', (c - W * .45, c + W * .45, y0 + .18, y0 + .56, 0, .07))
        if f < len(N) - 1 and not (order and f == 0):
            s.band(y1, .12, .2)
            snow(k, -a, a, y1, 0, .10, .08)
    y0 = H[0]
    if order:
        top = y0 + sum(N[:2]) if len(N) > 1 else y1
        for i in range(bays + 1):
            x = -a + i * B
            x = min(max(x, -a + .5), a - .5)
            pilaster(s, x, y0 + .02, top - .5, .80 if order == 2 else .70, order == 2 or tall and abs(i - m - .5) <= tall / 2)
        k.add('white', (-a - .1, a + .1, top - .5, top - .25, 0, .46), (-a - .2, a + .2, top - .25, top, 0, .58))
        snow(k, -a - .1, a + .1, top, 0, .54, .15)
    if balcony:
        c = X[m]
        s.balcony(c, B * (1.0 if not tall else tall * .98), y0 + .04, .95)
        snow(k, c - B * (.5 if not tall else tall * .49), c + B * (.5 if not tall else tall * .49), y0 + 1.06, .78, 1.02, .13)
    # the cornice, a balustrade or a plain attic on it, the roof under snow
    out = .85
    k.add('white', (-a - .1, a + .1, y1 - .75, y1 - .5, 0, .20), (-a - .5, a + .5, y1 - .16, y1 - .02, 0, out * .85), (-a - .6, a + .6, y1 - .02, y1 + .16, 0, out))
    k.add('white', *[(x - .11, x + .11, y1 - .52, y1 - .16, 0, out * .74) for x in np.arange(-a + .15, a, .62)])
    snow(k, -a - .6, a + .6, y1 + .16, -.3, out, .24)
    icicles(k, -a - .5, a + .5, y1 - .02, out)
    if pediment and tall:
        P = tall * B / 2 + .3
        L = np.array([(X[m] - P, y1 + .16), (X[m], y1 + .16 + P * .40), (X[m] + P, y1 + .16)])
        k.shape(wall, *filled(L, .30, y1 + .16), smooth=False).shape('white', *framed(L, .38, .1, .95), smooth=False).shape('snow', *framed(L + [0, .38], .24, -.4, 1.0), smooth=False)
        y = y1 + .16 + P * .17                                       # an oval of blue enamel between two sprays of laurel
        k.shape('gold', *tube([(X[m] + .62 * math.cos(q), y + .78 * math.sin(q), .36) for q in np.linspace(0, TAU, 25)], .10, 6))
        k.shape('blue', np.array([(X[m], y, .44)] + [(X[m] + .60 * math.cos(q), y + .76 * math.sin(q), .36) for q in np.linspace(0, TAU, 25)]), np.array([(0, i + 1, i + 2) for i in range(24)]))
        for q in (-1, 1):
            stem = lambda u: np.array([X[m] + q * (.72 + u * P * .46), y - .45 + .62 * math.sin(u * 2.4), .36])
            k.shape('gold', *tube([stem(u) for u in np.linspace(0, 1, 9)], .035, 5))
            for u in np.linspace(.06, 1, 9):
                for e in (-1, 1):
                    d = np.array([q * .34, e * .24 * (1.1 - .5 * u), .04])
                    k.shape('gold', *tube([stem(u), stem(u) + d * .5, stem(u) + d], [.02, .085, .012], 6))
    elif seed % 2:
        for x0, x1 in zip(np.arange(-a, a - .1, B), np.arange(-a + B, a + .1, B)):
            k.add('white', (x0 - .22, x0 + .22, y1 + .16, y1 + 1.25, -.35, .20))
            k.shape('white', *repeat(*BALUSTER, [(x, y1 + .22, -.08) for x in np.arange(x0 + .45, x1 - .3, .30)], 1.0))
            snow(k, x0 - .2, x0 + .2, y1 + 1.25, -.35, .20, .2)
        k.add('white', (-a, a, y1 + .95, y1 + 1.10, -.24, .08))
        snow(k, -a, a, y1 + 1.10, -.24, .08, .15)
    V = np.array([(-a - .5, y1 + .2, -.2), (a + .5, y1 + .2, -.2), (a - 2.2, y1 + 3.1, -6.5), (-a + 2.2, y1 + 3.1, -6.5), (-a - .5, y1 + .2, -13), (a + .5, y1 + .2, -13)])
    k.shape('snow', V, np.array([(0, 1, 2, 3), (4, 0, 3, 3), (1, 5, 2, 2)][:1]), smooth=False).shape('snow', V, np.array([(4, 0, 3), (1, 5, 2)]), smooth=False)
    k.add('dark', (-a, a, y1, y1 + 2.4, -13, -4.5))
    for i in range(bays // 2):                                      # dormers and chimneys
        x = -a + (2 * i + 1.5) * B
        if seed % 2 == 0 and abs(x) < a - 1:
            k.add('white', (x - .6, x + .6, y1 + .3, y1 + 1.7, -2.4, -.75)).shape('glow' if rng.random() < .5 else 'dark', *filled(arched(.62, .95, .64) + [x, y1 + .55], -.73, y1 + .55), smooth=False)
            snow(k, x - .75, x + .75, y1 + 1.7, -2.4, -.62, .28)
        z = rng.uniform(-5, -3)
        x += rng.uniform(-1, 1)
        k.add('chimney', (x - .4, x + .4, y1 + 1.2, y1 + 4.0, z - .35, z + .35))
        snow(k, x - .46, x + .46, y1 + 4.0, z - .4, z + .4, .22)
    k.add(wall, (-a, a, 0, y1, -13, -1.0))
    s.h = y1
    return s.k


# ---- the street -----------------------------------------------------------------------------------------------------------

def lamp():
    """a post of cast iron with a six-sided lantern, snow on its roof"""
    k = Kit(M)
    k.shape('iron', *spun([(.30, 0), (.30, .25), (.20, .34), (.22, .80), (.12, 1.0), (.085, 1.3), (.065, 3.1), (.12, 3.18), (.06, 3.3), (.10, 3.46), (.17, 3.52)], 10))
    k.shape('lantern', *at(spun([(.13, 0), (.25, .55), (.24, .58)], 6), 0, 3.54, 0), smooth=False)
    k.shape('iron', *at(spun([(.29, .56), (.31, .60), (.20, .72), (.07, .82), (.07, .92), (.02, 1.02)], 6), 0, 3.54, 0), smooth=False)
    k.shape('iron', *repeat(*slabs([(-.014, .014, 0, .56, -.014, .014)])[:2], [(.20 * math.sin(q), 3.54, .20 * math.cos(q)) for q in np.arange(6) * TAU / 6]))
    k.shape('snow', *at(spun([(.31, .61), (.27, .74), (.14, .88), (.02, .92)], 9), 0, 3.54, 0))
    k.add('iron', (-.42, .42, 3.30, 3.35, -.02, .02))
    return k.mesh('lamp')


def rail(w=2.0):
    """one length of the railing on the embankment's wall: rings and lances of cast iron, a post of granite"""
    k = Kit(M)
    k.add('granite', (-w / 2 - .16, -w / 2 + .16, 0, 1.12, -.17, .17))
    k.add('iron', (-w / 2 + .16, w / 2 - .16, .92, .98, -.03, .03), (-w / 2 + .16, w / 2 - .16, .14, .19, -.025, .025))
    ringV, ringF = tube([(.165 * math.cos(q), .165 * math.sin(q), 0) for q in np.linspace(0, TAU, 15)], .018, 4)
    n = 5
    P = [(-w / 2 + .16 + (i + .5) * (w - .32) / n, .74, 0) for i in range(n)]
    k.shape('iron', *repeat(ringV, ringF, P))
    k.add('iron', *[(x - .014, x + .014, .19, y, -.014, .014) for x, y in [(p[0], .58) for p in P] + [(p[0] + (w - .32) / n / 2, .92) for p in P[:-1]]])
    snow(k, -w / 2 - .18, -w / 2 + .18, 1.12, -.18, .18, .16)
    snow(k, -w / 2 + .16, w / 2 - .16, .98, -.045, .045, .06)
    return k.mesh('rail')


def fir(h, seed, lights=0):
    """a spruce under snow, with lamps in it or without"""
    r, k = np.random.default_rng(seed), Kit(M)
    k.shape('bark', *spun([(.16, 0), (.10, h * .5)], 7))
    n, G, W = 12, [], []
    for i in range(n):
        t = i / (n - 1)
        R, y, d = h * (.30 * (1 - t) ** .85 + .03), h * (.10 + .80 * t), h * .15 * (1 - .45 * t)
        m = 22
        a = np.arange(m * 2) / (m * 2) * TAU + r.random()
        q = np.where(np.arange(m * 2) % 2, .72, 1.0) * r.uniform(.86, 1.12, m * 2) * R
        for out, up, L in ((1.0, 0, G), (.80, h * .016, W)):
            V = np.concatenate([[(0, y + d + up, 0)], np.stack([q * out * .55 * np.cos(a), y + d * .42 + up * 1.4 + 0 * a, q * out * .55 * np.sin(a)], 1), np.stack([q * out * np.cos(a), y + up * .6 - (.06 * R if out == 1 else 0) + 0 * a, q * out * np.sin(a)], 1)])
            j, e = np.arange(m * 2), (np.arange(m * 2) + 1) % (m * 2)
            L.append((V, np.concatenate([np.stack([0 * j, e + 1, j + 1], 1), np.stack([j + 1, e + 1, e + 1 + m * 2], 1), np.stack([j + 1, e + 1 + m * 2, j + 1 + m * 2], 1)])))
    for stuff, L in (('fir', G), ('snow', W)):
        for V, F in L:
            k.shape(stuff, V, F)
    if lights:
        t = r.random(lights) ** .8
        a, y = r.random(lights) * TAU, h * (.10 + .84 * t)
        R = h * (.30 * (1 - t) ** .85 + .04) * r.uniform(.72, 1.0, lights)
        k.shape('spark', *repeat(BALL[0] * .055, BALL[1], np.stack([R * np.cos(a), y, R * np.sin(a)], 1)))
        k.shape('spark', *at((BALL[0] * .16, BALL[1]), 0, h * 1.02, 0))
    return k.mesh('fir')


def stall(seed, stripe):
    """a booth of the winter fair: striped cloth, a lit counter, snow on its roof"""
    r, k = np.random.default_rng(seed), Kit(M)
    w, d = 1.7, 1.1
    k.add('wood', *[(q * w - .06, q * w + .06, 0, 2.7, z - .06, z + .06) for q in (-1, 1) for z in (-d, d)], (-w, w, 0, 1.0, d - .10, d), (-w - .1, w + .1, 1.0, 1.08, d - .5, d + .22), (-w, w, .0, 2.6, -d - .04, -d))
    k.add('hall', (-w + .1, w - .1, 1.15, 2.5, -d + .02, -d + .06))
    n = 14
    for i in range(n):
        x0, x1 = -w - .25 + i * (2 * w + .5) / n, -w - .25 + (i + 1) * (2 * w + .5) / n
        L = [(-d - .1, 3.0), (0, 3.45), (d + .75, 2.75), (d + .77, 2.45)]
        V = np.array([(x, y, z) for z, y in L for x in (x0, x1)])
        k.shape(stripe if i % 2 else 'white', V, np.array([(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(3)]), smooth=False)
        k.shape(stripe if i % 2 else 'white', *at(spun([(.02, -.10), (.10, -.05), (.12, 0)], 8), (x0 + x1) / 2, 2.45, d + .77))
    V, F = slabs([(-w - .2, w + .2, 0, .20, -d, .5)])[:2]
    k.shape('snow', np.where(V[:, 2:] > 0, V + [0, 3.24, 0], V * [1, 1, 1] + [0, 3.05, 0]), F)
    for i in range(10):                                             # what is sold: ring breads on strings, samovars, painted boxes
        x = -w + .25 + i * (2 * w - .5) / 9
        k.shape(('gold', 'red', 'loaf', 'green', 'loaf')[int(r.integers(0, 5))], *at((BALL[0] * r.uniform(.09, .16), BALL[1]), x, 1.22, d + r.uniform(-.25, .05)))
        k.shape('loaf', *tube([(x + .09 * math.cos(q), 2.15 + .09 * math.sin(q), d + .30) for q in np.linspace(0, TAU, 11)], .03, 5))
    k.shape('gold', *at(spun([(.10, 0), (.13, .05), (.10, .10), (.20, .26), (.22, .42), (.15, .54), (.05, .60), (.08, .70), (.02, .74)], 12), .9, 1.08, d - .1))
    k.shape('lantern', *repeat(BALL[0] * .10, BALL[1], [(-1.1, 2.25, .9), (1.1, 2.25, .9)]))
    return k.mesh('stall')


def bubble(stuff, fn, lo, hi, cell, col=None):
    V, F = S.mesh(fn, lo, hi, cell)[:2]
    return V, F, M[stuff], dict(smooth=True, **({'col': np.broadcast_to(np.array(col, float), V.shape)} if col is not None else {}))


def rider(seed, arms, coat, hat, at_, turn=0.0, size=1.0, sit=True):
    """someone in furs who sits in a sleigh, as parts for another mesh"""
    q = folk.person(sit=sit, arms=arms, hair='short', seed=seed, cell=.034)
    head = q['hair'][0].mean(0)
    P = [(*q['cloth'], M['paint'], dict(smooth=True, col=np.broadcast_to(np.array(coat, float), q['cloth'][0].shape))), (*q['skin'], M['skin'], dict(smooth=True))]
    V, F = spun([(.02, .175), (.09, .17), (.125, .11), (.13, .03), (.105, -.005)], 14)
    P += [(V + head, F, M[hat], dict(smooth=True)), (*at((lambda b: (b[0] * [.15, .075, .14], b[1]))(BALL), *(head - [0, .20, .02])), M[hat], dict(smooth=True))]
    return turned(P, turn, at_, size)


def sleigh(seed=0, body='red', horses=((.30, .13, .05), (.62, .60, .56), (.05, .04, .04)), people=True):
    """a troika: the middle horse under a painted bow, the outer ones turned a little away, a carved sleigh behind (horses=(): that alone)"""
    k = Kit(M)
    for i, (x, c) in enumerate(zip((-.95, 0, .95), horses)):
        V, F = S.mesh(folk.horse, (-.35, .1, -1.15), (.35, 1.75, 1.2), .035)[:2]
        P = [(V, F, M['paint'], dict(smooth=True, col=np.broadcast_to(np.array(c, float), V.shape)))]
        P.append((*tube([(0, 1.56, .55), (0, 1.40, .40), (0, 1.18, .28)], [.05, .08, .05], 6), M['black'], dict(smooth=True)))        # the mane, the bridle, the harness
        P.append((*tube([(.20 * math.cos(q), 1.14 + .27 * math.sin(q), .40 + .10 * math.sin(q)) for q in np.linspace(0, TAU, 15)], .035, 6), M['red'], dict(smooth=True)))
        P.append((*tube([(.225 * math.cos(q), .97 + .225 * math.sin(q), 0) for q in np.linspace(0, TAU, 15)], .022, 5), M['gold'], dict(smooth=True)))
        k.more += turned(P, (-.20, 0, .20)[i], (x, 0, 2.55 + (.15 if i == 1 else 0)), 1.45)
    if horses:
        k.shape('red', *tube([(.42 * math.cos(q), 1.5 + 1.45 * math.sin(q) ** .8, 3.35) for q in np.linspace(.02, math.pi - .02, 21)], .06, 7))
        k.shape('gold', *repeat(BALL[0] * .07, BALL[1], [(.42 * math.cos(q), 1.5 + 1.45 * math.sin(q) ** .8, 3.41) for q in np.linspace(.4, math.pi - .4, 7)]))
        k.shape('gold', *at(spun([(.10, 0), (.09, .06), (.05, .13), (.02, .16)], 9), 0, 2.72, 3.35))
        for q in (-1, 1):
            k.shape('wood', *tube([(q * .40, .95, 3.4), (q * .44, .80, 1.6), (q * .50, .55, .55)], .04, 6))
    for q in (-1, 1):
        k.shape('gold', *tube([(q * .62, .06, -1.75), (q * .62, .06, .60), (q * .62, .16, .98), (q * .62, .48, 1.16), (q * .60, .74, 1.02), (q * .58, .80, .82)], .035, 6))
        k.add('gold', *[(q * .62 - .03, q * .62 + .03, .06, .42, z - .03, z + .03) for z in (-1.3, -.2)])
    L = [(-1.60, .40), (-1.78, .85), (-1.92, 1.52), (-1.70, 1.60), (-1.35, 1.12), (-.55, .92), (-.10, .80), (.35, .95), (.62, 1.28), (.80, 1.30), (.72, .85), (.45, .40)]
    zs, ys = np.array(L).T
    n = len(L)
    for q in (-1, 1):                                               # its carved sides
        V = np.stack([np.full(n, q * .60), ys, zs], 1)
        k.shape(body, np.concatenate([V, [(q * .60, .75, -.6)]]), np.array([(n, i, (i + 1) % n) for i in range(n)]), smooth=False)
        k.shape('gold', *tube([(q * .62, y, z) for z, y in L + L[:1]], .03, 5))
        V, F = tube([(q * .63, .66 + .16 * u * math.sin(u * 5), -1.2 + .5 * u + .16 * u * math.cos(u * 5)) for u in np.linspace(.1, 2.2, 30)], .022, 5)
        k.shape('gold', V, F)
    for i in list(range(0, 4)) + list(range(7, 11)):
        (za, ya), (zb, yb) = L[i], L[i + 1]
        k.shape(body, np.array([(-.6, ya, za), (.6, ya, za), (.6, yb, zb), (-.6, yb, zb)]), np.array([(0, 1, 2, 3)]), smooth=False)
    k.add(body, (-.6, .6, .38, .44, -1.6, .5))
    k.shape('fur', *at((BALL[0] * [.62, .20, .55], BALL[1]), 0, .86, -.95))
    if people:
        k.more += rider(20 + seed, ('fold', 'fold'), (.42, .03, .05), 'fur2', (-.28, .35, -1.15), .15) + rider(25 + seed, ('down', 'fold'), (.05, .06, .12), 'fur', (.29, .35, -1.15), -.15)
        k.shape('fur', *at((BALL[0] * [.60, .17, .50], BALL[1]), 0, .95, -.62))
        k.more += rider(31 + seed, ('hold', 'hold'), (.05, .12, .30), 'red', (0, .55, .28))
    return k.mesh('sleigh')


COATS = np.array(((.045, .035, .035), (.13, .06, .035), (.05, .07, .16), (.30, .025, .04), (.05, .14, .10), (.22, .20, .20), (.17, .05, .15), (.34, .22, .10)))
BRIGHT = np.array(((.62, .03, .04), (.05, .16, .50), (.66, .62, .55), (.08, .32, .16), (.72, .40, .05), (.42, .05, .26)))


def people(many, P, turn, seed, skate=False):
    """walkers in long coats and fur hats, ladies with muffs, children; or people on skates"""
    r = np.random.default_rng(seed)
    P, turn = np.asarray(P, float).reshape(-1, 3), np.broadcast_to(turn, (len(P),))
    kind = r.choice(4, len(P), p=(.34, .32, .14, .20))
    for j in range(4):
        on = kind == j
        if not on.any():
            continue
        n, tall = on.sum(), (1.0, .96, 1.02, .66)[j]
        arms = ((('down', 'out'), ('out', 'down'), ('fold', 'fold'), ('out', 'out')) if skate else (('down', 'down'), ('fold', 'fold'), ('down', 'hold'), ('wave', 'down')))[j]
        q = folk.person(arms=arms, long=j != 3 and not (skate and j == 0), hair='short', lean=.42 if skate else 0, seed=80 + j, cell=.030)
        v, f = np.array(q['cloth'][0]), q['cloth'][1]
        low = np.clip((1.0 - v[:, 1]) / .9, 0, 1)
        v[:, 0] *= 1 + low * (.55 if j == 1 else .22)
        v[:, 2] *= 1 + low * (.45 if j == 1 else .15)
        coat = COATS[r.integers(0, len(COATS), n)] * r.uniform(.8, 1.3, (n, 1))
        if j == 3 or skate and j != 2:
            coat = np.where(r.random((n, 1)) < .55, BRIGHT[r.integers(0, len(BRIGHT), n)], coat)
        many(mesh('coat', [(v, f, M['cloth'], {'smooth': True})]), P[on], turn[on], tall, coat)
        head = q['hair'][0].mean(0)
        V, F = q['skin']
        legs = V[F].mean(1)[:, 1] < .62
        fur = M['fur2' if j == 1 else 'fur']
        parts_ = [(V, F[~legs], M['skin'], {'smooth': True}), (V * [1.25, 1, 1.25], F[legs], M['black'], {'smooth': True})]
        hat = spun([(.02, .185), (.09, .18), (.125, .12), (.13, .03), (.105, -.005)], 14) if j != 3 else spun([(.02, .15), (.07, .12), (.105, .05), (.108, 0)], 12)
        if j != 3:
            parts_.append((*at(hat, *head), fur, {'smooth': True}))
        if j != 0 or not skate:
            parts_.append((*at((BALL[0] * [.155, .07, .145], BALL[1]), *(head - [0, .20, .02])), fur, {'smooth': True}))
        if j == 1 and not skate:
            parts_.append((*at((BALL[0] * [.15, .10, .10], BALL[1]), 0, 1.02, .24), fur, {'smooth': True}))
        if j in (1, 2):
            a = np.arange(20) / 20 * TAU                            # a hem of fur
            e = v[v[:, 1] < .22]
            rx, rz, cz = np.abs(e[:, 0]).max(), np.ptp(e[:, 2]) / 2, (e[:, 2].max() + e[:, 2].min()) / 2
            parts_.append((*tube(np.stack([rx * np.cos(np.append(a, 0)), 0 * np.append(a, 0) + .15, cz + rz * np.sin(np.append(a, 0))], 1), .035, 5), fur, {'smooth': True}))
        if skate:
            parts_ += [(*slabs([(s_ * .10 - .012, s_ * .10 + .012, -.02, .03, -.14, .24)])[:2], M['steel'], {}) for s_ in (-1, 1)]
        many(mesh('rest', parts_), P[on], turn[on], tall)
        scarf = BRIGHT[r.integers(0, len(BRIGHT), n)]
        if j == 3 or skate:
            K = [(*at((BALL[0] * [.115, .055, .115], BALL[1]), *(head - [0, .15, .01])), M['cloth'], {'smooth': True}), (*tube([head + [.05, -.15, -.08], head + [.10, -.22, -.24], head + [.06, -.30, -.42]], [.035, .04, .03], 5), M['cloth'], {'smooth': True})]
            if j == 3:
                K.append((*at(hat, *head), M['cloth'], {'smooth': True}))
            many(mesh('scarf', K), P[on], turn[on], tall, scarf)


def griffin(file):
    """the winged guardian of the bridge (a carved part of another room), dark body, golden wings"""
    import json, struct
    b = open(file, 'rb').read()
    n = struct.unpack('<I', b[4:8])[0]
    g = json.loads(b[8:8 + n])['groups'][0]
    get = lambda k, t: np.frombuffer(b, t, g[k][1], 8 + n + g[k][0])
    return get('pos', np.float32).reshape(-1, 3), get('idx', np.uint32).reshape(-1, 3)


def bridge(beast, half=9.6, wide=1.7):
    """a footbridge that hangs from chains, two griffins with golden wings at each end, a round lamp over each"""
    k = Kit(M)
    X = np.linspace(-half, half, 41)
    y = lambda x: .55 + .55 * (1 - (x / half) ** 2)
    for z0, z1, a, b, stuff in ((-wide, wide, -.22, 0, 'wood'), (-wide - .06, -wide + .02, -.34, .05, 'iron'), (wide - .02, wide + .06, -.34, .05, 'iron')):
        V = np.concatenate([np.stack([X, y(X) + q, 0 * X + z], 1) for q, z in ((a, z1), (b, z1), (b, z0), (a, z0))])
        i, n = np.arange(40), 41
        k.shape(stuff, V, np.concatenate([np.stack([p * n + i, p * n + i + 1, q * n + i + 1, q * n + i], 1) for p, q in ((0, 1), (1, 2), (2, 3))]), smooth=False)
    V = np.concatenate([np.stack([X, y(X) + .02 + .10 * u, 0 * X + z], 1) for z, u in ((-wide + .1, 0), (-.7, 1), (0, .5), (.7, 1), (wide - .1, 0))])
    i = (np.arange(4)[:, None] * 41 + np.arange(40)[None]).reshape(-1)
    k.shape('snow', V, np.stack([i, i + 41, i + 42, i + 1], 1))
    for s in (-1, 1):
        for x in np.arange(-half + 1.6, half - 1.5, .82):              # fans of iron, gilt at the heart
            for q in np.linspace(.35, math.pi - .35, 7):
                k.shape('iron', *tube([(x, y(x) + .08, s * wide), (x + .37 * math.cos(q), y(x) + .10 + .62 * math.sin(q), s * wide)], .016, 4))
            k.shape('iron', *tube([(x + .40 * math.cos(q), y(x) + .10 + .66 * math.sin(q), s * wide) for q in np.linspace(.1, math.pi - .1, 9)], .020, 4))
            k.shape('gold', *at((BALL[0] * .07, BALL[1]), x, y(x) + .14, s * wide))
        L = np.linspace(-half + 1.2, half - 1.2, 30)
        k.shape('iron', *tube(np.stack([L, y(L) + .86, 0 * L + s * wide], 1), .035, 5))
        k.shape('snow', *tube(np.stack([L, y(L) + .90, 0 * L + s * wide], 1), .040, 5))
        for q in (-1, 1):                                          # the chains, from the beasts' mouths to the middle
            u = np.linspace(0, 1, 14)
            k.shape('iron', *tube(np.stack([q * (half - .5 - u * (half - 1.4)), 2.6 - 1.15 * np.sin(u * math.pi / 2) ** .8 - .15 * u, 0 * u + s * wide], 1), .030, 5))
            V, F = beast
            V = V - [0, V[:, 1].min(), 0]
            f = 2.05 / V[:, 1].max()
            gold = (np.abs(V[F].mean(1)[:, 0]) > .30 * np.abs(V[:, 0]).max()) & (V[F].mean(1)[:, 1] > .34 * V[:, 1].max())
            c, d = math.cos(-q * math.pi / 2), math.sin(-q * math.pi / 2)
            W = np.stack([V[:, 0] * c + V[:, 2] * d, V[:, 1], -V[:, 0] * d + V[:, 2] * c], 1) * f + [q * (half + .35), .55, s * wide]
            k.shape('beast', W, F[~gold]).shape('gold', W, F[gold])
            k.add('granite', (q * (half + .35) - .85, q * (half + .35) + .85, -.1, .45, s * wide - .55, s * wide + .55), (q * (half + .35) - .75, q * (half + .35) + .75, .45, .55, s * wide - .48, s * wide + .48))
            k.shape('iron', *tube([(q * (half + .55), 2.3, s * wide), (q * (half + .55), 2.95, s * wide)], .035, 5))
            k.shape('lantern', *at((BALL[0] * .24, BALL[1]), q * (half + .55), 3.18, s * wide))
            k.shape('gold', *at(spun([(.10, 0), (.12, .05), (.03, .12), (.02, .2)], 8), q * (half + .55), 3.40, s * wide))
    return k.mesh('bridge')
