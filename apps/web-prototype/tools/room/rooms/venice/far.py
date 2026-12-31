"""The Grand Canal on a carnival evening about 1700, seen from a palace that looks straight up it to the Rialto Bridge:
    /opt/bv/bin/python rooms/venice/far.py OUT SKY SAMPLES SCALE LAYERS ART     ART holds what pictures.js drew
One layer (far.json): canal, the palaces on both sides, the quays, the bridge and the town behind it. The water is the
game's own; here it only throws back a little light.
All is told in metres from the table, the water at 0, up the canal to -z."""
import math, os, sys
import numpy as np
import bpy
from mathutils import Vector
here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(here, '../..'), here]      # the shared kits first: this folder has a surfaces.py of its own
import folk
import gondola
import vista as W
from fronts import BALUSTER, Front, M, pierced, repeat
from vista import material, mesh, slabs, tube, spun, TAU, Kit, arched, filled, holed, reveal, framed

U, BASE, EYE = 5.6, -32.6, (0.0, 5.5, 0.0)                # units a metre, the water, where it is painted from
SUN = np.array((-math.sin(math.radians(13)) * .97, .20, -math.cos(math.radians(13)) * .97))     # what is left of the sunset, up the canal


def put(me, x, y, z, turn=0.0, size=1.0, lean=(0, 0)):
    return W.put(me, (x * U, BASE + y * U, z * U), turn, size * U, lean)


def many(me, P, turn, size=1.0, tint=(1, 1, 1)):
    P = np.asarray(P, float).reshape(-1, 3)
    return W.scatter(me, P * U + [0, BASE, 0], turn, np.asarray(size) * U, tint)


def stand(s, side, z):
    """down on the canal: side -1 the left bank, 1 the right, z the middle of the front"""
    s.body()
    put(s.k.mesh('palace'), side * 22.0, 0, z, -side * math.pi / 2)
    return s


# ---- the palaces ------------------------------------------------------------------------------------------------------

def gothic(w, wall, seed, n=6, crown=False, levels=(5.3, 6.0, 5.2, 1.7), cloths=('red', None), lit=.85, b=1.30):
    s = Front(w, wall, seed, lit=lit)
    a, y1 = w / 2, levels[0]
    m = 1.9                                                         # the gate, small windows at its sides in two rows
    s.gate(-m, m, y1 - .3, 0, 2.5, 4.3, 'pointed')
    for q in (-1, 1):
        X = np.linspace(m, a, max(2, int(round((a - m) / 2.3))) + 1)
        for x0, x1 in zip(X, X[1:]):
            c = sorted((q * x0, q * x1))
            s.hole(*c, 0, 2.95, sum(c) / 2, .85, 1.15, None, 'flat', 1.25, pane=s.pane(.35))
            s.hole(*c, 2.95, y1 - .3, sum(c) / 2, .85, 1.05, None, 'flat', .45, pane=s.pane(.5))
    s.plain(-a, a, y1 - .3, y1)
    s.band(y1)
    for i in (1, 2):
        y0, y1 = y1, y1 + levels[i]
        L = n * b
        h = (y1 - y0 - b) * .74
        s.loggia(0, n, b, y0 + .02, y1, h, tracery=True, lit=1.0 if i == 1 else lit)
        s.balcony(0, L + .7, y0 + .02, 1.05 if i == 1 else .8, cloths[i - 1], green=cloths[i - 1] is None)
        k = max(1, int(round((a - L / 2) / 2.5)))
        for q in (-1, 1):
            X = np.linspace(L / 2, a, k + 1)
            for j, (x0, x1) in enumerate(zip(X, X[1:])):
                c = sorted((q * x0, q * x1))
                m = sum(c) / 2
                s.hole(*c, y0, y1, m, 1.12, h * .98, h * .62, 'leaf', .02, pane=s.pane(), panel=.30)
                s.balcony(m, 1.75, y0 + .02, .62, green=s.r.random() < .5)
        for x in (-L / 2 - .55, L / 2 + .55):                       # round plaques of coloured marble
            V, F = spun([(.01, 0), (.24, .02), (.30, .05), (.34, 0)], 16)
            s.k.shape('green', np.stack([V[:, 0] + x, V[:, 2] + y1 - .75, V[:, 1] + .02], 1), F)
        s.band(y1, .20, .30)
    if levels[3] > .5:
        y0, y1 = y1, y1 + levels[3]
        X = np.linspace(-a, a, int(round(w / 2.4)) + 1)
        for x0, x1 in zip(X, X[1:]):
            s.hole(x0, x1, y0, y1, (x0 + x1) / 2, .85, .75, None, 'flat', .35, pane=s.pane(.4))
    s.foot()
    s.corners(1.0, y1 - .6)
    s.cornice(y1)
    if crown:
        s.crown(y1 + .12)
    else:
        s.chimneys(2, y1 + .8)
    return s


