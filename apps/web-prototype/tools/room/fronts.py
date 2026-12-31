"""Fronts of old town houses and palaces for a far view (vista.py), in metres, looking to +z, their middle at x 0:
    from fronts import M, Front, repeat, pillar
    M.update({'stone': W.material(...), ...})       the materials by name; every room gives its own
    s = Front(24, 'ochre', seed)                    24 m wide, its wall of M['ochre'], its mouldings of M['stone']
    s.hole(...), s.loggia(...), s.balcony(...), s.band(y), s.cornice(y) ...      storey by storey, from the ground up
    s.k.mesh('house')                               one mesh to put down
The windows are lit from one picture ('panes': eight side by side, the last two dark)."""
import math
import numpy as np
from vista import Kit, arched, filled, framed, holed, reveal, spun, tube, TAU

M = {}


def repeat(V, F, P, s=1.0):
    """one small thing at many places, as one"""
    P = np.asarray(P, float).reshape(-1, 3)
    n = len(V)
    return (V[None] * s + P[:, None]).reshape(-1, 3), (np.asarray(F)[None] + (np.arange(len(P)) * n)[:, None, None]).reshape(-1, np.asarray(F).shape[1])


BALUSTER = spun([(.075, 0), (.075, .05), (.035, .10), (.045, .16), (.072, .27), (.055, .40), (.030, .54), (.030, .60), (.055, .64), (.075, .68), (.075, .74)], 8)


def pillar(h, r, seg=12, leaf=True):
    """a slender column with base and capital"""
    c = min(.42, h * .16)
    return spun([(r * 1.65, 0), (r * 1.65, .07), (r * 1.35, .10), (r * 1.45, .15), (r * 1.12, .20), (r, .24), (r * 1.02, h * .5), (r * .90, h - c), (r * 1.12, h - c + .03), (r * .95, h - c + .06), (r * 1.10, h - c * .62), (r * 1.55, h - c * .34), (r * 1.42, h - c * .30), (r * 1.9, h - .07), (r * 1.95, h)], seg)


def pierced(cx, cy, hx, hy, r, z0, z1, n=48, d=.54, q=.42):
    """a plate, half as wide as hx and half as high as hy, with a four-leaved hole: (V, F) of the plate, of the hole's inside, of a ring round it"""
    a = np.arange(n) / n * TAU
    f = (a + math.pi / 4) % (math.pi / 2) - math.pi / 4
    rr = r * (d * np.cos(f) + np.sqrt(q * q - (d * np.sin(f)) ** 2))
    m = np.maximum(np.abs(np.cos(a)), np.abs(np.sin(a)))
    P = [np.stack([cx + x, cy + y], 1) for x, y in ((rr * np.cos(a), rr * np.sin(a)), (hx * np.cos(a) / m, hy * np.sin(a) / m), (r * 1.10 * np.cos(a), r * 1.10 * np.sin(a)), (r * 1.24 * np.cos(a), r * 1.24 * np.sin(a)))]
    at = lambda p, z: np.concatenate([p, np.full((n, 1), z)], 1)
    i, j = np.arange(n), (np.arange(n) + 1) % n
    quad = lambda a_, b_: np.stack([a_ + i, b_ + i, b_ + j, a_ + j], 1)
    return ((np.concatenate([at(P[0], z1), at(P[1], z1)]), quad(0, n)), (np.concatenate([at(P[0], z1), at(P[0], z0)]), quad(0, n)),
            (np.concatenate([at(P[2], z1), at(P[2], z1 + .05), at(P[3], z1 + .05), at(P[3], z1)]), np.concatenate([quad(0, n), quad(n, 2 * n), quad(2 * n, 3 * n)])))


def leafy(w, h, spring, cusp=.13, n=30):
    """the Venetian opening: an ogee with two cusps hanging into it"""
    L = arched(w, h, spring, 'ogee', n)
    P = L[1:-1].astype(float)
    N = np.gradient(P, axis=0)
    N = np.stack([N[:, 1], -N[:, 0]], 1) / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    s /= s[-1]
    k = sum(np.maximum(0, 1 - np.abs(s - c) / .15) ** 1.6 for c in (.27, .73))
    return np.concatenate([L[:1], P + N * (w * cusp * k)[:, None], L[-1:]])


