"""The Forbidden City on a clear evening about 1420: the Hall of Supreme Harmony on its three marble terraces, seen across
the great court from the gate that faces it:
    /opt/bv/bin/python rooms/ming/far.py OUT SKY SAMPLES SCALE LAYERS ART     ART holds what pictures.js drew
Layers (far.json): front, the hall with the galleries on both sides and the hill behind; court, the paving down to the
foot of our own stairs; side, the gallery and its tall pavilion in the west, before the sunset.
All is told in metres from the table, the court's ground at 0."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'))
import folk
import vista as W
from vista import look, BIG, FINE, material, mesh, slabs, tube, heap, spun, f32, Kit

U, BASE, EYE = 5.6, -23.6, (0.0, 5.5, 0.0)                # units a metre, the court's ground, where it is painted from
SUN = (-math.sin(math.radians(56)) * .978, .208, math.cos(math.radians(56)) * .978)      # low in the south-west: it strikes the fronts aslant
HALL, TOP = -205.0, 8.13                                  # the hall's middle, the height of its terraces


def put(me, x, y, z, turn=0.0, size=1.0, layer='both'):
    return W.put(me, (x * U, BASE + y * U, z * U), turn, size * U, layer=layer)


def many(me, P, turn, size=1.0, tint=(1, 1, 1), layer='both'):
    P = np.asarray(P, float).reshape(-1, 3)
    return W.scatter(me, P * U + [0, BASE, 0], turn, np.asarray(size) * U, tint, layer)


# ---- roofs ------------------------------------------------------------------------------------------------------------
def slope(k, X, Z, Xt, Zt, y0, H, way, stuff='tile', sag=.42, lift=1.15, rib=.34, rows=15, reach=9.0):
    """one side of a roof of glazed tiles: X half as wide at the eaves, Z how far they stand out; Xt, Zt the same at its
    head, H higher. The tiles run straight up it, the corners rise. way: 0 front, 1 right, 2 back, 3 left"""
    n = int(round(2 * X / rib))
    o = np.array((-.5, -.27, -.17, 0, .17, .27))                                 # a round tile and the hollow beside it
    x = (np.concatenate([(i + o) * (2 * X / n) for i in range(n)] + [[n * 2 * X / n - X / n]]) - X + X / n).clip(-X, X)
    up = np.concatenate([np.tile(np.array((0, .02, .085, .13, .085, .02)) * rib / .34, n), [0]])
    far = np.where(np.abs(x) <= Xt, 1.0, (X - np.abs(x)) / max(X - Xt, 1e-6))
    t = np.linspace(0, 1, rows + 1)[:, None] * far[None]
    s = np.clip((np.abs(x) - (X - reach)) / reach, 0, 1)[None]
    y = y0 + H * ((1 - sag) * t + sag * t * t) + lift * s ** 2.3 * (1 - t) ** 1.4 + up[None]
    z = Z + (Zt - Z) * t + .35 * s ** 3 * (1 - t) ** 2
    V = np.stack([np.broadcast_to(x[None], y.shape), y, z], -1)
    low = V[0].copy()
    low[:, 1] -= .16 + .5 * up                                                    # the tiles' ends hang over the edge
    V = np.concatenate([low[None], V])
    m, r = len(x), rows + 2
    i = (np.arange(r - 1)[:, None] * m + np.arange(m - 1)[None]).reshape(-1)
    F = np.stack([i, i + 1, i + m + 1, i + m], 1)
    c, d = ((1, 0), (0, 1), (-1, 0), (0, -1))[way]
    V = V.reshape(-1, 3)
    V = np.stack([V[:, 0] * c + V[:, 2] * d, V[:, 1], V[:, 2] * c - V[:, 0] * d], 1)
    k.shape(stuff, V, F)


def eaves(k, X, Z, y0, wall, way, lift=1.15, reach=9.0, step=.42):
    """what is under the edge of that roof: the boarding and two rows of rafters with painted ends"""
    c, d = ((1, 0), (0, 1), (-1, 0), (0, -1))[way]
    x = np.linspace(-X + .2, X - .2, 41)
    s = lift * np.clip((np.abs(x) - (X - reach)) / reach, 0, 1) ** 2.3
    V = np.concatenate([np.stack([x, y0 - .22 + s, 0 * x + Z - .1], 1), np.stack([x * (X - wall) / X, 0 * x + y0 + .35, 0 * x + Z - wall], 1)])
    i = np.arange(len(x) - 1)
    turn = lambda V: np.stack([V[:, 0] * c + V[:, 2] * d, V[:, 1], V[:, 2] * c - V[:, 0] * d], 1)
    k.shape('under', turn(V), np.stack([i, i + len(x), i + len(x) + 1, i + 1], 1), smooth=False)
    x = np.arange(-X + .35, X - .3, step)
    s = lift * np.clip((np.abs(x) - (X - reach)) / reach, 0, 1) ** 2.3
    for q, (z1, dy, stuff, end) in enumerate(((Z - .06, -.30, 'green', 'gold'), (Z - .95, -.36, 'green', 'blue'))):
        B = [(a - .08, a + .08, y0 + dy + b - .08, y0 + dy + b + .08, z1 - 1.0, z1) for a, b in zip(x, s * (1 if q == 0 else .72))]
        v, f, _ = slabs(B)
        k.shape(stuff, turn(v), f, smooth=False)
        v, f, _ = slabs([(a + .025, b - .025, e + .025, g - .025, h, h + .02) for a, b, e, g, _, h in B])
        k.shape(end, turn(v), f, smooth=False)


def ridge(k, P, r=.30, stuff='tile2', beasts=0):
    """a ridge along the points P, with its little beasts from the lower end"""
    v, f = tube(P, r, 8)
    k.shape(stuff, v * 1, f)
    P = np.asarray(P, float)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    for j in range(beasts):
        a = .5 + j * .85 + (1.1 if j == beasts - 1 else 0)
        p = np.array([np.interp(a, s, P[:, c]) for c in range(3)])
        h = .62 if j < beasts - 1 else 1.05
        v, f = spun([(.10, 0), (.16, .12), (.13, .34), (.09, .50), (.15, .62), (.12, .82), (.02, 1.0)], 7)
        k.shape(stuff, v * [h, h, h] + p + [0, r * .7, 0], f)


def tail(k, x, y, z, h, way):
    """the dragon that bites the end of the main ridge, its tail curled up"""
    P = np.array([(0, 0), (-.05, .30), (.02, .62), (.20, .86), (.42, .96), (.58, .86), (.56, .68), (.42, .64)]) * h
    v, f = tube(np.stack([x - way * P[:, 0], y + P[:, 1], np.full(len(P), z)], 1), np.array((.30, .30, .25, .19, .15, .11, .07, .03)) * h, 10)
    v[:, 2] = z + (v[:, 2] - z) * .62
    k.shape('tile2', v, f)
    v, f = spun([(.02, -.10), (.24, 0), (.26, .18), (.14, .34), (.02, .40)], 10)
    k.shape('tile2', v * h * [1, 1, .7] + [x - way * h * .16, y, z], f)
    k.add('tile2', *[(min(x + way * a * h, x + way * (a + .10) * h), max(x + way * a * h, x + way * (a + .10) * h), y + b * h, y + (b + .22) * h, z - .09 * h, z + .09 * h) for a, b in ((.22, .12), (.20, .42), (.08, .66))])


# ---- halls -----------------------------------------------------------------------------------------------------------
def bracket(M, s=1.0):
    """one set of the carved arms that carry the eaves, stepping out to +z, 1 wide"""
    k = Kit(M)
    k.add('green', (-.14, .14, 0, .20, -.14, .14))
    for j, (y, z, w, stuff) in enumerate(((.20, 0, .34, 'blue'), (.50, .28, .42, 'green'), (.80, .56, .46, 'blue'))):
        k.add(stuff, (-w, w, y, y + .17, z - .08, z + .08), (-.08, .08, y, y + .17, z - .28, z + .34))
        for x in (-w + .07, 0, w - .07):
            k.add('green' if stuff == 'blue' else 'blue', (x - .085, x + .085, y + .17, y + .30, z - .09, z + .09))
        k.add('gold', (-w, w, y + .145, y + .17, z + .08, z + .092))
    return k.mesh('bracket')


def columns(k, P, r, h, foot=.0):
    parts = [(np.array(v) + [x, foot, z], f) for x, z in P for v, f in [W.shaft(r, r * .93, h, 18, 0, 3)]]
    v, f = heap(parts)
    k.shape('red', v, f)
    v, f = heap([(np.array(v) + [x, foot, z], f) for x, z in P for v, f in [spun([(r * 1.75, 0), (r * 1.75, .10), (r * 1.35, .26), (r * 1.05, .30)], 18)]])
    k.shape('marble', v, f)


def band(k, x0, x1, y, h, z, bays, way=0, depth=None):
    """a painted beam: one field of dragons a bay"""
    r0, r1 = 1 - 607 / 2048, 1 - 353 / 2048
    c, d = ((1, 0), (0, 1), (-1, 0), (0, -1))[way]
    for a, b in zip(bays[:-1], bays[1:]):
        n = max(1, round((b - a) / (4.0 * h)))
        V = np.array([(a, y, z), (b, y, z), (b, y + h, z), (a, y + h, z)], f32)
        V = np.stack([V[:, 0] * c + V[:, 2] * d, V[:, 1], V[:, 2] * c - V[:, 0] * d], 1)
        k.shape('beam', V, np.array([(0, 1, 2, 3)]), smooth=False, uv=np.array([(0, r0), (n * .5, r0), (n * .5, r1), (0, r1)]))


def doors(k, a, b, y, h, z, stuff='bay'):
    """a bay filled with latticed doors, as drawn"""
    V = np.array([(a, y, z), (b, y, z), (b, y + h, z), (a, y + h, z)], f32)
    k.shape(stuff, V, np.array([(0, 1, 2, 3)]), smooth=False, uv=np.array([(0, 0), (1, 0), (1, 1), (0, 1)]))


def hall(M, xs, D, c=7.9, inset=3.5, low=(4.2, 9.0, 4.1), up=(4.1, 15.2, 8.9), porch=3.6, beasts=9, beam=1.05, plinth=.35):
    """a great hall of the first rank: columns at xs along the front, half as deep as D; low, up: how far each roof stands
    out over its wall, how high its edge is, how much it rises"""
    k, X, B = Kit(M), xs[-1], []
    k.add('marble', (-X - 1.6, X + 1.6, 0, plinth, -D - 1.6, D + 1.6))
    columns(k, [(x, z) for x in xs for z in (D, D - porch)] + [(q * X, z) for q in (-1, 1) for z in np.linspace(-D, D - porch, 5)[:-1]], .46, c, plinth)
    k.add('redwall', (-X + .2, X - .2, plinth, c + 1.6, -D + .4, D - porch - .5), (-X - .15, -X + .5, plinth, c - beam, -D, D - porch), (X - .5, X + .15, plinth, c - beam, -D, D - porch))
    for a, b in zip(xs[:-1], xs[1:]):
        doors(k, a + .30, b - .30, plinth, c - beam - plinth, D - porch - .1)
    for w, half, dep in ((0, X, D), (1, D, X), (2, X, D), (3, D, X)):
        bays = xs if w in (0, 2) else list(np.linspace(-D, D, 6))
        band(k, -half, half, c - beam + plinth, beam, dep + .30, bays, w)
        q = ((1, 0), (0, 1), (-1, 0), (0, -1))[w]
        v, f, _ = slabs([(-half - .3, half + .3, c - beam + plinth, c + plinth, dep - .3, dep + .28), (-half - .3, half + .3, c + plinth, c + plinth + .16, dep - .34, dep + .42), (-half - .3, half + .3, c + plinth + .16, low[1] + .25, dep - .3, dep - .1)])
        k.shape('redwall', np.stack([v[:, 0] * q[0] + v[:, 2] * q[1], v[:, 1], v[:, 2] * q[0] - v[:, 0] * q[1]], 1), f, smooth=False)
        n = max(2, round(2 * half / .98))
        for x in np.linspace(-half, half, n + 1):
            B.append((x * q[0] + (dep + .10) * q[1], c + plinth + .16, (dep + .10) * q[0] - x * q[1], w))
    Xu, Zu = X - inset, D - inset                                               # the upper body
    o, y0, h = low
    for w, (A, C, a, b) in enumerate(((X + o, D + o, Xu, Zu + .2), (D + o, X + o, Zu, Xu + .2)) * 2):
        slope(k, A, C, a, b, y0, h, w, sag=.30, rows=9)
        eaves(k, A, C, y0, o, w)
    for q in (-1, 1):
        for r in (-1, 1):
            t = np.linspace(-.02, .985, 14)
            P = [(q * (X + o + (Xu - X - o) * a), y0 + h * (.70 * max(a, 0) + .30 * a * a) + 1.15 * (1 - max(a, 0)) ** 3.7 + .16, r * (D + o + (Zu - D - o) * a)) for a in t]
            ridge(k, P, .26, beasts=beasts)
    top = y0 + h
    k.add('tile2', *[(-Xu - .35, Xu + .35, top - .25, top + .45, z - .3, z + .3) for z in (Zu + .25, -Zu - .25)], *[(x - .3, x + .3, top - .25, top + .45, -Zu - .3, Zu + .3) for x in (Xu + .25, -Xu - .25)])
    o, y0, h = up
    k.add('redwall', (-Xu, Xu, top - 1, y0 + .6, -Zu, Zu))
    for w, half, dep in ((0, Xu, Zu), (1, Zu, Xu), (2, Xu, Zu), (3, Zu, Xu)):
        bays = [x for x in xs if abs(x) < Xu - .6] if w in (0, 2) else []
        band(k, -half, half, top + .50, beam * .95, dep + .10, [-half, *bays, half] if bays else list(np.linspace(-half, half, 5)), w)
        q = ((1, 0), (0, 1), (-1, 0), (0, -1))[w]
        n = max(2, round(2 * half / .98))
        for x in np.linspace(-half, half, n + 1):
            B.append((x * q[0] + (dep + .06) * q[1], top + .50 + beam, (dep + .06) * q[0] - x * q[1], w))
    R = Xu + o - (Zu + o) + 2.0
    for w, (A, C, a) in enumerate(((Xu + o, Zu + o, R), (Zu + o, Xu + o, .01)) * 2):
        slope(k, A, C, a, 0 if w in (0, 2) else R, y0, h, w, rows=18)
        eaves(k, A, C, y0, o, w)
    for q in (-1, 1):
        for r in (-1, 1):
            t = np.linspace(-.02, .99, 22)
            P = [(q * (Xu + o + (R - Xu - o) * a), y0 + h * (.58 * max(a, 0) + .42 * a * a) + 1.15 * (1 - max(a, 0)) ** 3.7 + .18, r * (Zu + o) * (1 - a)) for a in t]
            ridge(k, P, .30, beasts=beasts)
    y = y0 + h
    k.add('tile2', (-R, R, y - .5, y + .10, -.42, .42), (-R, R, y + .10, y + .95, -.26, .26), (-R, R, y + .95, y + 1.25, -.40, .40), (-R, R, y + .45, y + .60, -.33, .33))
    for q in (-1, 1):
        tail(k, q * (R - .1), y - .1, 0, 3.3, q)
    return k.mesh('hall'), B


def gallery(M, L, D=6.0, h=4.6, base=1.4, rise=4.4, bay=4.7, art='bay'):
    """a long low building that closes a court, looking to +z"""
    k = Kit(M)
    n = max(1, round(2 * L / bay))
    xs = np.linspace(-L, L, n + 1)
    k.add('marble', (-L - 1, L + 1, 0, base, -D, D + 1.4)).add('redwall', (-L, L, base, base + h + 1.2, -D + .4, D - 1.2))
    columns(k, [(x, D) for x in xs], .26, h, base)
    for a, b in zip(xs[:-1], xs[1:]):
        doors(k, a + .2, b - .2, base, h - .7, D - 1.15, art)
    band(k, -L, L, base + h - .7, .72, D + .14, list(xs[::2]) if n % 2 == 0 else list(xs))
    k.add('redwall', (-L, L, base + h - .7, base + h, D - .16, D + .12)).add('green', (-L, L, base + h, base + h + .75, D - .1, D + .15), *[(x - .10, x + .10, base + h + .1, base + h + .72, D + .1, D + .7) for x in np.arange(-L + .4, L, .80)])
    for w in (0, 2):
        slope(k, L + 1.4, D + 1.8, L + 1.4, 0, base + h + .75, rise, w, rows=8, lift=0, rib=.36)
    eaves(k, L + 1.4, D + 1.8, base + h + .75, 1.8, 0, lift=0, step=.5)
    y = base + h + .75 + rise
    k.add('tile2', (-L - 1.4, L + 1.4, y - .3, y + .55, -.24, .24), (-L - 1.4, L + 1.4, y + .45, y + .62, -.33, .33))
    for q in (-1, 1):
        k.shape('redwall', np.array([(q * (L + 1.0), base, -D), (q * (L + 1.0), base, D), (q * (L + 1.0), base + h + .75, D), (q * (L + 1.0), y, 0), (q * (L + 1.0), base + h + .75, -D)], f32), np.array([(0, 1, 2, 4), (4, 2, 3, 3)]), smooth=False)
        tail(k, q * (L + 1.2), y - .1, 0, 1.7, q)
        for r in (-1, 1):
            t = np.linspace(0, 1, 10)
            ridge(k, [(q * (L + 1.3), base + h + .85 + rise * (.58 * a + .42 * a * a), r * (D + 1.8) * (1 - a)) for a in t], .20, beasts=4)
    return k.mesh('gallery')


# ---- marble -----------------------------------------------------------------------------------------------------------
def tier(k, x0, x1, z0, z1, y, h=2.71):
    """one step of a terrace: the mouldings of a throne's foot"""
    for a, b, o in ((0, .30, .26), (.30, .52, .14), (.52, .74, .20), (.74, 1.70, 0), (1.70, 1.92, .16), (1.92, 2.18, .24), (2.18, h - .02, .38)):
        k.add('marble', (x0 - o, x1 + o, y + a, y + b, z0 - o, z1 + o))
    k.add('paving', (x0, x1, y + h - .03, y + h, z0, z1))