def grand(w, wall, seed, bays=5, rich=False, levels=(6.2, 6.4, 5.8, 1.5), lit=.85):
    """Renaissance, or with `rich` Baroque: great round windows between columns under heavy beams"""
    s = Front(w, wall, seed, lit=lit)
    a, B, y1 = w / 2, w / bays, levels[0]
    for i in range(bays):
        c = -a + (i + .5) * B
        if i == bays // 2 or rich and abs(i - bays // 2) == 1:
            s.gate(c - B / 2, c + B / 2, y1 - .55, c, B * .56, 4.7)
        else:
            s.hole(c - B / 2, c + B / 2, 0, 3.4, c, B * .36, 1.5, None, 'flat', 1.35, pane=s.pane(.4), stuff='rustic')
            s.hole(c - B / 2, c + B / 2, 3.4, y1 - .55, c, B * .36, 1.2, None, 'flat', .45, pane=s.pane(.5), stuff='rustic')
    s.plain(-a, a, y1 - .55, y1)
    s.band(y1, .34, .55)
    for f in (1, 2):
        y0, y1 = y1, y1 + levels[f]
        h, e = levels[f] - 1.55, y1 - .95                           # the opening's height, where the beam begins
        for i in range(bays):
            c = -a + (i + .5) * B
            line = s.hole(c - B / 2, c + B / 2, y0, e, c, B * .60, h, None, 'round', .02, .34, .20, .12, s.pane())
            r = B * .30
            if not rich:                                            # two small arches and a round eye within the great one
                for q in (-1, 1):
                    s.k.shape(s.trim, *framed(arched(r - .16, h - r * 1.10, h - r * 1.6, 'round', 8) + [c + q * r / 2, y0 + .02], .10, -.30, -.14), smooth=False)
                V, F = tube([(r * .40 * math.cos(t), r * .40 * math.sin(t), 0) for t in np.linspace(0, TAU, 21)], .07, 6)
                s.k.shape(s.trim, V + [c, y0 + h - r * .56, -.20], F)
                s.columns([c], y0, h - r * 1.6, .10, -.20)
            else:                                                   # a head on the keystone, garlands in the corners
                V, F = spun([(.02, -.30), (.17, -.20), (.21, 0), (.17, .18), (.05, .28)], 10)
                s.k.shape(s.trim, V + [c, y0 + h + .05, .20], F)
                for q in (-1, 1):
                    V, F = tube([(c + q * (.35 + t * r * 1.1), y0 + h + .28 - .75 * t * t * r * .8, .10) for t in np.linspace(0, 1, 7)], [.05, .09, .12, .12, .11, .08, .04], 6)
                    s.k.shape(s.trim, V, F)
            if rich or i == bays // 2:
                s.balcony(c, B * (.98 if rich else .92), y0 + .02, .75, 'red' if f == 1 and i % 2 == 0 else 'blue' if f == 1 and not rich else None)
            else:
                s.k.shape(s.trim, *repeat(*BALUSTER, [(x, y0 + .06, -.10) for x in np.arange(c - r + .1, c + r, .21)]))
                s.k.add(s.trim, (c - r, c + r, y0 + .80, y0 + .92, -.20, .02))
        X = -a + np.arange(bays + 1) * B
        X[0] += .42
        X[-1] -= .42
        X = np.concatenate([X[:1], *[(x - .33, x + .33) for x in X[1:-1]], X[-1:]]) if rich else X
        s.k.add(s.trim, *[(x - .34, x + .34, y0 + .02, y0 + .95, 0, .50) for x in X])
        s.columns(X, y0 + .95, e - y0 - .95, .235, .24, 'column' if rich else s.trim, 14)
        s.k.add(s.trim, (-a - .1, a + .1, e, e + .28, 0, .38), (-a - .06, a + .06, e + .28, e + .66, 0, .30))
        s.k.add('green' if rich else 'column', *[(x0 + B * .22, x0 + B * .78, e + .34, e + .60, .29, .32) for x0 in -a + np.arange(bays) * B])
        s.band(y1, .55, .30)
    y0, y1 = y1, y1 + levels[3]
    for i in range(bays):
        c = -a + (i + .5) * B
        V, F, _ = (*pierced(c, (y0 + y1) / 2 - .2, B / 2, (y1 - y0) / 2, .50, -.3, 0, d=.02, q=.9)[0], 0)
        s.k.shape(s.wall, V, F, smooth=False)
        s.glass(np.array([(c - .6, y0 + .0), (c - .6, y1 - .3), (c + .6, y1 - .3), (c + .6, y0)]), -.3, y0, s.pane(.5))
    s.foot()
    s.cornice(y1, .95, .52)
    s.chimneys(2, y1 + .8)
    if rich:
        s.k.add(s.trim, *[(x - .28, x + .28, y1 + .1, y1 + .9, -.1, .46) for x in X])
        for x in X:
            V, F = spun([(.12, 0), (.26, .25), (.30, .55), (.20, .85), (.10, 1.0), (.14, 1.1), (.02, 1.4)], 10)
            s.k.shape(s.trim, V + [x, y1 + .9, .18], F)
    return s


def byzantine(w, wall, seed, n=11, levels=(5.0, 5.4, 4.6), lit=.85):
    """long rows of tall round arches, plaques of marble between them"""
    s = Front(w, wall, seed, lit=lit)
    a, y1 = w / 2, levels[0]
    m = w * .58 / 2
    b = m * 2 / 5
    for i in range(5):                                             # an open porch at the water
        c = -m + (i + .5) * b
        s.gate(c - b / 2, c + b / 2, y1 - .4, c, b * .74, 3.9, 'round', i == 2)
    s.columns(-m + np.arange(6) * b, .4, 2.85, .17, .06, 'column')
    for q in (-1, 1):
        c = sorted((q * m, q * a))
        s.hole(*c, 0, y1 - .4, sum(c) / 2, .95, 1.6, None, 'round', 1.7, pane=s.pane(.5))
    s.plain(-a, a, y1 - .4, y1)
    s.band(y1)
    for f in (1, 2):
        y0, y1 = y1, y1 + levels[f]
        b = (w - 1.2) / n
        h = levels[f] - 1.45
        for i in range(n):
            c = -w / 2 + .6 + (i + .5) * b
            s.hole(c - b / 2, c + b / 2, y0, y1, c, b - .26, h, None, 'round', .02, .30, .11, .07, s.pane(), s.trim if f == 1 else None)
            V, F = spun([(.01, 0), (.17, .02), (.24, .05), (.27, 0)], 14)
            s.k.shape('green' if i % 2 else 'column', np.stack([V[:, 0] + c, V[:, 2] + y0 + h + .72, V[:, 1] + .02], 1), F)
        for q in (-1, 1):
            s.plain(*sorted((q * w / 2, q * (w / 2 - .6))), y0, y1)
        s.columns(-w / 2 + .6 + np.arange(n + 1) * b, y0, h - (b - .26) / 2 + .05, .115, .03, 'column')
        s.balcony(0, w * (.96 if f == 1 else .5), y0 + .02, .85, 'gold2' if f == 1 else None, green=f == 2)
        s.band(y1, .20, .30)
    s.foot()
    s.corners(1.0, y1 - .5)
    s.cornice(y1)
    s.chimneys(3, y1 + .7)
    return s


def house(w, wall, seed, levels=(4.4, 3.9, 3.7, 3.0), gate=True, quay=False, lit=.55, terrace=False, shutters='shutter', mid=3):
    """plain walls, green shutters; on a quay its ground floor is a shop under an awning"""
    s = Front(w, wall, seed, lit=lit)
    a, y1 = w / 2, levels[0]
    N = max(3, int(round(w / 2.6)))
    X = np.linspace(-a, a, N + 1)
    for i, (x0, x1) in enumerate(zip(X, X[1:])):
        c = (x0 + x1) / 2
        if quay:
            s.hole(x0, x1, 0, y1, c, min(1.9, (x1 - x0) * .74), 3.1, None, 'round', 0, .5, .18, .07, s.pane(1.0))
        elif gate and i == N // 2:
            s.gate(x0, x1, y1, c, 1.7, 3.4)
        else:
            s.hole(x0, x1, 0, y1, c, .95, 1.3, None, 'flat', 1.8, pane=s.pane(.4))
    s.band(y1, .10, .18)
    for f in range(1, len(levels)):
        y0, y1 = y1, y1 + levels[f]
        low = f == len(levels) - 1
        q = mid * 1.15 / 2 if f in (1, 2) and mid else 0
        if q:
            s.loggia(0, mid, 1.15, y0 + .02, y1, levels[f] * .66, 'round' if seed % 2 else 'leaf', .6, tracery=False)
            s.balcony(0, mid * 1.15 + .5, y0 + .02, .72, green=s.r.random() < .7, cloth='blue' if s.r.random() < .3 else None)
        for z in (-1, 1):
            n = max(1, int(round((a - q) / 2.5)))
            Y = np.linspace(q, a, n + 1)
            for x0, x1 in zip(Y, Y[1:]):
                c = sorted((z * x0, z * x1))
                m, h, on = sum(c) / 2, 1.0 if low else 1.95, s.r.random() < .8
                s.hole(*c, y0, y1, m, .98, h, None, 'flat', .8 if not low else .7, .3, .11, .06, s.pane())
                if on:
                    for e in (-1, 1):
                        x = m + e * .92
                        s.k.add(shutters, *[(x - .27, x + .27, y0 + .8 + v, y0 + .8 + v + .075, .05, .10) for v in np.arange(.02, h - .05, .115)], (x - .29, x - .25, y0 + .78, y0 + .8 + h, .04, .11), (x + .25, x + .29, y0 + .78, y0 + .8 + h, .04, .11))
        if not low:
            s.band(y1, .08, .14)
    if not quay:
        s.foot()
    s.cornice(y1, .55, .5)
    s.chimneys(2, y1 + .7)
    if terrace:
        s.terrace(y1 + .3, -a * .3)
    return s