class Front:
    """the front of a palace, looking to +z, its middle at x 0, standing in the water"""

    def __init__(s, w, wall, seed, trim='stone', lit=.75):
        s.k, s.w, s.wall, s.trim, s.r, s.lit, s.h = Kit(M), w, wall, trim, np.random.default_rng(seed), lit, 0

    def plain(s, x0, x1, y0, y1, stuff=None, z=0.0):
        if x1 - x0 > 1e-4 and y1 - y0 > 1e-4:
            s.k.shape(stuff or s.wall, np.array([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]), np.array([(0, 1, 2, 3)]), smooth=False, uv=np.array([(x0, y0), (x1, y0), (x1, y1), (x0, y1)]))

    def pane(s, lit=None):
        return int(s.r.integers(0, 6)) if s.r.random() < (s.lit if lit is None else lit) else int(s.r.integers(6, 8))

    def glass(s, line, z, foot, pane, top=None):
        V, F = filled(line, z, foot)
        x0, x1, y1 = line[0, 0], line[-1, 0], top or line[:, 1].max()
        q = V[F].reshape(-1, 3)
        s.k.shape('panes', V, F, smooth=False, uv=np.stack([(pane + .03 + .94 * (q[:, 0] - x0) / (x1 - x0)) / 8, .01 + .98 * (q[:, 1] - foot) / (y1 - foot)], 1))

    def hole(s, x0, x1, y0, y1, cx, w, h, spring=None, kind='round', sill=0.0, depth=.20, frame=.13, out=.07, pane=None, stuff=None, trim=None, panel=0.0):
        """a piece of the wall with one opening. panel: the wall round the opening is of stone, so far"""
        k, trim, stuff, foot = s.k, trim or s.trim, stuff or s.wall, y0 + sill
        spring = h - w / 2 if spring is None else spring
        s.plain(x0, x1, y0, foot, stuff)
        if panel:
            a, b, c = max(x0, cx - w / 2 - panel), min(x1, cx + w / 2 + panel), min(y1, foot + h + panel * 1.2)
            for q in ((x0, a, foot, c), (b, x1, foot, c), (x0, x1, c, y1)):
                s.plain(*q, stuff)
            k.add(trim, (a - .06, a + .05, foot, c, 0, .09), (b - .05, b + .06, foot, c, 0, .09), (a - .06, b + .06, c - .05, c + .07, 0, .11))
            x0, x1, y1, stuff = a, b, c, trim
        if kind == 'flat':
            a, b, c = cx - w / 2, cx + w / 2, foot + h
            for q in ((x0, a, foot, y1), (b, x1, foot, y1), (a, b, c, y1)):
                s.plain(*q, stuff)
            k.add(trim, (a - frame, a, foot, c, -depth, out), (b, b + frame, foot, c, -depth, out), (a - frame - .04, b + frame + .04, c, c + frame, -depth, out + .03))
            line = np.array([(a, foot), (a, c), (b, c), (b, foot)])
        else:
            line = (leafy(w, h, spring) if kind == 'leaf' else arched(w, h, spring, kind, 14)) + np.array([cx, foot])
            V, F, uv = holed(x0, x1, y1, line, 0, foot)
            k.shape(stuff, V, F, smooth=False, uv=uv)
            k.shape(trim, *reveal(line, -depth, 0), smooth=False)
            if frame:
                k.shape(trim, *framed(line, frame, 0, out), smooth=False)
        if sill:
            k.add(trim, (cx - w / 2 - frame - .08, cx + w / 2 + frame + .08, foot - .15, foot, 0, out + .12))
        if pane is not None:
            s.glass(line, -depth, foot, pane)
        return line

    def columns(s, X, y, h, r, z=0.0, stuff=None, seg=12):
        V, F = pillar(h, r, seg)
        s.k.shape(stuff or s.trim, *repeat(V, F, [(x, y, z) for x in X]))

    def band(s, y, out=.16, h=.26, x0=None, x1=None):
        a, b = -s.w / 2 if x0 is None else x0, s.w / 2 if x1 is None else x1
        s.k.add(s.trim, (a - out * .5, b + out * .5, y - h, y - h * .45, 0, out * .55), (a - out, b + out, y - h * .45, y, 0, out))

    def corners(s, y0, y1):
        for q in (-1, 1):
            for a, b in zip(np.arange(y0, y1 - .6, 1.0), np.arange(y0, y1 - .6, 1.0) + .97):
                x = .62 if int(a / 1.0) % 2 else .40
                s.k.add(s.trim, (min(q * s.w / 2, q * (s.w / 2 - x)), max(q * s.w / 2, q * (s.w / 2 - x)), a, min(b, y1), 0, .05))

    def balcony(s, cx, w, y, out=.95, cloth=None, green=False, deep=.0):
        """a stone balcony on brackets; cloth: what hangs over its rail"""
        k, t = s.k, s.trim
        k.add(t, (cx - w / 2, cx + w / 2, y - .20, y - .06, -deep, out), (cx - w / 2 - .06, cx + w / 2 + .06, y - .06, y + .02, -deep, out + .06), (cx - w / 2 - .04, cx + w / 2 + .04, y + .86, y + 1.0, out - .17, out + .05), (cx - w / 2, cx + w / 2, y + .02, y + .11, out - .14, out + .01))
        X = np.linspace(cx - w / 2 + .28, cx + w / 2 - .28, max(2, int(round(w / 1.25)) + 1))
        P = np.array([(.86, -.20), (.90, -.30), (.80, -.40), (.58, -.44), (.46, -.54), (.42, -.68), (.26, -.78), (.12, -.90), (.0, -.96)])
        n = len(P)
        V = np.concatenate([np.stack([np.full(n, e), y + P[:, 1], P[:, 0] * out * u_], 1) for e, u_ in ((-.11, 1), (.11, 1), (-.11, 0), (.11, 0))])
        i = np.arange(n - 1)
        F = np.concatenate([np.stack([a_ + i, a_ + i + 1, b_ + i + 1, b_ + i], 1) for a_, b_ in ((0, n), (2 * n, 0), (n, 3 * n))])
        k.shape(t, *repeat(V, F, [(x, 0, 0) for x in X]), smooth=False)
        for q in (-1, 1):
            x = cx + q * (w / 2 - .06)
            k.add(t, (x - .11, x + .11, y + .02, y + 1.04, out - .19, out + .04), (x - .06, x + .06, y + .86, y + 1.0, 0, out - .1))
            k.shape(t, *repeat(*BALUSTER, [(x, y + .11, z) for z in np.arange(.14, out - .24, .21)]))
        k.shape(t, *repeat(*BALUSTER, [(x, y + .11, out - .06) for x in np.arange(cx - w / 2 + .28, cx + w / 2 - .20, .215)]))
        if cloth:
            s.cloth(cx, w * .62, y + 1.02, 1.55, out + .07, cloth)
        if green:
            r, n = s.r, int(w * 130)
            p = np.stack([r.uniform(cx - w / 2 + .1, cx + w / 2 - .1, n), y + 1.02 + r.normal(0, .10, n) - .55 * r.random(n) ** 3, out + .02 + r.normal(0, .08, n)], 1)
            a, b = r.normal(0, 1, (n, 3)) * .062, r.normal(0, 1, (n, 3)) * .062
            red = r.random(n) < .22
            V = np.stack([p + a, p + b, p - a], 1)
            for q, m in ((~red, 'leaf'), (red, 'bloom')):
                k.shape(m, V[q].reshape(-1, 3), np.arange(3 * q.sum()).reshape(-1, 3))

    def cloth(s, cx, w, y, drop, z, stuff):
        u, v = np.meshgrid(np.linspace(-1, 1, 25), np.linspace(0, 1, 9))
        f = .035 * np.sin(u * 17 + s.r.random() * 6) * (.3 + v)
        P = lambda dz, a=0, b=1: np.stack([cx + u * w / 2, y + .02 - (a + v * (b - a)) * drop - .05 * np.cos(u * 17) * v, z + f + dz], -1).reshape(-1, 3)
        i = (np.arange(8)[:, None] * 25 + np.arange(24)[None]).reshape(-1)
        F = np.stack([i, i + 1, i + 26, i + 25], 1)
        s.k.shape(stuff, P(0), F)
        s.k.shape('gold', P(.006, .90, 1), F)
        s.k.shape('gold', P(.006, .76, .80), F)

    def loggia(s, cx, n, b, y0, y1, h, kind='leaf', depth=.42, lit=None, r=.105, tracery=True):
        """n lights side by side, each b wide, between slender columns, four-leaved holes above"""
        k, x0 = s.k, cx - n * b / 2
        top = y0 + h + (.02 if tracery else .25)
        for i in range(n):
            c = x0 + (i + .5) * b
            s.hole(c - b / 2, c + b / 2, y0, top, c, b - r * 1.7, h, h * .63, kind, 0, .28, .07, .05, None, s.trim)
            line = np.array([(c - b / 2, y0), (c - b / 2, y0 + h * 1.02), (c + b / 2, y0 + h * 1.02), (c + b / 2, y0)])
            s.glass(line, -depth, y0, s.pane(lit))
        s.columns(x0 + np.arange(n + 1) * b, y0, h * .63 + .05, r, -.10, 'column')
        if tracery:
            t = b * .5
            for i in range(n + 1):
                c, e = x0 + i * b, .5 if i in (0, n) else 1
                if e == 1:
                    A, B, C = pierced(c, top + t, b / 2, t, t * .88, -.26, 0)
                    k.shape(s.trim, *A, smooth=False).shape(s.trim, *B, smooth=False).shape(s.trim, *C, smooth=False)
                else:
                    s.plain(*((c, c + b / 2) if i == 0 else (c - b / 2, c)), top, top + 2 * t, s.trim)
            V = np.array([(x0, top - .1, -depth), (x0 + n * b, top - .1, -depth), (x0 + n * b, top + 2 * t, -depth), (x0, top + 2 * t, -depth)])
            k.shape('panes', V, np.array([(0, 1, 2, 3)]), smooth=False, uv=np.array([(.02, .80), (.60, .80), (.60, .99), (.02, .99)]) if (s.lit if lit is None else lit) > .4 else np.array([(.77, .6), (.98, .6), (.98, .9), (.77, .9)]))
            top += 2 * t
        s.plain(x0, x0 + n * b, top, y1)
        k.add(s.trim, (x0 - .20, x0 - .02, y0, top + .14, 0, .12), (x0 + n * b + .02, x0 + n * b + .20, y0, top + .14, 0, .12), (x0 - .24, x0 + n * b + .24, top + .02, top + .20, 0, .16))
        k.add('dark', (x0, x0 + n * b, y0 - .02, y0 + .02, -depth, 0), (x0, x0 + n * b, top - .02, top + .02, -depth, 0))
        return top

    def gate(s, x0, x1, y1, cx, w, h, kind='round', steps=True):
        """the door to the water, its lamp and its steps"""
        s.hole(x0, x1, 0, y1, cx, w, h, None if kind == 'round' else h * .62, kind, 0, .6, .22, .12, None, 'rustic' if s.wall == 'white' else None)
        s.k.shape('hall', np.array([(cx - w, -.2, -.85), (cx + w, -.2, -.85), (cx + w, h + .3, -.85), (cx - w, h + .3, -.85)]), np.array([(0, 1, 2, 3)]), smooth=False)
        for a, b in ((-.80, .10), (-.42, .44), (0, .72), (.42, .44), (.80, .10)):          # an iron grille
            s.k.add('iron', (cx + a * w / 2 - .02, cx + a * w / 2 + .02, .4, h * (.62 + .38 * math.sqrt(1 - a * a)), -.36, -.32))
        s.k.add('iron', (cx - w / 2, cx + w / 2, h * .60, h * .60 + .06, -.37, -.31), (cx - w / 2, cx + w / 2, h * .32, h * .32 + .05, -.37, -.31))
        s.k.shape('light', *(lambda q: (q[0] + [cx, h * .72, .30], q[1]))(spun([(.02, 0), (.12, .05), (.15, .34), (.02, .40)], 8)))
        s.k.shape('iron', *(lambda q: (q[0] + [cx, h * .72, .30], q[1]))(spun([(.17, .36), (.12, .46), (.02, .56), (.015, 1.0)], 8)))
        if steps:
            for i in range(4):
                s.k.add('stone', (cx - w / 2 - .7 - i * .12, cx + w / 2 + .7 + i * .12, -.6, .62 - i * .20, 0, .55 + i * .42))

    def foot(s, y=.55):
        """the weed the tides leave, and the damp above it"""
        s.k.add('weed', (-s.w / 2 - .03, s.w / 2 + .03, -.6, y * .62, -.3, .07))
        s.k.add('damp', (-s.w / 2 - .02, s.w / 2 + .02, y * .62, y * 1.5, -.3, .045))

    def cornice(s, y, out=.62, dent=.42):
        a = s.w / 2
        s.k.add(s.trim, (-a - .1, a + .1, y - .62, y - .50, 0, .14), (-a - out * .7, a + out * .7, y - .16, y - .08, 0, out * .8), (-a - out, a + out, y - .08, y + .10, 0, out))
        s.k.add(s.trim, *[(x - .085, x + .085, y - .46, y - .16, 0, out * .72) for x in np.arange(-a + .1, a, dent)])
        s.k.add('tile', (-a - out, a + out, y + .10, y + .16, -4, out + .06))
        V, F = tube([(0, 0, 0), (0, .10, -.7)], [.10, .10], 8)
        s.k.shape('tile', *repeat(V, F, [(x, y + .20, out + .09) for x in np.arange(-a - out + .1, a + out, .235)]))
        V = np.array([(-a - out, y + .18, out), (a + out, y + .18, out), (a - 2, y + 2.4, -5.5), (-a + 2, y + 2.4, -5.5), (-a - out, y + .18, -12), (a + out, y + .18, -12)])
        V = np.concatenate([V, [(V[3] + V[4]) / 2, (V[2] + V[5]) / 2]])
        s.k.shape('tile', V, np.array([(0, 1, 2, 3), (4, 0, 3, 6), (1, 5, 7, 2), (5, 4, 3, 2)]), smooth=False)
        s.h = y

    def crown(s, y):
        """the lace of stone on the roof of a Gothic house: flames and balls by turns"""
        for i, x in enumerate(np.linspace(-s.w / 2 + .3, s.w / 2 - .3, int(s.w / .72) + 1)):
            P = [(.26, 0), (.26, .28), (.12, .40), (.20, .70), (.16, .95), (.05, 1.25), (.02, 1.5)] if i % 2 == 0 else [(.20, 0), (.20, .22), (.08, .30), (.13, .48), (.06, .66), (.02, .78)]
            V, F = spun(P, 8)
            s.k.shape(s.trim, V * [1, 1, .5] + [x, y, .28], F)

    def body(s, deep=13):
        s.k.add(s.wall if s.wall != 'rustic' else 'stone', (-s.w / 2, s.w / 2, 0, s.h - .02, -deep, -1.0))

    def chimneys(s, n, y):
        for i in range(n):
            x, z, h = s.r.uniform(-s.w / 2 + 1.2, s.w / 2 - 1.2), -s.r.uniform(1.2, 4.5), s.r.uniform(1.9, 2.9)
            s.k.add('plaster', (x - .34, x + .34, y, y + h, z - .34, z + .34))
            V, F = spun([(.36, 0), (.40, .08), (.42, .10), (.66, .95), (.70, .98), (.70, 1.12), (.62, 1.14), (.46, 1.24), (.02, 1.28)], 14)
            s.k.shape('plaster', V + [x, y + h, z], F)

    def terrace(s, y, x=0.0):
        """the wooden terrace on the roof, where the ladies bleached their hair"""
        w = 1.9
        for a in (-1, 1):
            for b in (-1, 1):
                s.k.add('wood', (x + a * w - .07, x + a * w + .07, y, y + 3.9, -3 + b * 1.3 - .07, -3 + b * 1.3 + .07))
        s.k.add('wood', (x - w - .1, x + w + .1, y + 1.9, y + 2.02, -4.4, -1.6), (x - w, x + w, y + 2.9, y + 2.98, -1.76, -1.68), (x - w, x + w, y + 2.45, y + 2.5, -1.75, -1.70), (x - w - .2, x + w + .2, y + 3.88, y + 3.96, -4.5, -1.5))
        s.k.add('wood', *[(x + a - .03, x + a + .03, y + 2.0, y + 2.9, -1.74, -1.70) for a in np.arange(-w + .3, w, .3)], *[(x + a - .03, x + a + .03, y + 3.94, y + 4.0, -4.6, -1.4) for a in np.arange(-w, w, .3)])