def rail(k, posts, spouts, x0, z0, x1, z1, y, gaps=()):
    """a balustrade from one point to another along an axis: gaps: stretches left open for stairs"""
    L = math.hypot(x1 - x0, z1 - z0)
    n = max(1, round(L / 1.55))
    along = x1 != x0
    turn = (0 if along else math.pi / 2)
    out = (0, 1) if along else (math.copysign(1, x0), 0)
    P = [(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n) for i in range(n + 1)]
    free = lambda p: any(g[0] < p[0] < g[1] for g in gaps) if along else False
    for i, p in enumerate(P):
        if free(p):
            continue
        posts.append((p[0], y, p[1]))
        spouts.append((p[0] + out[0] * .55, y - .32, p[1] + out[1] * .55, 0 if out[1] else math.copysign(math.pi / 2, out[0])))
        if i < n and not free(P[i + 1]):
            a, b = p, P[i + 1]
            B = lambda lo, hi, t: (min(a[0], b[0]) - (0 if along else t), max(a[0], b[0]) + (0 if along else t), lo, hi, min(a[1], b[1]) - (t if along else 0), max(a[1], b[1]) + (t if along else 0))
            k.add('marble', B(y, y + .52, .065), B(y + .72, y + .86, .085))
            m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            k.add('marble', *[(m[0] - .09 + (q if along else 0), m[0] + .09 + (q if along else 0), y + .52, y + .72, m[1] - .09 + (0 if along else q), m[1] + .09 + (0 if along else q)) for q in (-.42, 0, .42)])
    return turn