def garden(z0, z1, side):
    """a wall at the water, an iron gate between two pillars, old trees behind"""
    w = z1 - z0
    s = Front(w, 'brick', 5)
    s.hole(-w / 2, w / 2, 0, 3.6, 0, 2.1, 3.0, None, 'round', .5, .5, .22, .1)
    s.k.add('stone', (-w / 2, w / 2, 3.6, 3.85, -.55, .15))
    for x in np.arange(-w / 2 + .8, w / 2, 2.2):
        V, F = spun([(.20, 0), (.20, .12), (.10, .18), (.26, .45), (.30, .60), (.24, .66), (.02, .68)], 10)
        s.k.shape('stone', V + [x, 3.85, -.2], F)
    s.k.add('iron', *[(x - .02, x + .02, .5, 3.3, -.3, -.26) for x in np.arange(-1.0, 1.01, .16)])
    s.foot()
    put(s.k.mesh('garden'), side * 22.0, 0, (z0 + z1) / 2, -side * math.pi / 2)
    T = [W.tree('elm%d' % i, 60 + i, M, M['leaf%d' % i], r, h, q, 1.7) for i, (r, h, q) in enumerate(((3.6, 4.6, 1.0), (3.0, 5.4, 1.2)))]
    for i, (dx, dz, k) in enumerate(((3.2, .15, 1.0), (6.5, .5, 1.25), (3.8, .85, 1.1), (9.5, .3, 1.3), (10, .8, 1.2))):
        put(T[i % 2], side * (22 + dx), .8, z0 + w * dz, i * 1.7, k)


# ---- the bridge --------------------------------------------------------------------------------------------------------

def rialto(z):
    """the bridge of 1591: one arch of 28.8 m, two rows of six shops, the open portico on its crown"""
    k, FZ, A, H = Kit(M), 11.45, 14.4, 7.32
    top = lambda x: 9.0 - .30 * np.maximum(np.abs(x) - 3.6, 0)
    R = (A * A + (H - .9) ** 2) / (2 * (H - .9))
    cy, q0 = H - R, math.asin(A / R)
    q = np.linspace(-q0, q0, 57)
    ring = lambda r, z: np.stack([r * np.sin(q), cy + r * np.cos(q), np.full(len(q), z)], 1)
    i = np.arange(len(q) - 1)
    n = len(q)
    F = np.stack([i, i + 1, n + i + 1, n + i], 1)
    for a, b, dz in ((R, R + 1.05, .16), (R + 1.05, R + 1.28, .30)):  # the ring of wedge stones and the moulding over it
        V = np.concatenate([ring(a, FZ + dz), ring(b, FZ + dz)])
        uv = np.concatenate([np.stack([q * R, 0 * q], 1), np.stack([q * R, 0 * q + 1.05], 1)])
        k.shape('wedge' if dz < .2 else 'stone', V, F, smooth=False, uv=uv[F].reshape(-1, 2))
        k.shape('stone', np.concatenate([ring(b, FZ + dz), ring(b, FZ)]), F, smooth=False)
        k.shape('stone', np.concatenate([ring(a, FZ), ring(a, FZ + dz)]), F, smooth=False)
    V = np.concatenate([ring(R, FZ), ring(R, -FZ)])
    uv = np.concatenate([np.stack([q * R, 0 * q], 1), np.stack([q * R, 0 * q + 2 * FZ], 1)])
    k.shape('ashlar', V, F, smooth=False, uv=uv[F].reshape(-1, 2))
    x = np.unique(np.concatenate([np.linspace(-26, 26, 105), [-A, A]]))
    low = np.where(np.abs(x) < A + .001, cy + np.sqrt(np.maximum((R + .02) ** 2 - x * x, 0)), -.8)
    V = np.concatenate([np.stack([x, low, 0 * x + FZ], 1), np.stack([x, np.maximum(top(x), 1.2), 0 * x + FZ], 1)])
    n = len(x)
    i = np.arange(n - 1)
    i = i[~((np.abs(np.abs(x[:-1]) - A) < .01) & (np.abs(x[1:]) > A) & (x[:-1] < 0))]
    F = np.stack([i, i + 1, n + i + 1, n + i], 1)
    k.shape('ashlar', V, F, smooth=False, uv=V[F].reshape(-1, 3)[:, :2])
    for s in (-1, 1):                                              # the piers go down into the water
        k.add('ashlar', (min(s * A, s * 26), max(s * A, s * 26), -.8, 1.3, -FZ, FZ + .02))
        k.add('weed', (min(s * A, s * 26), max(s * A, s * 26), -.8, .35, -FZ, FZ + .06))

    def along(x0, x1, y0, y1, z0, z1, stuff='stone'):
        """a beam that climbs with the bridge"""
        X = np.unique(np.concatenate([np.linspace(x0, x1, 9), [v for v in (-3.6, 3.6) if x0 < v < x1]]))
        C = np.concatenate([np.stack([X, top(X) + y, 0 * X + zz], 1) for y, zz in ((y0, z1), (y1, z1), (y1, z0), (y0, z0))])
        m, j = len(X), np.arange(len(X) - 1)
        k.shape(stuff, C, np.concatenate([np.stack([a * m + j, a * m + j + 1, b * m + j + 1, b * m + j], 1) for a, b in ((0, 1), (1, 2), (2, 3), (3, 0))]), smooth=False)
    X1 = 24.6
    along(-X1, X1, -.38, -.14, FZ, FZ + .22)
    along(-X1, X1, -.14, .10, FZ - .5, FZ + .36)
    along(-X1, X1, .84, 1.02, FZ - .22, FZ + .12)
    X = np.arange(-X1, X1, .235)
    k.shape('stone', *repeat(*BALUSTER, np.stack([X, top(X) + .10, 0 * X + FZ - .04], 1)))
    for v in np.arange(-X1, X1 + .1, 2.98):
        k.add('stone', (v - .20, v + .20, top(v) + .02, top(v) + 1.12, FZ - .26, FZ + .16))
    k.add('stone', *[(v - .10, v + .10, top(v) - .74, top(v) - .36, FZ, FZ + .20) for v in np.arange(-X1, X1, .74)])
    along(-X1, X1, -1.2, .02, -FZ, FZ - .1, 'ashlar')
    zf, B, x0 = FZ - 3.3, 2.94, 3.30
    for s in (-1, 1):
        for j in range(6):
            a, b = x0 + j * B, x0 + (j + 1) * B
            c = (a + b) / 2
            g = float(top(c)) - .10
            line = arched(2.02, 3.35, 2.34, 'round', 10) + [s * c, g]
            lo, hi = sorted((s * a, s * b))
            V, F, _ = holed(lo, hi, 0, line, zf, g - .6)
            n = len(line)
            V[n:2 * n, 1] = top(V[n:2 * n, 0]) + 4.10
            V[2 * n + 1, 1], V[2 * n + 3, 1] = top(lo) + 4.10, top(hi) + 4.10
            k.shape('stone', V, F, smooth=False)
            k.shape('stone', *reveal(line, zf - .7, zf), smooth=False)
            k.shape('stone', *framed(line, .17, zf, zf + .10), smooth=False)
            V, F = filled(line, zf - .9, g)                       # the shop: warm light, wares, a counter
            p = V[F].reshape(-1, 3)
            e = (j * 2 + (s > 0)) % 6
            k.shape('panes', V, F, smooth=False, uv=np.stack([(e + .05 + .9 * (p[:, 0] - line[0, 0]) / 2.02) / 8, .01 + .98 * (p[:, 1] - g) / 3.35], 1))
            k.add('wood', (s * c - .9, s * c + .9, g, g + .95, zf - .5, zf - .1))
            k.shape('light', *(lambda v: (v[0] + [s * c, g + 2.35, zf - .2], v[1]))(spun([(.02, 0), (.11, .05), (.14, .30), (.02, .36)], 8)))
            k.add('stone', (s * b - .30, s * b + .30, float(top(b)) - .1, float(top(b)) + 4.1, zf, zf + .12))
        m = sorted((s * x0, s * (x0 + 6 * B + .3)))
        along(*m, 4.02, 4.22, zf - .2, zf + .26)
        along(*m, 4.22, 4.44, zf - .2, zf + .44)
        X = np.linspace(*m, 9)
        C = np.concatenate([np.stack([X, top(X) + y, 0 * X + zz], 1) for y, zz in ((4.44, zf + .44), (5.75, zf - 3.2), (4.44, zf - 6.6))])
        j = np.arange(8)
        k.shape('lead', C, np.concatenate([np.stack([j, j + 1, 9 + j + 1, 9 + j], 1), np.stack([9 + j, 10 + j, 19 + j, 18 + j], 1)]), smooth=False)
        k.add('stone', (min(s * (x0 + 6 * B), s * (x0 + 6 * B + .5)), max(s * (x0 + 6 * B), s * (x0 + 6 * B + .5)), 1.5, float(top(x0 + 6 * B)) + 4.4, zf - 6.5, zf + .05))
    # the portico: one looks through it at the evening sky
    g, P = 8.95, 3.3
    line = arched(4.0, 6.05, 4.05, 'round', 16) + [0, g]
    for zz in (zf + .35, -zf - .35):
        k.shape('stone', *(lambda q: q[:2])(holed(-P, P, g + 6.6, line, zz, g - .3)), smooth=False)
        k.shape('stone', *reveal(line, zz - 1.0, zz + .02), smooth=False)
        k.shape('stone', *framed(line, .34, zz, zz + .16), smooth=False)
    k.add('stone', *[(min(s * 2.0, s * P), max(s * 2.0, s * P), g - .3, g + 6.6, -zf + .4, zf + .3) for s in (-1, 1)])
    zz = zf + .35
    for s in (-1, 1):
        k.add('stone', (s * 2.76 - .33, s * 2.76 + .33, g - .1, g + 5.55, zz, zz + .22), (s * 2.76 - .44, s * 2.76 + .44, g - .1, g + .45, zz, zz + .34), (s * 2.76 - .44, s * 2.76 + .44, g + 5.55, g + 5.9, zz, zz + .34))
    k.add('stone', (-P - .1, P + .1, g + 5.95, g + 6.3, -zf - .3, zz + .30), (-P, P, g + 6.3, g + 6.75, -zf - .2, zz + .20), (-P - .4, P + .4, g + 6.75, g + 7.0, -zf - .6, zz + .62))
    V = np.array([(-P - .4, g + 7.0, zz + .5), (P + .4, g + 7.0, zz + .5), (0, g + 8.75, zz + .5), (-P - .4, g + 7.0, -zf), (P + .4, g + 7.0, -zf), (0, g + 8.75, -zf)])
    k.shape('stone', np.concatenate([V[:3], [(V[0] + V[2]) / 2]]), np.array([(0, 1, 2, 3)]), smooth=False)
    k.shape('lead', V + [0, .12, .25], np.array([(0, 2, 5, 3), (2, 1, 4, 5)]), smooth=False)
    for s in (-1, 1):
        k.shape('stone', *tube([(s * (P + .45), g + 7.02, zz + .56), (0, g + 8.86, zz + .56)], .16, 6))
    V, F = spun([(.30, 0), (.30, .1), (.12, .2), (.34, .55), (.12, .9), (.03, 1.2)], 10)
    k.shape('stone', *repeat(V, F, [(x, g + y, zz + .3) for x, y in ((-P - .2, 7.1), (0, 8.85), (P + .2, 7.1))]))
    V, F = spun([(.02, 0), (.20, .06), (.26, .52), (.04, .62)], 8)
    k.shape('light', V + [0, g + 4.2, zf - 1.5], F)
    # Gabriel and Mary, one on each side of the arch
    for s, a in ((-1, ('out', 'fold')), (1, ('fold', 'fold'))):
        for v, f in folk.person(arms=a, hair='short' if s < 0 else 'veil', seed=8 + s, cell=.05).values():
            c, d = math.cos(-s * 1.1), math.sin(-s * 1.1)
            v = np.stack([v[:, 0] * c + v[:, 2] * d, v[:, 1], (-v[:, 0] * d + v[:, 2] * c) * .45], 1) * 1.45
            k.shape('stone', v + [s * 16.6, 1.75, FZ + .16], f)
        if s < 0:
            for e in (0, 1):
                t = np.linspace(0, 1, 9)
                V = np.concatenate([np.stack([-17.0 - 1.35 * t, 4.0 + 1.0 * t - 1.0 * t * t + e * .2, 0 * t + FZ + .12 + e * .06], 1), np.stack([-16.9 - 1.10 * t, 3.55 - .9 * t + e * .1, 0 * t + FZ + .12 + e * .06], 1)])
                j = np.arange(8)
                k.shape('stone', V, np.stack([j, j + 1, 9 + j + 1, 9 + j], 1))
    put(k.mesh('rialto'), 0, 0, z)
    return lambda x: float(top(x)), FZ