def stairs(k, posts, x, w, z, y, h=2.71, run=4.6, n=17, ramp=0.0):
    """a flight going down to +z from the edge at z, its foot at y; ramp: half the width of the carved slab in its middle"""
    for i in range(n):
        a, b = z + run * i / n, z + run * (i + 1) / n
        k.add('step', (x - w, x + w, y - .3, y + h * (1 - (i + 1) / n), a, b)).add('riser', (x - w, x + w, y + h * (1 - (i + 1) / n) - .10, y + h * (1 - (i + 1) / n) - .045, b, b + .012))
    for q in (-w, w) + ((-ramp, ramp) if ramp else ()):
        V = [(x + q - .16, 0, 0), (x + q + .16, 0, 0)]
        P = np.array([(V[j][0], y + h * (1 - t) + d, z + run * t) for t in (0, 1) for j in (0, 1) for d in (-.2, .82 if abs(q) == w else .20)], f32)
        k.shape('marble', P, np.array([(0, 1, 5, 4), (2, 6, 7, 3), (1, 3, 7, 5), (4, 5, 7, 6)]), smooth=False)
        if abs(q) == w:
            posts += [(x + q, y + h * (1 - t), z + run * t) for t in (.33, .67, 1.0)]
    if ramp:
        P = np.array([(x - ramp, y + h + .06, z), (x + ramp, y + h + .06, z), (x + ramp, y + .06, z + run), (x - ramp, y + .06, z + run)], f32)
        k.shape('carved', P, np.array([(0, 3, 2, 1)]), smooth=False)