def tower(x, z, w, h, kind, turn=0.0):
    """a bell tower of brick: kind 'plain' a flat pyramid of tiles, 'spire' San Marco's, 'onion' a lead bulb"""
    k = Kit(M)
    a = w / 2
    k.add('brick', (-a, a, 0, h * .76, -a, a))
    e = w * .11
    for s in (-1, 1):
        for q in (-1, 1):
            k.add('brick', (min(s * a, s * (a - e * 1.6)), max(s * a, s * (a - e * 1.6)), 0, h * .76, min(q * a, q * (a + e * .5)), max(q * a, q * (a + e * .5))), (min(s * a, s * (a + e * .5)), max(s * a, s * (a + e * .5)), 0, h * .76, min(q * a, q * (a - e * 1.6)), max(q * a, q * (a - e * 1.6))))
    k.add('stone', (-a - e, a + e, h * .76, h * .775, -a - e, a + e))
    y0, y1 = h * .775, h * .775 + w * .92
    for t in range(4):
        c, s = math.cos(t * math.pi / 2), math.sin(t * math.pi / 2)
        turn_ = lambda V: np.stack([V[:, 0] * c + V[:, 2] * s, V[:, 1], -V[:, 0] * s + V[:, 2] * c], 1)
        b = 2 * a / 3
        for i in range(3):
            line = arched(b * .66, (y1 - y0) * .80, (y1 - y0) * .56, 'round', 8) + [-a + (i + .5) * b, y0]
            V, F, _ = holed(-a + i * b, -a + (i + 1) * b, y1, line, a, y0)
            k.shape('stone', turn_(V), F, smooth=False)
            V, F = reveal(line, a - w * .12, a)
            k.shape('stone', turn_(V), F, smooth=False)
    k.add('dark', (-a * .35, a * .35, y0, y1, -a * .35, a * .35))
    k.add('stone', (-a - e, a + e, y1, y1 + e * 1.1, -a - e, a + e))
    y = y1 + e * 1.1
    if kind == 'plain':
        V, F, _ = slabs([(-a, a, y, y + w * .34, -a, a)], 1.0)
        k.shape('tile', np.where(np.arange(8)[:, None] < 4, V * [1.06, 1, 1.06], V * [.02, 1, .02]), F, smooth=False)
    elif kind == 'spire':
        k.add('brick', (-a * .92, a * .92, y, y + w * .55, -a * .92, a * .92))
        k.add('stone', (-a, a, y + w * .55, y + w * .60, -a, a))
        V, F, _ = slabs([(-a, a, y + w * .60, h, -a, a)])
        k.shape('copper', np.where(np.arange(8)[:, None] < 4, V * [.95, 1, .95], V * [.03, 1, .03]), F, smooth=False)
        k.shape('gold', *(lambda v: (v[0] + [0, h - .2, 0], v[1]))(spun([(.2, 0), (.35, .4), (.2, .9), (.5, 1.6), (.35, 2.8), (.05, 3.6)], 8)))
    else:
        V, F = spun([(a * .92, 0), (a * .92, w * .30), (a * 1.0, w * .32), (a * .80, w * .36), (a * 1.02, w * .60), (a * 1.04, w * .74), (a * .84, w * .96), (a * .42, w * 1.18), (a * .16, w * 1.36), (a * .06, w * 1.6), (.03, w * 1.9)], 24)
        k.shape('lead', V + [0, y, 0], F)
        k.shape('gold', *(lambda v: (v[0] + [0, y + w * 1.62, 0], v[1]))(spun([(.02, 0), (.30, .25), (.02, .5)], 8)))
    put(k.mesh('tower'), x, 0, z, turn)


def dome(x, z, r, h):
    k = Kit(M)
    k.shape('white', *spun([(r * 1.02, 0), (r * 1.02, h), (r * 1.12, h + .3), (r * 1.12, h + .9), (r, h + 1.0)], 40))
    a = np.linspace(0, math.pi / 2, 14)
    k.shape('lead', *spun([(r * math.cos(q) ** .92 if q < 1.5 else .02, h + 1.0 + r * 1.12 * math.sin(q)) for q in a], 40))
    y = h + 1 + r * 1.10
    k.shape('white', *spun([(r * .24, y), (r * .24, y + r * .5), (r * .30, y + r * .54)], 16))
    k.shape('lead', *spun([(r * .28, y + r * .54), (r * .22, y + r * .74), (.02, y + r * .95)], 16))
    k.shape('gold', *spun([(.05, y + r * .9), (.5, y + r * .98), (.05, y + r * 1.08)], 8))
    put(k.mesh('dome'), x, 0, z)


# ---- the town --------------------------------------------------------------------------------------------------------

def stuffs(art):
    m = material
    M.update({
        'stone': m('stone', (.60, .55, .47), .7, noise=.10, scale=.7), 'white': m('white', (.62, .57, .49), .7, noise=.12, scale=.5),
        'rustic': m('rustic', (.52, .48, .42), .8, noise=.12, scale=.6, courses=(.52, 1.25)), 'ashlar': m('ashlar', (.56, .51, .44), .8, noise=.14, scale=.5, courses=(.62, 1.5)),
        'wedge': m('wedge', (.60, .55, .47), .75, noise=.12, scale=.5, courses=(1.05, .66)), 'column': m('column', (.50, .24, .19), .45, noise=.18, scale=1.4),
        'rose': m('rose', (.52, .24, .17), .9, noise=.20, scale=.45), 'red': m('red', (.55, .025, .035), .8), 'brickred': m('brickred', (.40, .105, .055), .9, noise=.26, scale=.40),
        'ochre': m('ochre', (.60, .34, .12), .9, noise=.20, scale=.42), 'sienna': m('sienna', (.48, .19, .085), .9, noise=.24, scale=.42), 'cream': m('cream', (.62, .47, .30), .9, noise=.18, scale=.4),
        'plaster': m('plaster', (.52, .40, .31), .9, noise=.2, scale=.8), 'brick': m('brick', (.36, .125, .070), .9, noise=.20, scale=.35, courses=(.16, .5)), 'damp': m('damp', (.22, .19, .15), .8, noise=.3, scale=.8),
        'weed': m('weed', (.030, .045, .022), .6, noise=.4, scale=1.5), 'tile': m('tile', (.40, .15, .075), .9, noise=.3, scale=.9), 'lead': m('lead', (.20, .23, .27), .5, noise=.15, scale=.5), 'copper': m('copper', (.13, .30, .23), .6, noise=.2, scale=.3),
        'wood': m('wood', (.10, .055, .032), .8, noise=.2, scale=2), 'shutter': m('shutter', (.045, .115, .075), .7), 'shutter2': m('shutter2', (.05, .09, .17), .7), 'iron': m('iron', (.02, .02, .024), .5), 'dark': m('dark', (.03, .024, .02), .9),
        'green': m('green', (.06, .17, .12), .4, noise=.3, scale=3), 'gold': m('gold', (.85, .52, .15), .35, 1), 'gold2': m('gold2', (.62, .36, .07), .6), 'blue': m('blue', (.035, .085, .36), .8),
        'panes': m('panes', rough=.35, picture=os.path.join(art, 'panes.png'), lit=1.55), 'hall': W.lamp('hall', (.62, .30, .10), (.62, .30, .10)), 'light': W.lamp('light', (3.4, 2.1, .85), (26, 14, 5.4)),
        'leaf': m('leaf', (.055, .10, .030), .7, thin=.2), 'bloom': m('bloom', (.55, .03, .05), .7, thin=.2), 'leaf0': m('leaf0', (.050, .082, .026), .75, noise=.2, scale=.35, thin=.12), 'leaf1': m('leaf1', (.065, .085, .030), .75, noise=.2, scale=.35, thin=.12), 'bark': m('bark', (.10, .07, .05)),
        'paint': m('paint', None, .55), 'cloth': W.painted(m('cloth', None, .85)), 'skin': m('skin', (.48, .27, .18), .7), 'black': m('black', (.018, .016, .020), .35), 'mask': m('mask', (.72, .68, .60), .5), 'hull': m('hull', (.012, .012, .016), .18), 'seat': m('seat', (.48, .03, .05), .7),
        'floor': m('floor', (.16, .075, .035), .7), 'steel': m('steel', (.55, .55, .56), .25, 1),
    })


def people(P, turn, seed, tall=1.0):
    """walkers of the carnival: cloaks and three-cornered hats, wide skirts, white masks"""
    r = np.random.default_rng(seed)
    P, turn = np.asarray(P, float).reshape(-1, 3), np.broadcast_to(turn, (len(P),))
    robes = np.array(((.045, .035, .05), (.42, .04, .05), (.06, .09, .30), (.05, .04, .045), (.48, .27, .07), (.10, .22, .16), (.40, .33, .28), (.25, .05, .20)))
    kind = r.integers(0, 3, len(P))
    for j in range(3):
        q = folk.person(arms=(('down', 'fold'), ('fold', 'fold'), ('down', 'down'))[j], hair=('short', 'bun', 'veil')[j], seed=30 + j, cell=.032)
        on = kind == j
        if not on.any():
            continue
        t = robes[r.integers(0, 8, on.sum())] * r.uniform(.8, 1.2, (on.sum(), 1))
        v, f = q['cloth']
        if j:                                                      # the skirt stands out
            k = np.clip((1.0 - v[:, 1]) / 1.0, 0, 1) ** 1.2 * .75
            v = v * np.stack([1 + k, 1 + 0 * k, 1 + k], 1)
        many(mesh('robe', [(v, f, M['cloth'], {'smooth': True})]), P[on], turn[on], tall, t)
        parts = [(*q['skin'], M['skin'], {'smooth': True}), (*q['hair'], M['black' if j < 2 else 'mask'], {'smooth': True})]
        head = q['hair'][0].mean(0)
        if j == 0:                                                 # the hat and the mask under it
            a = np.linspace(0, TAU, 25)
            ring = [np.stack([rr * np.cos(a), np.full(25, up) + (.07 * np.abs(np.sin(a * 1.5 + .75)) if rr > .15 else 0), rr * np.sin(a)], 1) for rr, up in ((.005, .15), (.09, .14), (.105, .03), (.20, .035))]
            V, F = gondola.strip(ring)
            parts.append((V + [head[0], head[1] + .035, head[2]], F, M['black'], {'smooth': True}))
        V, F = spun([(.01, -.09), (.05, -.05), (.062, 0), (.05, .05), (.01, .075)], 10)
        parts.append((V * [1, 1, .55] + [head[0], head[1] - .06, head[2] + .11], F, M['mask'], {'smooth': True}))
        many(mesh('heads', parts), P[on], turn[on], tall)


def boat(cabin, seed=0):
    k = []
    names = {'hull': 'hull', 'floor': 'floor', 'gold': 'gold', 'iron': 'steel', 'seat': 'seat', 'cloth': 'black', 'wood': 'wood', 'glass': 'hall'}
    for n, L in gondola.parts(cabin, .7).items():
        k += [(V, F, M[names[n]], {'smooth': s}) for V, F, s in L]
    return mesh('gondola', k)


def striped(c0, c1, h):
    """a mooring post with a painted spiral and a gilt head"""
    n, s = 220, 28
    t, a = np.linspace(0, 1, n), np.arange(s) / s * TAU
    T, A = np.meshgrid(t, a, indexing='ij')
    V = np.stack([.13 * np.cos(A), -1 + T * (h + 1), .13 * np.sin(A)], -1).reshape(-1, 3)
    i = (np.arange(n - 1)[:, None] * s + np.arange(s)[None]).reshape(-1)
    j = (np.arange(n - 1)[:, None] * s + (np.arange(s)[None] + 1) % s).reshape(-1)
    c = np.where((np.sin(A + T * (h + 1) * 2.6) > 0)[..., None], np.array(c0), np.array(c1)).reshape(-1, 3)
    c = np.where(V[:, 1:2] < .45, np.array((.035, .045, .025)), c)
    g = spun([(.15, 0), (.18, .05), (.15, .10), (.08, .14), (.17, .28), (.18, .36), (.10, .50), (.03, .62)], 10)
    return mesh('pole', [(V, np.stack([i, i + s, j + s, j], 1), M['paint'], {'col': c, 'smooth': True}), (g[0] + [0, h, 0], g[1], M['gold'], {'smooth': True})])


def edge(z):
    """how far from the middle the quay's edge runs"""
    return float(np.interp(-z, (48, 70, 86, 99.6, 101), (22, 21.4, 19.4, 15.4, 15.0)))