def build(ART):
    m = lambda n, c, r=.8, **o: material(n, c, r, **o)
    pic = lambda n, r=.5, **o: material(n, None, r, picture=f'{ART}/{n}.png', **o)
    M = {
        'tile': m('tile', (.80, .44, .055), .24, noise=.10, scale=1.1, vary=.0), 'tile2': m('tile2', (.72, .35, .035), .26, noise=.08, scale=1.6),
        'red': m('red', (.40, .030, .016), .34, noise=.05, scale=.8), 'redwall': m('redwall', (.36, .034, .020), .7, noise=.09, scale=.5), 'under': m('under', (.10, .030, .020), .8),
        'green': m('green', (.030, .20, .13), .5), 'blue': m('blue', (.030, .10, .34), .5), 'gold': m('gold', (.95, .62, .20), .28, metal=1),
        'beam': material('beam', None, .45, picture=f'{ART}/art.png'), 'banner': material('banner', None, .6, picture=f'{ART}/art.png', thin=.2), 'bay': pic('bay', .45, lit=.9), 'bay0': material('bay0', None, .5, picture=f'{ART}/bay.png', lit=.35),
        'marble': m('marble', (.74, .72, .67), .55, noise=.06, scale=.6), 'step': m('step', (.70, .68, .63), .6, noise=.05), 'riser': m('riser', (.20, .185, .17), .8), 'carved': m('carved', (.72, .70, .65), .5, noise=.30, scale=2.6, bump=.35),
        'paving': m('paving', (.42, .39, .34), .75, noise=.08), 'brick': material('brick', None, .82, noise=.12, scale=1.4, courses=(1.6, 3.2)), 'way': m('way', (.50, .47, .41), .6, noise=.10, scale=.5, courses=(1.1, 1.9)),
        'bronze': m('bronze', (.30, .19, .075), .38, metal=.85, noise=.10), 'leaf': W.painted(material('leaf', None, .75, thin=.12)), 'bark': m('bark', (.10, .07, .05), .9), 'hill': material('hill', None, .95, noise=.25, scale=.02),
        'cloth': W.painted(material('cloth', None, .7, thin=.25)), 'skin': m('skin', (.42, .25, .16), .6), 'black': m('black', (.02, .018, .018), .6), 'pole': m('pole', (.42, .05, .03), .4), 'core': m('core', (.02, .03, .015), .95),
    }
    dougong = bracket(M)

    def raised(me, B, x, y, z, turn=0.0, size=1.0):
        put(me, x, y, z, turn, size)
        B = np.array(B)
        c, s = math.cos(turn), math.sin(turn)
        P = np.stack([x + (B[:, 0] * c + B[:, 2] * s) * size, y + B[:, 1] * size, z + (-B[:, 0] * s + B[:, 2] * c) * size], 1)
        many(dougong, P, B[:, 3] * math.pi / 2 + turn, size)

    # the hall on its three terraces
    half = [4.22, 9.78, 15.34, 20.90, 26.46, 30.07]
    xs = [-x for x in half[::-1]] + half
    raised(*hall(M, xs, 18.5), 0, TOP, HALL)
    k, posts, spouts = Kit(M), [], []
    zm, zp, back = HALL + 18.5 + 12.6, HALL + 18.5 + 45.0, HALL - 40.0
    for i in range(3):
        y, a, b = i * 2.71, 66 - 2.9 * i, 34 - 2.9 * i
        m0, p0 = zm - 2.9 * i, zp - 5.4 * i
        tier(k, -a, a, back, m0, y)
        tier(k, -b, b, m0 - 1, p0, y)
        y += 2.71
        gaps = ((-6.75, 6.75), (-b + 3.4, -b + 7.0), (b - 7.0, b - 3.4))
        rail(k, posts, spouts, -b, p0, b, p0, y, gaps)
        for q in (-1, 1):
            rail(k, posts, spouts, q * b, m0, q * b, p0, y)
            rail(k, posts, spouts, q * b, m0, q * a, m0, y, ((44, 47.4), (-47.4, -44)))
            rail(k, posts, spouts, q * a, m0 - 60, q * a, m0, y)
        stairs(k, posts, 0, 3.3, p0, y - 2.71, ramp=1.55)
        for x in (-5.06, 5.06, -b + 5.2, b - 5.2):
            stairs(k, posts, x, 1.6, p0, y - 2.71)
        for x in (-45.7, 45.7):
            stairs(k, posts, x, 1.6, m0, y - 2.71, run=2.9)
    put(k.mesh('terraces'), 0, 0, 0)
    post = Kit(M).add('marble', (-.13, .13, 0, .98, -.13, .13))
    v, f = spun([(.10, .98), (.155, 1.02), (.155, 1.10), (.12, 1.14), (.15, 1.20), (.15, 1.42), (.10, 1.50), (.02, 1.53)], 10)
    post.shape('marble', v, f)
    many(post.mesh('post'), posts, np.zeros(len(posts)))
    head = Kit(M).add('marble', (-.13, .13, -.13, .15, -.5, .25), (-.09, .09, -.10, .06, .25, .52), (-.15, .15, .10, .22, -.05, .12))
    S = np.array(spouts)
    many(head.mesh('spout'), S[:, :3], S[:, 3])
    # bronze on the terraces: burners on three legs, cranes, tortoises, great cauldrons
    k = Kit(M)
    v, f = spun([(.02, .52), (.40, .56), (.52, .74), (.55, .95), (.46, 1.12), (.50, 1.18), (.50, 1.24), (.42, 1.25), (.44, 1.36), (.32, 1.62), (.13, 1.78), (.10, 1.88), (.16, 1.96), (.12, 2.10), (.02, 2.16)], 18)
    k.shape('bronze', v, f)
    for a in (0, 2.09, 4.19):
        v, f = tube([(math.cos(a) * .52, 0, math.sin(a) * .52), (math.cos(a) * .40, .32, math.sin(a) * .40), (math.cos(a) * .36, .66, math.sin(a) * .36)], [.10, .08, .13], 7)
        k.shape('bronze', v, f)
    k.add('bronze', *[(q * .56 - .05, q * .56 + .05, 1.1, 1.62, -.16, .16) for q in (-1, 1)]).add('marble', (-.75, .75, -.55, 0, -.75, .75))
    burner = k.mesh('burner')
    P = []
    for i in range(3):
        y, b, p0 = (i + 1) * 2.71, 34 - 2.9 * i, zp - 5.4 * i
        P += [(q * x, y + .55, p0 - 2.6) for q in (-1, 1) for x in ((9.6, 15.0, 20.4) if i < 2 else (9.6, 14.0, 18.4))]
    many(burner, P, np.zeros(len(P)), 1.15)
    k = Kit(M)                                                                  # a crane
    for q in (-.09, .09):
        v, f = tube([(q, 0, 0), (q, .55, .04), (q * .8, 1.05, 0)], [.035, .03, .05], 6)
        k.shape('bronze', v, f)
    v, f = tube([(0, 1.02, -.62), (0, 1.08, -.36), (0, 1.16, 0), (0, 1.30, .28), (0, 1.62, .40), (0, 1.98, .34), (0, 2.16, .40), (0, 2.18, .72)], [.03, .16, .23, .14, .07, .055, .075, .012], 10)
    k.shape('bronze', v, f)
    k.add('marble', (-.6, .6, -.8, 0, -.8, .8))
    many(k.mesh('crane'), [(q * 21.6, TOP + .8, zp - 16) for q in (-1, 1)], np.zeros(2), 1.5)
    v, f = spun([(.02, .10), (.62, .16), (.86, .55), (.92, .95), (.86, 1.20), (.96, 1.24), (.96, 1.32), (.80, 1.33), (.74, 1.0)], 22)      # a cauldron for water, gilded
    many(mesh('cauldron', [(v, f, M['gold'], {'smooth': True})]), [(q * x, TOP, zm - 8.4) for q in (-1, 1) for x in (27.5, 36, 44)], np.zeros(6), 1.1)

    # what closes the court: galleries on both sides with a tall pavilion in each, walls and little gates beside the hall
    side = gallery(M, 57.0)
    small = gallery(M, 14.5, art='bay0')
    hs = [3.2, 8.6, 14.0, 19.0, 23.0]
    pav, PB = hall(M, [-x for x in hs[::-1]] + hs, 9.6, c=6.2, inset=2.6, low=(3.4, 7.2, 3.0), up=(3.4, 14.2, 6.0), porch=2.6, beasts=7, beam=.85)
    for q in (-1, 1):
        put(side, q * 99, 0, -58 - 57 - 32, -q * math.pi / 2)
        put(gallery(M, 26.0), q * 99, 0, -30, -q * math.pi / 2)
        raised(pav, PB, q * 101, 2.6, -80.5, -q * math.pi / 2)
        put(Kit(M).add('marble', (-27, 27, 0, 2.6, -14, 15.5)).mesh('foot'), q * 101, 0, -80.5, -q * math.pi / 2)
        put(small, q * 81, 0, HALL + 4, 0, 1.0)
        tw, TB = hall(M, [-7.5, -2.6, 2.6, 7.5], 7.5, c=4.6, inset=2.0, low=(2.6, 5.4, 2.2), up=(2.6, 9.6, 4.6), porch=1.8, beasts=5, beam=.7)
        put(Kit(M).add('brickwall', (-11, 11, 0, 8.5, -11, 11)).add('marble', (-11.4, 11.4, 8.5, 9.4, -11.4, 11.4)).mesh('tower') if 'brickwall' in M else Kit(M).add('redwall', (-11, 11, 0, 8.5, -11, 11)).add('marble', (-11.4, 11.4, 8.5, 9.4, -11.4, 11.4)).mesh('tower'), q * 104, 0, HALL - 6)
        raised(tw, TB, q * 104, 9.4, HALL - 6)
        put(gallery(M, 34.0), q * 99, 0, 31, -q * math.pi / 2)
        put(gallery(M, 34.0, art='bay0'), q * 60, 0, 46, math.pi)               # on the south side, far behind us

    # the ground of the court: grey brick, the pale way of the emperor down its middle, the stones on which ranks are formed
    a, b = np.linspace(-170, 170, 341), np.linspace(-262, 70, 333)
    X, Z = np.meshgrid(a, b)
    n = len(a)
    i = (np.arange(len(b) - 1)[:, None] * n + np.arange(n - 1)[None]).reshape(-1)
    c = np.array((.33, .315, .29)) * (1 + .22 * look(BIG, X, Z, 46) + .20 * look(FINE, X, Z, 7))[..., None]
    F = np.stack([i, i + 1, i + n + 1, i + n], 1)
    put(mesh('ground', [(np.stack([X, .02 * look(FINE, X, Z, 9), Z], -1).reshape(-1, 3), F, M['brick'], {'col': c.reshape(-1, 3), 'smooth': True, 'uv': np.stack([Z, X], -1).reshape(-1, 2)[F].reshape(-1, 2)})]), 0, 0, 0)
    k = Kit(M).add('way', (-2.9, 2.9, 0, .13, zp + 14.4, -6.5)).add('marble', *[(q * 3.1 - .2, q * 3.1 + .2, 0, .15, zp + 14.4, -6.5) for q in (-1, 1)])
    k.add('paving', *[(q * x - .35, q * x + .35, 0, .08, zp + 16, -8) for q in (-1, 1) for x in (7.0, 24, 41, 58, 75)], *[(-90, 90, 0, .07, z - .35, z + .35) for z in np.arange(-126, -10, 14.5)])
    k.add('marble', *[(q * x - .28, q * x + .28, 0, .18, z - .28, z + .28) for q in (-1, 1) for x in (12, 18.5) for z in np.arange(-122, -14, 6.0)])
    put(k.mesh('ways'), 0, 0, 0)

    # the guard of honour along the way: officials with folded hands, behind them men with gilded staves and hanging banners
    r = np.random.default_rng(1420)
    q3 = folk.person(arms=('fold', 'fold'), hair='short', seed=5, cell=.030)
    far = np.arange(-50, -128, -3.9)
    P = np.array([(q * x, .13, z - (1.9 if x > 6 else 0)) for z in far for q in (-1, 1) for x in (5.0, 7.7)])
    robes = np.array(((.50, .030, .020), (.045, .085, .30)))
    tint = np.where((P[:, :1] ** 2 > 36), np.array((.62, .36, .06)), robes[(np.arange(len(P)) // 8) % 2]) * r.uniform(.8, 1.15, (len(P), 1))
    turn = np.where(P[:, 0] > 0, -math.pi / 2, math.pi / 2) + r.normal(0, .05, len(P))
    v, f = q3['cloth']
    many(mesh('robe', [(v, f, M['cloth'], {'smooth': True})]), P, turn, 1.0, tint)
    v, f = q3['skin']
    many(mesh('faces', [(v, f, M['skin'], {'smooth': True})]), P, turn)
    hat = Kit(M).add('black', (-.27, .27, 1.665, 1.70, -.07, -.03)).add('gold', (-.13, .13, .98, 1.05, .08, .17))
    v, f = spun([(.105, 1.60), (.11, 1.70), (.10, 1.80), (.06, 1.90), (.01, 1.92)], 12)
    hat.shape('black', v, f)
    many(hat.mesh('hat'), P, turn)
    stave = Kit(M)
    v, f = tube([(0, 0, 0), (0, 1.5, 0), (0, 2.75, 0)], [.028, .028, .025], 6)
    stave.shape('pole', v, f)
    v, f = spun([(.02, 2.70), (.075, 2.76), (.12, 2.90), (.12, 3.04), (.075, 3.18), (.02, 3.26)], 9)
    stave.shape('gold', v, f)
    many(stave.mesh('stave'), P[P[:, 0] ** 2 > 36] + [0, 0, .42], np.zeros((P[:, 0] ** 2 > 36).sum()))
    B = np.array([(q * 11.4, .13, z) for z in np.arange(-54, -130, -9.4) for q in (-1, 1)])
    pole = Kit(M)
    v, f = tube([(0, 0, 0), (0, 3, 0), (0, 6.4, 0)], [.06, .055, .045], 8)
    pole.shape('pole', v, f)
    v, f = tube([(-.62, 5.9, .10), (0, 5.96, .10), (.62, 5.9, .10)], [.03, .035, .03], 6)
    pole.shape('gold', v, f)
    v, f = spun([(.02, 6.35), (.10, 6.42), (.13, 6.54), (.06, 6.66), (.09, 6.76), (.012, 7.15)], 9)
    pole.shape('gold', v, f)
    many(pole.mesh('pole'), B, np.zeros(len(B)))
    t, u = np.meshgrid(np.linspace(0, 1, 17), np.linspace(-1, 1, 7))                # they hang from a bar: a dragon on red, clouds on yellow
    for j, (sx, sy, sw, sh) in enumerate(((1280, 896, 256, 320), (1280, 1312, 256, 256))):
        V = np.stack([u * .55, 5.86 - t * 2.9 - .35 * t * (1 - np.abs(u)) * (t > .99), .12 + .10 * np.sin(t * 5 + u * .8 + j) * t], -1).reshape(-1, 3)
        i = (np.arange(6)[:, None] * 17 + np.arange(16)[None]).reshape(-1)
        F = np.stack([i, i + 1, i + 18, i + 17], 1)
        w = np.stack([(sx + 6 + (u + 1) / 2 * (sw - 12)) / 2048, 1 - (sy + 6 + (t * (2 if j else 1) % 1.0001) * (sh - 12)) / 2048], -1).reshape(-1, 2)
        k3 = (np.arange(len(B)) // 2) % 2 == j
        many(mesh('banner%d' % j, [(V, F, M['banner'], {'smooth': True, 'uv': w[F].reshape(-1, 2)})]), B[k3], np.zeros(k3.sum()))

    # cypresses and old trees behind the walls, the hill of the palace beyond
    greens = [material('leaf%d' % j, c, .75, noise=.2, scale=.35, thin=.12) for j, c in enumerate(((.045, .070, .026), (.060, .080, .028), (.036, .060, .026)))]
    wood = [W.tree('old%d' % j, 90 + j, M, greens[j], rr, hh, sq, 1.6) for j, (rr, hh, sq) in enumerate(((5.0, 6.0, .85), (4.2, 7.0, 1.05), (5.6, 5.4, .75)))]
    for j in range(150):
        q = -1 if j % 2 else 1
        x, z = (r.uniform(112, 150), r.uniform(-250, 60)) if j < 84 else (r.uniform(72, 150), r.uniform(-300, -232))
        put(wood[j % 3], q * x, 0, z, j * 2.4, r.uniform(1.0, 1.5))
    a, b = np.linspace(-520, 520, 105), np.linspace(-1250, -820, 44)
    X, Z = np.meshgrid(a, b)
    H = np.zeros_like(X)
    for x0, h, w in ((0, 62, 80), (-105, 48, 62), (105, 48, 62), (-200, 34, 60), (200, 34, 60), (-300, 16, 90), (300, 16, 90)):
        H = np.maximum(H, h * np.exp(-((X - x0) / w) ** 2 - ((Z + 1010) / 95) ** 2))
    i = (np.arange(len(b) - 1)[:, None] * len(a) + np.arange(len(a) - 1)[None]).reshape(-1)
    c = np.array((.040, .062, .030)) * (1 + .5 * look(FINE, X, Z, 260))[..., None]
    put(mesh('hill', [(np.stack([X, H - 1, Z], -1).reshape(-1, 3), np.stack([i, i + 1, i + len(a) + 1, i + len(a)], 1), M['hill'], {'col': c.reshape(-1, 3), 'smooth': True})]), 0, 0, 0)
    P = []
    while len(P) < 1500:
        x, z = r.uniform(-330, 330), r.uniform(-1100, -915)
        h = max(hh * math.exp(-((x - x0) / w) ** 2 - ((z + 1010) / 95) ** 2) for x0, hh, w in ((0, 62, 80), (-105, 48, 62), (105, 48, 62), (-200, 34, 60), (200, 34, 60)))
        if h > 6:
            P.append((x, h - 2, z))
    many(wood[1], P, r.random(len(P)) * 6, r.uniform(1.0, 1.7, len(P)))
    kiosk = Kit(M).add('red', *[(x - .4, x + .4, 0, 6, z - .4, z + .4) for x in (-5, 5) for z in (-5, 5)])
    for w in range(4):
        slope(kiosk, 8, 8, .01, 0, 6, 6, w, rows=8, rib=.6)
    for x0, h in ((0, 62), (-105, 48), (105, 48)):
        put(kiosk.mesh('pavilion'), x0, h - 2, -1005, 0, 1.25)
    # roofs of the inner palace, low between hall and hill
    for q in (-1, 1):
        for j, (x, z, L) in enumerate(((88, -262, 20), (128, -300, 26), (70, -330, 24), (150, -268, 18))):
            put(gallery(M, L, D=7, h=6, base=3, rise=6, art='bay0'), q * x, 0, z, 0)
    print('brackets, posts', len(posts), 'guards', len(tint), flush=True)


def main(out, sky, samples, scale, layers, art):
    W.begin('ming', EYE, SUN, haze=(9500, (.46, .40, .66), (1.7, .92, .46)))
    build(art)
    W.light(np.load(os.path.join(sky, 'sky.npy')) * .70, 3.7, (1.28, .84, .46), .02, 2.6)
    os.makedirs(out, exist_ok=True)
    for l in layers:
        W.render(out, l, samples, scale)


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], int(a[2]), float(a[3]), a[4].split(','), a[5])