def build(art):
    stuffs(art)
    r = np.random.default_rng(1700)
    # the water throws back a little light and hides what stands in it
    s = 900.0
    w = bpy.data.objects.new('water', mesh('water', [(np.array([(-s, 0, s), (s, 0, s), (s, 0, -s), (-s, 0, -s)]), np.array([(0, 1, 2, 3)]), material('water', (.030, .045, .060), .3))]))
    w.location, w.is_holdout = (0, 0, BASE), True                  # the picture ends where the water begins
    bpy.context.scene.collection.objects.link(w)

    # the palaces that stand in the water, from the near ones on
    stand(grand(15.5, 'white', 21, 4, levels=(5.6, 5.4, 4.6, 1.3)), -1, -10.6)
    stand(house(12.0, 'ochre', 22, levels=(4.2, 4.0, 3.8, 2.6), terrace=True), -1, -24.6)
    stand(gothic(16.6, 'brickred', 23, 6, cloths=('gold2', None)), -1, -39.2)
    stand(gothic(13.6, 'ochre', 31, 5, levels=(4.9, 5.4, 4.6, 1.2), cloths=('red', None), b=1.2), 1, -9.6)
    stand(house(11.2, 'rose', 32, levels=(4.3, 4.1, 3.8, 2.6), shutters='shutter2', terrace=True), 1, -22.4)
    stand(grand(18.6, 'white', 33, 5, True, levels=(6.0, 6.0, 5.4, 1.5)), 1, -37.6)

    # the quays before the bridge, the houses set back on them
    zz = np.concatenate([np.linspace(-47.9, -99.5, 27), [-101, -118]])
    for q in (-1, 1):
        k = Kit(M)
        a = np.array([(q * edge(z), z) for z in zz])
        for y0, y1, off, stuff in ((-.8, .42, 0, 'weed'), (.42, 1.02, -.05, 'ashlar'), (1.02, 1.20, .10, 'stone')):
            V = np.concatenate([np.stack([a[:, 0] - q * off, np.full(len(a), y), a[:, 1]], 1) for y in (y0, y1)])
            i = np.arange(len(a) - 1)
            F = np.stack([i, i + 1, len(a) + i + 1, len(a) + i], 1)
            k.shape(stuff, V, F, smooth=False, uv=np.stack([-V[F].reshape(-1, 3)[:, 2], V[F].reshape(-1, 3)[:, 1]], 1))
        for x0, x1, y, stuff in ((-.10, .55, 1.20, 'stone'), (.55, 20, 1.17, 'pave')):
            V = np.concatenate([np.stack([a[:, 0] + q * x, np.full(len(a), y), a[:, 1]], 1) for x in (x0, x1)])
            F = np.stack([i, i + 1, len(a) + i + 1, len(a) + i], 1)
            k.shape('rustic' if stuff == 'pave' else stuff, V, F, smooth=False, uv=V[F].reshape(-1, 3)[:, [0, 2]])
        for z in (-60, -78):                                       # steps down to the boats
            for j in range(5):
                k.add('stone', (min(q * (edge(z) - .35 * j), q * (edge(z) + 1)), max(q * (edge(z) - .35 * j), q * (edge(z) + 1)), -.8, 1.0 - j * .22, z - 2.2, z + 2.2))
        put(k.mesh('quay'), 0, 0, 0)
    rows = {-1: (('rose', 10.6, 41, (4.3, 3.7, 3.4, 2.4), 3), ('cream', 11.4, 42, (4.5, 3.9, 3.7, 3.4, 2.3), 4), ('sienna', 9.6, 43, (4.2, 3.6, 3.4, 2.4), 0), ('ochre', 12.2, 44, (4.5, 3.8, 3.6, 2.6), 3), ('rose', 9.4, 45, (4.3, 3.6, 3.4, 2.3), 0)),
            1: (('sienna', 11.0, 51, (4.4, 3.8, 3.5, 2.4), 3), ('ochre', 10.2, 52, (4.3, 3.6, 3.4, 2.5), 0), ('cream', 11.6, 53, (4.6, 4.0, 3.7, 3.3, 2.3), 4), ('brickred', 10.8, 54, (4.3, 3.7, 3.5, 2.5), 3), ('cream', 9.6, 55, (4.2, 3.6, 3.4, 2.3), 0))}
    for q in (-1, 1):
        z = -48.4
        for wall, wide, seed, lv, mid in rows[q]:
            s = house(wide, wall, seed, lv, quay=True, mid=mid, shutters='shutter' if seed % 3 else 'shutter2', terrace=seed in (44, 52), lit=.62)
            s.body()
            put(s.k.mesh('house'), q * 29.4, 1.15, z - wide / 2, -q * math.pi / 2)
            for j, x in enumerate(np.arange(-wide / 2 + 1.7, wide / 2 - 1.2, 3.4)):     # striped awnings over the shops
                n = 14
                u, v = np.meshgrid(np.linspace(-1.45, 1.45, n + 1), np.linspace(0, 1, 6))
                V = np.stack([u, 3.45 - 1.05 * v + .18 * np.sin(v * math.pi), .05 + 2.1 * v], -1)
                V = np.concatenate([V, np.stack([u[:1], 2.4 - .30 + .10 * np.abs(np.sin(np.linspace(0, n / 2, n + 1) * math.pi))[None], np.full((1, n + 1), 2.16)], -1)])
                c0 = ((.55, .05, .05), (.06, .16, .34), (.10, .28, .16), (.60, .36, .08))[(j + seed) % 4]
                P, F, C = [], [], []
                for e in range(n):
                    o = len(P)
                    for t in range(7):
                        P += [V[t, e], V[t, e + 1]]
                        C += [c0 if e % 2 else (.66, .60, .50)] * 2
                    F += [(o + 2 * t, o + 2 * t + 1, o + 2 * t + 3, o + 2 * t + 2) for t in range(6)]
                me = mesh('awning', [(np.array(P), np.array(F), M['paint'], {'col': np.array(C)})])
                put(me, q * 29.35, 1.15, z - wide / 2 + (q * x), -q * math.pi / 2)
            z -= wide + .1

    top, FZ = rialto(-112.0)
    zb = -112.0 + FZ
    # the town behind and beside the bridge
    back = ((-31, -104, 13, 'ochre', 61, (4.4, 3.8, 3.6, 3.2, 2.2), 3), (31, -105, 13, 'white', 62, (4.8, 4.4, 4.0, 3.4, 2.2), 4), (-22, -131, 13, 'cream', 63, (5.0, 4.6, 4.2, 3.4), 3), (22.5, -132, 14, 'rose', 64, (5.0, 4.8, 4.4, 3.4), 4), (-36, -128, 14, 'sienna', 65, (5, 5, 4.6, 4.0, 2.4), 0), (37, -129, 14, 'ochre', 66, (5, 4.8, 4.4, 3.8, 2.4), 0),
            (-10, -238, 16, 'rose', 67, (4.0, 3.4, 2.4), 4), (5.9, -238.5, 16, 'cream', 68, (4.2, 3.6, 2.2), 4), (22, -236, 15, 'sienna', 69, (4.4, 3.8, 3.6), 3), (-26, -234, 16, 'ochre', 70, (4.6, 4.0, 3.6), 3), (-52, -140, 16, 'cream', 71, (6, 5, 4.6, 4, 2.4), 0), (54, -142, 16, 'sienna', 72, (6, 5, 4.6, 4.2, 2.4), 0))
    for x, z, wide, wall, seed, lv, mid in back:
        s = house(wide, wall, seed, lv, mid=mid, lit=.5, gate=False)
        s.body(16)
        put(s.k.mesh('behind'), x, .6, z, 0)
        if abs(x) > 15 and z > -150:                               # the side one sees from the water
            s = house(16.0, wall, seed + 100, lv, mid=0, lit=.6, gate=False)
            put(s.k.mesh('flank'), x - math.copysign(wide / 2 + .02, x), .6, z - 8.0, -math.copysign(math.pi / 2, x))
    for q in (-1, 1):                                              # the canal goes on behind the bridge
        z = -140.0
        for j in range(6):
            wide = 14.0
            s = house(wide, ('ochre', 'rose', 'cream', 'sienna')[(j + (q > 0) * 2) % 4], 80 + j + 10 * (q > 0), (5, 4.6, 4.2, 2.8), mid=4, lit=.5)
            s.body(10)
            put(s.k.mesh('behind'), q * 19.0, 0, z - wide / 2, -q * math.pi / 2)
            z -= wide + .1
    tower(-60, -190, 8.4, 50, 'spire')
    tower(46, -205, 6.6, 44, 'onion', .2)
    tower(-104, -250, 11.0, 68, 'plain', .15)
    tower(150, -420, 12.0, 98.6, 'spire', .1)
    tower(-52, -440, 8, 72, 'spire', .3)
    dome(72, -188, 9.5, 19)
    dome(-86, -330, 12, 24)

    # lamps on the quays, on the bridge, on the poles
    lamp = Kit(M).add('iron', (-.16, .16, 0, .5, -.16, .16))
    lamp.shape('iron', *tube([(0, .4, 0), (0, 1.8, 0), (0, 3.2, 0)], [.07, .05, .045], 8)).shape('iron', *spun([(.05, 3.2), (.16, 3.26), (.05, 3.3)], 8)).shape('light', *spun([(.10, 3.30), (.20, 3.72), (.18, 3.76)], 6)).shape('iron', *spun([(.24, 3.76), (.12, 3.92), (.05, 4.0), (.06, 4.08), (.01, 4.2)], 6))
    P = [(q * (edge(z) + 1.1), 1.17, z) for z in np.arange(-52.5, -99, -9.2) for q in (-1, 1)]
    many(lamp.mesh('lamp'), P, 0.0)

    # who is out tonight
    P = [(q * (edge(z) + r.uniform(1.6, 5.8)), 1.17, z) for z in -48 - 51 * r.random(74) for q in (-1, 1)]
    people(P, r.random(len(P)) * TAU, 1)
    X = r.uniform(-24, 24, 44)
    P = [(x, top(x) - .1, zb - .75 - r.random() * .4) for x in X]
    people(P, r.normal(0, .5, len(P)), 2, 1.04)
    P = [(-22 + .55, 5.35, z) for z in (-36.2, -37.3, -40.6, -41.4)] + [(22 - .24, 6.05, z) for z in (-31, -31.9, -37.2, -38.2, -45.6)] + [(22 - .24, 12.05, z) for z in (-34.0, -41.5)] + [(-22 + .32, 11.35, -38.6)] + [(-22 + .24, 8.25, z) for z in (-24.0, -25)] + [(22 - .24, 4.35, z) for z in (-22.0, -22.9)]
    people(P, [math.pi / 2 if p[0] < 0 else -math.pi / 2 for p in P], 3)

    # stalls on the quay: fruit, masks, cloth
    for q, z, c0 in ((-1, -56, (.55, .05, .05)), (-1, -68, (.08, .22, .38)), (-1, -83, (.60, .36, .08)), (1, -52, (.10, .28, .16)), (1, -66, (.55, .05, .05)), (1, -84, (.45, .10, .28))):
        k = Kit(M).add('wood', *[(a - .05, a + .05, 0, 2.5, b - .05, b + .05) for a in (-1.5, 1.5) for b in (-.9, .9)], (-1.5, 1.5, .78, .88, -.8, .8), (-1.45, 1.45, .3, .8, .72, .78))
        P, F, C = [], [], []
        for e in range(12):
            x0, x1 = -1.75 + e * 3.5 / 12, -1.75 + (e + 1) * 3.5 / 12
            for sg in (-1, 1):
                o = len(P)
                P += [(x0, 3.15, 0), (x1, 3.15, 0), (x1, 2.45, sg * 1.25), (x0, 2.45, sg * 1.25), (x1, 2.20, sg * 1.27), (x0, 2.20, sg * 1.27)]
                C += [c0 if e % 2 else (.66, .60, .50)] * 6
                F += [(o, o + 1, o + 2, o + 3), (o + 3, o + 2, o + 4, o + 5)]
        k.shape('paint', np.array(P), np.array(F), col=np.array(C), smooth=False)
        V, F = spun([(.01, -.09), (.08, -.05), (.10, 0), (.08, .05), (.01, .09)], 8)
        for j, m in enumerate(('bloom', 'gold2', 'leaf', 'ochre')):
            n = 60
            a, b, d = r.uniform(-.32, .32, n), r.uniform(-.55, .55, n), r.random(n)
            k.shape(m, *repeat(V, F, np.stack([-1.05 + j * .70 + a, .94 + .30 * d * (1 - np.abs(a) / .4) * (1 - np.abs(b) / .7), b], 1), .9))
        k.shape('light', *(lambda v: (v[0] + [0, 2.1, .4], v[1]))(spun([(.02, 0), (.10, .05), (.13, .28), (.02, .34)], 8)))
        put(k.mesh('stall'), q * (edge(z) + 3.0), 1.17, z, -q * math.pi / 2 + .1)

    # boats at rest, posts to tie them to
    g = [boat(True), boat(False)]
    for q in (-1, 1):
        for z in np.arange(-53, -96, -4.3):
            if abs(z + 60) < 2.6 or abs(z + 78) < 2.6 or r.random() < .16:
                continue
            put(g[int(r.random() < .55)], q * (edge(z) - 5.9), 0, z, -q * (math.pi / 2 - .16 + r.normal(0, .05)) + (math.pi if r.random() < .25 else 0))
        for z in (-15, -27, -43):
            put(g[z % 2], q * 19.9, 0, z + q * 1.5, r.normal(0, .04))
    A = [striped((.60, .56, .48), (.05, .12, .42), 3.4), striped((.62, .36, .08), (.50, .03, .04), 3.6), striped((.60, .56, .48), (.50, .03, .04), 3.3)]
    for q in (-1, 1):
        for j, (zc, c) in enumerate(((-10, 0), (-24, 2), (-38.5, 1))):
            for dz in (-5.2, -3.6, 3.4, 5.0):
                put(A[(c + (q > 0)) % 3], q * (18.4 + r.uniform(-.3, .5)), 0, zc + dz + r.uniform(-.3, .3), 0, r.uniform(.92, 1.08), (r.normal(0, .035), r.normal(0, .035)))
        plain = mesh('stake', [(*tube([(0, -1, 0), (.03, 1.5, .02), (0, 3.0, 0)], [.13, .12, .10], 9), M['wood'], {'smooth': True})])
        for z in np.arange(-51, -97, -3.1):
            put(plain, q * (edge(z) - 7.2 + r.uniform(-.4, .4)), 0, z + 1.5, 0, r.uniform(.85, 1.1), (r.normal(0, .05), r.normal(0, .05)))
        for z in (-14, -28, -45, -57, -72, -88):                  # lanterns on some of them
            V, F = spun([(.02, 0), (.12, .05), (.16, .34), (.02, .42)], 6)
            put(mesh('glow', [(V, F, M['light'])]), q * (18.0 if z > -50 else edge(z) - 7.0), 3.4, z)


def main(out, sky, samples, scale, layers, art):
    W.begin('venice', EYE, SUN, haze=(4600, (.34, .26, .42), (1.05, .52, .40)))
    build(art)
    W.light(np.load(os.path.join(sky, 'sky.npy')) * 4.4, 1.3, (1.25, .60, .48), .5, 8.0)
    s = bpy.data.lights.new('glow', 'SUN')                          # the same evening light from the other side, for the left bank
    s.energy, s.color, s.angle = 1.0 * math.pi, (1.1, .60, .55), 1.0
    o = bpy.data.objects.new('glow', s)
    o.rotation_euler = Vector((.62, .72, .30)).to_track_quat('Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)
    os.makedirs(out, exist_ok=True)
    for l in layers:
        W.render(out, l, samples, scale)


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], int(a[2]), float(a[3]), a[4].split(','), a[5])
