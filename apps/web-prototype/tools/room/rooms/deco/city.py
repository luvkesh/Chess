"""What stands and moves on Times Square on an evening in 1930 (far.py puts it in its places), in metres, each thing at the
origin, looking to +z: house fronts with shops, tanks and scaffolds on their roofs, the Times Tower, the great towers of the
skyline, lamps, cabs, a streetcar, a bus, people in hats and coats."""
import math
import numpy as np
import folk
from fronts import Front, M, repeat
from vista import Kit, TAU, arched, filled, framed, mesh, slabs, spun, tube, turned

BALL = spun([(.02, -1), (.62, -.78), (.97, -.25), (.97, .25), (.62, .78), (.02, 1)], 10)
BOARDS = {}                                                 # name -> (picture, x, y, w, h of 0..1): far.py fills it from signs.js
SIGNS = (1, 1)                                              # how wide and high the sheet of signs is, likewise


def at(shape, *p):
    return shape[0] + np.array(p, float), shape[1]


def quad(k, stuff, x0, x1, y0, y1, z, uv=(0, 0, 1, 1), face='z'):
    """an upright picture that looks to +z, or to +x or -x (then x0..x1 runs along z)"""
    u0, v0, u1, v1 = uv
    P = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    V = [(a, b, z) for a, b in P] if face == 'z' else [(z, b, -a) for a, b in P] if face == '+x' else [(z, b, a) for a, b in P]
    k.shape(stuff, np.array(V, float), np.array([(0, 1, 2, 3)]), smooth=False, uv=np.array([(u0, v0), (u1, v0), (u1, v1), (u0, v1)]))


def board(k, name, cx, cy, w, h, z=0.0, face='z', rim=True):
    """a sign of lamps with its sheet of metal"""
    stuff, x, y, a, b = BOARDS[name]
    quad(k, stuff, cx - w / 2, cx + w / 2, cy - h / 2, cy + h / 2, z, (x, 1 - y - b, x + a, 1 - y), face)
    if rim and face == 'z':
        k.add('iron', (cx - w / 2 - .12, cx + w / 2 + .12, cy - h / 2 - .12, cy + h / 2 + .12, z - .45, z - .03))


def pane(rng, lit):
    return int(rng.integers(0, 6)) if rng.random() < lit else int(rng.integers(6, 8))


# ---- houses -----------------------------------------------------------------------------------------------------------------

def house(w, H, wall, seed, bays, style='brick', base=5.6, floor=3.8, lit=.55, trim='stone', deep=16.0, shop=True, crown='cornice', escape=None, sign=None, awning=None, side=.35):
    """style: brick (windows cut into a plain wall) or pier (strips of wall run up between them, dark panels under the windows).
    crown: cornice, deco (steps and fins), flat. escape: the bay with the iron stairs. sign: a board of BOARDS over the shops"""
    s = Front(w, wall, seed, trim, lit)
    k, a, B, r = s.k, w / 2, w / bays, s.r
    n = max(1, round((H - base - 1.3) / floor))
    f = (H - base - 1.3) / n
    X = [-a + (i + .5) * B for i in range(bays)]
    W, pier = B * (.62 if style == 'pier' else .54), style == 'pier'
    each = max(1, round(W / 1.25))
    back = -.34
    glass = [[], []]
    for i, c in enumerate(X):
        x0, x1 = c - W / 2, c + W / 2
        k.add(wall, (c - B / 2, x0, base, H - 1.3, back, 0), (x1, c + B / 2, base, H - 1.3, back, 0))
        last = base
        for j in range(n):
            y = base + j * f + f * .25
            h = f * (.60 if j < n - 1 or crown != 'cornice' else .66)
            k.add('panel' if pier else wall, (x0, x1, last, y, back, -.10 if pier else 0))
            if pier:                                        # a fan of ribs on every panel
                m = (last + y) / 2
                k.add(trim, *[(c + q * W * .13 - .05, c + q * W * .13 + .05, last + .14, y - .12 - abs(q) * .14, -.10, -.03) for q in (-2, -1, 0, 1, 2)])
            else:
                k.add(trim, (x0 - .12, x1 + .12, y - .16, y, 0, .14), (x0 - .14, x1 + .14, y + h, y + h + .22, 0, .07))
            q = W / each
            for e in range(each):
                p = pane(r, lit)
                u = x0 + e * q
                glass[0] += [(u, y, back), (u + q, y, back), (u + q, y + h, back), (u, y + h, back)]
                glass[1] += [(p / 8, 0), ((p + 1) / 8, 0), ((p + 1) / 8, 1), (p / 8, 1)]
            if each > 1:
                k.add(trim if not pier else 'panel', *[(x0 + e * q - .06, x0 + e * q + .06, y, y + h, back, back + .12) for e in range(1, each)])
            last = y + h
        k.add('panel' if pier else wall, (x0, x1, last, H - 1.3, back, -.10 if pier else 0))
    V = np.array(glass[0], float)
    k.shape('panes', V, np.arange(len(V)).reshape(-1, 4), smooth=False, uv=np.array(glass[1]))
    if pier:
        for i in range(bays + 1):
            x = min(max(-a + i * B, -a + .32), a - .32)
            up = 1.6 if crown == 'deco' else 0
            k.add(wall, (x - .32, x + .32, base, H + up * .5, 0, .34)).add(trim, (x - .16, x + .16, base + .8, H + up, .34, .50), (x - .36, x + .36, H - 1.0, H - .7, 0, .40))
    elif style == 'brick':
        for j in range(1, n, 3):
            k.add(trim, (-a, a, base + j * f - .04, base + j * f + .16, 0, .10))
    k.add(trim, (-a, a, base - .5, base, 0, .24), (-a, a, H - 1.3, H - .9, -.3, .10)).add(wall, (-a, a, H - .9, H, -.4, 0))
    # the ground floor
    if shop:
        k.add('black', (-a, a, 0, .55, back, .02))
        m = max(2, round(w / 5.4))
        for i in range(m):
            q = w / m
            c = -a + (i + .5) * q
            p = int(r.integers(0, 8))
            k.add('black', (c - q / 2, c - q / 2 + .28, 0, base - .5, back, .10), (c + q / 2 - .28, c + q / 2, 0, base - .5, back, .10), (c - q / 2, c + q / 2, 3.55, base - .5, back, .04))
            quad(k, 'shops', c - q / 2 + .28, c + q / 2 - .28, .55, 3.55, back + .02, (p % 4 / 4, .5 - p // 4 / 2, p % 4 / 4 + .25, 1 - p // 4 / 2))
            name = ('shoes', 'hats', 'cafe', 'gazette')[int(r.integers(0, 4))]
            if r.random() < .7:
                board(k, name, c, 4.32, min(q - .8, 5.2), 1.25, .10, rim=False)
            if awning and i % 2 == 0:
                for e in range(8):
                    x0, x1 = c - q / 2 + .3 + e * (q - .6) / 8, c - q / 2 + .3 + (e + 1) * (q - .6) / 8
                    k.shape(awning if e % 2 else 'cream', np.array([(x0, 3.6, .05), (x1, 3.6, .05), (x1, 2.75, 1.7), (x0, 2.75, 1.7), (x0, 2.4, 1.72), (x1, 2.4, 1.72)]), np.array([(3, 2, 1, 0), (4, 5, 2, 3)]), smooth=False)
    # the crown
    if crown == 'cornice':
        k.add(trim, (-a - .7, a + .7, H - .38, H - .1, -.3, 1.05), (-a - .85, a + .85, H - .1, H + .14, -.3, 1.25), (-a - .2, a + .2, H - 1.0, H - .72, 0, .3))
        k.add(trim, *[(x - .13, x + .13, H - .9, H - .38, 0, .85) for x in np.arange(-a + .3, a, 1.15)])
    elif crown == 'deco':
        for i in range(4):
            q = w * (.30 - .07 * i)
            k.add(wall if i % 2 else trim, (-q, q, H + .7 * i, H + .7 * (i + 1), -1.4, .18 + .05 * i))
        k.add('gilt', *[(x - .09, x + .09, H + .2, H + 2.6 - abs(x) * .28, .36, .52) for x in np.linspace(-w * .08, w * .08, 5)])
    if escape is not None:
        c = X[escape]
        x0, x1 = c - B * .46, c + B * .46
        for j in range(n):
            y = base + j * f + .10
            k.add('iron', (x0, x1, y, y + .06, .02, 1.15), (x0, x1, y + .98, y + 1.03, 1.10, 1.15), (x0, x1, y + .52, y + .56, 1.11, 1.14), (x0, x0 + .05, y + .98, y + 1.03, .02, 1.15), (x1 - .05, x1, y + .98, y + 1.03, .02, 1.15))
            k.add('iron', *[(x, x + .035, y, y + 1.0, 1.11, 1.145) for x in np.arange(x0, x1, .34)])
            if j < n - 1:
                q = 1 if j % 2 else -1
                p0, p1 = np.array((c - q * B * .34, y + .05, .55)), np.array((c + q * B * .34, y + f + .05, .55))
                for z in (.32, .82):
                    k.shape('iron', *tube([p0 + (0, 0, z - .55), p1 + (0, 0, z - .55)], .055, 4))
                k.add('iron', *[(p[0] - .13, p[0] + .13, p[1] - .02, p[1] + .02, .32, .82) for p in (p0 + (p1 - p0) * t for t in np.linspace(.06, .94, 11))])
    if sign:
        name, cy, sw, sh = sign
        board(k, name, 0, cy, sw, sh, .62)
    # the body behind, its sides with a few windows, the roof
    k.add(wall, (-a, a, 0, H - .02, -deep, back)).add('roof', (-a + .3, a - .3, H - .02, H + .02, -deep + .3, back))
    k.add(trim, (-a - .02, -a + .34, H - .3, H + .55, -deep, 0), (a - .34, a + .02, H - .3, H + .55, -deep, 0), (-a, a, H - .3, H + .55, -deep, -deep + .3))
    V, U = [], []
    for q in (-1, 1):
        for j in range(1, n):
            for z in np.arange(-3.2, -deep + 1.5, -3.4):
                if r.random() < side:
                    y, p, x = base + j * f + f * .25, pane(r, .5), q * (a + .02)
                    e = [(x, y, z + .6), (x, y, z - .6), (x, y + 2.0, z - .6), (x, y + 2.0, z + .6)] if q > 0 else [(x, y, z - .6), (x, y, z + .6), (x, y + 2.0, z + .6), (x, y + 2.0, z - .6)]
                    V += e
                    U += [(p / 8, 0), ((p + 1) / 8, 0), ((p + 1) / 8, 1), (p / 8, 1)]
    if V:
        k.shape('panes', np.array(V, float), np.arange(len(V)).reshape(-1, 4), smooth=False, uv=np.array(U))
    for _ in range(3 if deep > 7 else 0):                   # chimneys and the house over the lift
        x, z = r.uniform(-a + 1.5, a - 1.5), r.uniform(-deep + 2, -4)
        k.add(wall, (x - .5, x + .5, H, H + r.uniform(1.6, 3.0), z - .5, z + .5))
    return k


def marquee(k, w, y, out, names, cx=0.0):
    """a theatre's roof of lamps over the pavement, its boards with the evening's play on three sides"""
    k.add('gilt', (cx - w / 2, cx + w / 2, y + 1.9, y + 2.1, 0, out), (cx - w / 2, cx + w / 2, y - .12, y, 0, out)).add('iron', (cx - w / 2 + .1, cx + w / 2 - .1, y, y + 1.9, 0, out - .1))
    board(k, names[0], cx, y + .95, w - .3, 1.8, out + .02, rim=False)
    for q, face in ((-1, '-x'), (1, '+x')):
        board(k, names[1], (1 if face == '-x' else -1) * out / 2, y + .95, out - .3, 1.8, cx + q * (w / 2 + .02), face, rim=False)
    k.add('hall', (cx - w * .42, cx + w * .42, .1, 3.5, .10, .13)).add('gilt', (cx - w * .42, cx + w * .42, 2.7, 2.85, .13, .20), *[(cx + x - .09, cx + x + .09, 0, 3.6, .13, .22) for x in np.linspace(-w * .42, w * .42, 9)])
    P = [(cx + x, y - .16, z) for x in np.arange(-w / 2 + .4, w / 2 - .2, .62) for z in np.arange(.4, out - .1, .62)]
    k.shape('bulb', *repeat(BALL[0] * .10, BALL[1], P))
    for q in (-1, 1):
        k.shape('iron', *tube([(cx + q * w * .38, y + 2.1, out * .8), (cx + q * w * .38, y + 5.6, .1)], .05, 4))


def tank(seed=0):
    """a tank of cedar on its steel legs, as they stand on every roof"""
    k = Kit(M)
    for x in (-1.25, 1.25):
        for z in (-1.25, 1.25):
            k.add('iron', (x - .08, x + .08, 0, 3.6, z - .08, z + .08))
    for z in (-1.25, 1.25):
        for a, b in ((-1, 1), (1, -1)):
            k.shape('iron', *tube([(a * 1.25, .2, z), (b * 1.25, 3.4, z)], .035, 4)).shape('iron', *tube([(z, .2, a * 1.25), (z, 3.4, b * 1.25)], .035, 4))
    k.add('iron', (-1.7, 1.7, 3.5, 3.7, -1.7, 1.7))
    k.shape('wood', *spun([(1.62, 3.7), (1.72, 5.2), (1.66, 7.0)], 22))
    for y in (3.9, 4.5, 5.1, 5.8, 6.6):
        k.shape('iron', *tube([(1.73 * math.cos(q), y, 1.73 * math.sin(q)) for q in np.linspace(0, TAU, 23)], .035, 4))
    k.shape('roof', *spun([(1.95, 6.95), (1.9, 7.05), (.12, 8.5), (.02, 8.8)], 22))
    return k


def skylight(w=4.0, d=2.4):
    """a low house of glass over a stair, a lamp burning below it"""
    k = Kit(M)
    k.add('stone', (-w / 2 - .1, w / 2 + .1, 0, .5, -d / 2 - .1, d / 2 + .1))
    n = 6
    for q in (-1, 1):
        V = np.array([(-w / 2, .5, q * d / 2), (w / 2, .5, q * d / 2), (w / 2, 1.5, 0), (-w / 2, 1.5, 0)])
        k.shape('hall', V, np.array([(0, 1, 2, 3) if q > 0 else (3, 2, 1, 0)]), smooth=False)
        for x in np.linspace(-w / 2, w / 2, n + 1):
            k.shape('iron', *tube([(x, .5, q * (d / 2 + .02)), (x, 1.53, 0)], .035, 4))
        k.shape('iron', *tube([(-w / 2, 1.0, q * (d / 4 + .02)), (w / 2, 1.0, q * (d / 4 + .02))], .03, 4))
    V = np.array([(q * w / 2, y, z) for q in (-1, 1) for y, z in ((.5, -d / 2), (.5, d / 2), (1.5, 0))])
    k.shape('hall', V, np.array([(0, 1, 2), (5, 4, 3)]), smooth=False)
    return k


def scaffold(w, h, legs):
    """the frame of angle iron that carries a sign on a roof"""
    k = Kit(M)
    n, m = max(2, round(w / 2.4)), max(2, round((h + legs) / 2.4))
    X, Y = np.linspace(-w / 2 + .2, w / 2 - .2, n + 1), np.linspace(-h / 2 - legs, h / 2 - .2, m + 1)
    for z in (-.7, -2.1):
        k.add('iron', *[(x - .07, x + .07, Y[0], Y[-1], z - .07, z + .07) for x in X], *[(X[0], X[-1], y - .06, y + .06, z - .06, z + .06) for y in Y[1:]])
    for i in range(n):
        for j in range(m):
            q = (i + j) % 2
            k.shape('iron', *tube([(X[i + q], Y[j], -2.1), (X[i + 1 - q], Y[j + 1], -2.1)], .045, 4))
    for x in X:
        k.shape('iron', *tube([(x, Y[0], -5.0), (x, Y[-1] - h * .25, -2.1)], .06, 4))
    return k


# ---- the Times Tower, and the one with the globe ------------------------------------------------------------------------------

def clock(k, x, y, z, r, face='z'):
    a = np.linspace(0, TAU, 33)
    turn = {'z': 0, '+x': math.pi / 2, '-x': -math.pi / 2}[face]
    q = Kit(M)
    q.shape('dial', np.concatenate([[(0, 0, .02)], np.stack([r * np.cos(a), r * np.sin(a), 0 * a + .02], 1)]), np.array([(0, i + 1, i + 2) for i in range(32)]), smooth=False)
    q.shape('gilt', *tube(np.stack([r * 1.04 * np.cos(a), r * 1.04 * np.sin(a), 0 * a], 1), r * .07, 6))
    for i in range(12):
        t = i / 12 * TAU
        q.shape('black', *tube([(r * .74 * math.sin(t), r * .74 * math.cos(t), .05), (r * .92 * math.sin(t), r * .92 * math.cos(t), .05)], r * .03, 4))
    for t, l, b in ((-1.05, .50, .05), (1.02, .78, .035)):
        q.shape('black', *tube([(0, 0, .08), (r * l * math.sin(t), r * l * math.cos(t), .08)], r * b, 4))
    k.more += turned(q.parts(), turn, (x, y, z))


def times_tower():
    """a slim tower at the end of the square: the news in lamps round its foot, a great sign, a clock, a ball of light on its mast"""
    k = house(19, 32.5, 'terra', 5, 5, 'pier', base=16.0, floor=3.9, lit=.7, trim='white', deep=19, shop=False, crown='flat', side=.0)
    a = 9.5
    for q in (-1, 1):                                       # its sides are fronts too
        s = house(19, 32.5, 'terra', 8 + q, 5, 'pier', base=16.0, floor=3.9, lit=.7, trim='white', deep=2, shop=False, crown='flat', side=.0)
        k.more += turned(s.parts(), q * math.pi / 2, (q * a, 0, -9.5))
    k.add('stone', (-a - .3, a + .3, 0, 9.0, -19.3, .3))
    for i in range(3):
        c = (i - 1) * 5.8
        L = arched(4.2, 6.6, 4.5) + [c, .3]
        k.shape('shops', *filled(L, .34, .3), smooth=False, uv=(lambda q: np.stack([(q[:, 0] - c + 2.1) / 4.2 * .25 + .25 * i, .5 + q[:, 1] / 7.2 * .5], 1))(filled(L, .34, .3)[0][filled(L, .34, .3)[1]].reshape(-1, 3)))
        k.shape('white', *framed(L, .4, .3, .75), smooth=False)
    k.add('white', (-a - .7, a + .7, 9.0, 9.5, -19.7, .9), (-a - .7, a + .7, 13.9, 14.5, -19.7, .9), (-a - .4, a + .4, 14.5, 16.0, -19.4, .4)).add('iron', (-a - .45, a + .45, 9.5, 13.9, -19.45, .45))
    k.add('white', (-a - .9, a + .9, 32.5, 33.0, -19.9, .9), (-a - 1.2, a + 1.2, 33.0, 33.4, -20.2, 1.2))
    k.add('white', *[(x - .15, x + .15, 31.8, 32.5, 0, .8) for x in np.arange(-a + .3, a, .9)])
    # the arcade under the clock
    b = 7.4
    k.add('terra', (-b, b, 33.4, 38.2, -17, -2.1))
    for i in range(5):
        c = (i - 2) * 2.8
        L = arched(1.7, 3.6, 2.7) + [c, 33.7]
        k.shape('hall', *filled(L, -2.05, 33.7), smooth=False).shape('white', *framed(L, .24, -2.1, -1.8), smooth=False)
    k.add('white', *[(x - .18, x + .18, 33.4, 38.0, -2.1, -1.65) for x in (-b + .2, -4.2, -1.4, 1.4, 4.2, b - .2)], (-b - .4, b + .4, 38.0, 38.5, -17.4, -1.6))
    for x in (-a + .5, a - .5):                             # urns at the corners
        k.shape('gilt', *at(spun([(.5, 0), (.3, .4), (.6, 1.1), (.65, 1.6), (.3, 2.1), (.1, 2.7), (.02, 3.0)], 12), x, 33.4, 0))
    c = 5.0
    k.add('terra', (-c, c, 38.5, 43.4, -14.6, -4.2)).add('white', (-c - .3, c + .3, 43.4, 43.9, -14.9, -3.9), *[(q * c - .3, q * c + .3, 38.5, 43.4, -4.3, -3.8) for q in (-1, 1)])
    clock(k, 0, 41.0, -4.15, 1.95)
    for i, (r0, y0, y1) in enumerate(((3.4, 43.9, 45.0), (2.6, 45.0, 46.2))):
        k.shape('terra', *at(spun([(r0, y0), (r0, y1), (.02, y1 + .01)], 8), 0, 0, -9.4), smooth=False)
    k.shape('gilt', *at(spun([(2.0, 46.2), (1.7, 47.0), (.9, 47.8), (.32, 48.3), (.02, 48.5)], 16), 0, 0, -9.4))
    k.shape('steel', *at(spun([(.22, 48), (.12, 55.4), (.02, 55.6)], 8), 0, 0, -9.4))
    k.shape('ball', *at((BALL[0] * 1.25, BALL[1]), 0, 52.4, -9.4))
    k.shape('gilt', *repeat(BALL[0] * .16, BALL[1], [(1.32 * math.cos(q) * math.sin(e), 52.4 + 1.32 * math.cos(e), -9.4 + 1.32 * math.sin(q) * math.sin(e)) for e in (.7, 1.25, 1.9, 2.45) for q in np.arange(8) / 8 * TAU]))
    return k


def globe_tower():
    """a theatre's tower that draws in step by step to a clock and a globe of glass"""
    k = house(32, 30, 'lime', 71, 9, 'pier', floor=3.7, lit=.66, deep=26, crown='deco', awning=None)
    marquee(k, 13, 4.6, 5.0, ('marquee', 'marquee2'))
    x0, x1, z0, z1, y = -13.0, 13.0, -24.0, -3.0, 30.0
    r = np.random.default_rng(3)
    for i, h in enumerate((4.6, 4.0, 3.4)):
        k.add('lime', (x0, x1, y, y + h, z0, z1)).add('stone', (x0 - .1, x1 + .1, y + h - .5, y + h + .25, z0 - .1, z1 + .1))
        n = max(3, round((x1 - x0) / 2.6))
        for j in range(n + 1):
            x = x0 + (x1 - x0) * j / n
            k.add('stone', (x - .22, x + .22, y, y + h + .8, z1 - .1, z1 + .22))
            if j < n:
                m = x + (x1 - x0) / n / 2
                p = pane(r, .8)
                quad(k, 'panes', m - .55, m + .55, y + .6, y + h - .9, z1 + .03, (p / 8, 0, (p + 1) / 8, 1))
        m = max(3, round((z1 - z0) / 2.6))
        for q, face in ((-1, '-x'), (1, '+x')):
            for j in range(m):
                z = z0 + (z1 - z0) * (j + .5) / m
                p = pane(r, .8)
                c = -z if face == '+x' else z
                quad(k, 'panes', c - .55, c + .55, y + .6, y + h - .9, (x1 if q > 0 else x0) + q * .03, (p / 8, 0, (p + 1) / 8, 1), face)
        y += h
        x0, x1, z0, z1 = x0 + 3.0, x1 - 3.0, z0 + 2.7, z1 - 2.7
    c = (z0 + z1) / 2
    k.add('lime', (-4.2, 4.2, y, y + 5.6, c - 4.2, c + 4.2)).add('stone', (-4.6, 4.6, y + 5.6, y + 6.1, c - 4.6, c + 4.6), *[(x - .35, x + .35, y, y + 6.8, z - .35, z + .35) for x in (-4.2, 4.2) for z in (c - 4.2, c + 4.2)])
    clock(k, 0, y + 2.9, c + 4.22, 2.2)
    clock(k, 4.22, y + 2.9, c, 2.2, '+x')
    clock(k, -4.22, y + 2.9, c, 2.2, '-x')
    k.shape('lime', *at(spun([(2.9, 0), (2.9, .9), (2.1, 1.0), (2.1, 1.7), (1.4, 1.8), (1.4, 2.2)], 8), 0, y + 6.1, c), smooth=False)
    k.shape('globe', *at((spun([(.02, -1), (.38, -.92), (.71, -.71), (.92, -.38), (1, 0), (.92, .38), (.71, .71), (.38, .92), (.02, 1)], 20)[0] * 2.0, spun([(0, 0)] * 9, 20)[1]), 0, y + 10.1, c))
    for q in np.arange(4) / 4 * math.pi:
        k.shape('gilt', *tube([(2.05 * math.cos(q) * math.cos(t), y + 10.1 + 2.05 * math.sin(t), c + 2.05 * math.sin(q) * math.cos(t)) for t in np.linspace(0, TAU, 25)], .06, 4))
    return k


# ---- the towers far off -------------------------------------------------------------------------------------------------------

def lights(k, faces, rng, share=.45, dx=2.6, dy=3.4, size=(1.1, 1.7), hue=((1.0, .62, .26), (1.0, .74, .40), (.80, .84, .82))):
    """the windows of upright faces, a share of them lit: (x0, z0, x1, z1, y0, y1), seen with x0 on the left"""
    V, C = [], []
    for x0, z0, x1, z1, y0, y1 in faces:
        l = math.hypot(x1 - x0, z1 - z0)
        n, m = int((l - .8) / dx), int((y1 - y0 - .8) / dy)
        if n < 1 or m < 1:
            continue
        ux, uz = (x1 - x0) / l, (z1 - z0) / l
        nx, nz = -uz, ux
        i, j = np.meshgrid(np.arange(n), np.arange(m))
        on = rng.random(i.shape) < share * (.55 + .9 * rng.random((m, 1)))
        s, y = ((i.ravel() + .5 - n / 2) * dx + l / 2), y0 + .8 + (j.ravel() + .2) * dy
        for a, b in ((-1, 0), (1, 0), (1, 1), (-1, 1)):
            q = s + a * size[0] / 2
            V.append(np.stack([x0 + ux * q + nx * .06, y + b * size[1], z0 + uz * q + nz * .06], 1))
        c = np.array(hue)[rng.choice(len(hue), on.size, p=(.5, .35, .15))] * rng.uniform(.4, 1.5, (on.size, 1))
        C += [np.where(on.reshape(-1, 1), c, (.050, .040, .070))] * 4
    if V:
        g = [np.stack(V[i:i + 4], 1).reshape(-1, 3) for i in range(0, len(V), 4)]
        h = [np.stack(C[i:i + 4], 1).reshape(-1, 3) for i in range(0, len(C), 4)]
        g, h = np.concatenate(g), np.concatenate(h)
        k.shape('window', g, np.arange(len(g)).reshape(-1, 4), smooth=False, col=h)
    return k


def around(w, d, y0, y1):
    """the four sides of a block for lights(), each with its left end first as one looks at it"""
    a, b = w / 2, d / 2
    return [(-a, b, a, b, y0, y1), (a, b, a, -b, y0, y1), (a, -b, -a, -b, y0, y1), (-a, -b, -a, b, y0, y1)]


def far_tower(w, d, h, seed, crown='steps', stuff='dusk'):
    """a tower of the skyline, drawing in as it rises; crowns: steps, pyramid (gilt), lantern, flat"""
    k, r = Kit(M), np.random.default_rng(seed)
    y, F = -40.0, []
    for i, t in enumerate((.62, .82, .94, 1.0)):
        y1 = h * t
        k.add(stuff, (-w / 2, w / 2, y, y1, -d / 2, d / 2))
        F += around(w, d, max(y, 6), y1)
        for q in (-1, 1):
            k.add('pale', *[(q * w * e - .22, q * w * e + .22, max(y, 0), y1 + .5, d / 2, d / 2 + .25) for e in (.12, .30, .47)])
        y, w, d = y1, w * .76, d * .76
    lights(k, F, r)
    w, d = w / .76, d / .76
    if crown == 'pyramid':
        k.shape('crown', np.array([(-w / 2, h, -d / 2), (w / 2, h, -d / 2), (w / 2, h, d / 2), (-w / 2, h, d / 2), (0, h + w * 1.15, 0)]), np.array([(3, 2, 4), (2, 1, 4), (1, 0, 4), (0, 3, 4)]), smooth=False)
        k.shape('crown', *spun([(.3, h + w * 1.0), (.12, h + w * 1.5), (.02, h + w * 1.62)], 6)).add('crown', (-w / 2 - .3, w / 2 + .3, h - .4, h + .5, -d / 2 - .3, d / 2 + .3))
    elif crown == 'steps':
        for i in range(4):
            q = .42 - .10 * i
            k.add('crown', (-w * q, w * q, h + 1.5 * i, h + 1.5 * (i + 1), -d * q, d * q))
        k.shape('crown', *spun([(.35, h + 6), (.15, h + 11), (.02, h + 13)], 6))
    elif crown == 'lantern':
        k.shape('hall', *spun([(w * .30, h), (w * .30, h + 3.4), (.02, h + 3.41)], 10), smooth=False).shape('crown', *spun([(w * .36, h + 3.4), (w * .30, h + 4.6), (w * .10, h + 6.6), (.2, h + 8), (.02, h + 11)], 10))
        k.add('crown', *[(w * .34 * math.cos(q) - .2, w * .34 * math.cos(q) + .2, h, h + 3.5, w * .34 * math.sin(q) - .2, w * .34 * math.sin(q) + .2) for q in np.arange(10) / 10 * TAU])
    return k


def sunburst_tower():
    """the crown of steel arches, one within the other and higher, with lit triangles along their rims, and the needle on it;
    15.5 m wide, its shoulders at 0, the needle's end at 48"""
    k, r = Kit(M), np.random.default_rng(30)
    w = 15.5
    k.add('pale', (-w / 2, w / 2, -60, 0, -w / 2, w / 2))
    k.add('steel', *[(q * w / 2 - .5, q * w / 2 + .5, -60, .6, e * w / 2 - .5, e * w / 2 + .5) for q in (-1, 1) for e in (-1, 1)], (-w / 2 - .4, w / 2 + .4, -9.2, -8.4, -w / 2 - .4, w / 2 + .4), (-w / 2 - .4, w / 2 + .4, -.5, .4, -w / 2 - .4, w / 2 + .4))
    lights(k, around(w, w, -58, -10), r, .6, 2.1, 3.0, (.95, 1.7))
    for q in (-1, 1):                                       # heads of eagles at the corners
        for e in (-1, 1):
            k.shape('steel', *tube([(q * w * .50, -8.6, e * w * .50), (q * (w * .50 + 1.5), -8.2, e * (w * .50 + 1.5)), (q * (w * .50 + 2.5), -8.7, e * (w * .50 + 2.5))], [.75, .55, .12], 7))
    y, W, H = 0.0, w * .98, 12.4
    for i in range(7):
        n = 26
        t = np.linspace(0, math.pi, n + 1)
        L = np.stack([-W / 2 * np.cos(t), y + H * np.sin(t) ** .80], 1)
        for turn in (0, math.pi / 2):
            q = Kit(M)
            q.shape('steel', *filled(L, W / 2 - .02, y), smooth=False).shape('steel', *filled(L[::-1], -W / 2 + .02, y), smooth=False)
            V = np.concatenate([np.concatenate([L, np.full((n + 1, 1), z)], 1) for z in (-W / 2, W / 2)])
            j = np.arange(n)
            q.shape('steel', V, np.stack([j, j + n + 1, j + n + 2, j + 1], 1))
            for z, e in ((W / 2 + .06, 1), (-W / 2 - .06, -1)):
                k0 = []
                for u in np.linspace(.13, .87, 11 - i):     # the triangles, their points outward
                    a = u * math.pi
                    c, s_ = -math.cos(a), math.sin(a) ** .80
                    P = np.array((c * W / 2, y + H * s_)) * 1.0
                    M0 = np.array((0, y))
                    d = P - M0
                    l = np.linalg.norm(d)
                    d /= l
                    p = np.array((-d[1], d[0]))
                    b = M0 + d * l * .70
                    k0 += [(*(b + p * W * .052), z), (*(b - p * W * .052), z), (*(M0 + d * l * .93), z)]
                T = np.arange(len(k0)).reshape(-1, 3)
                q.shape('tri', np.array(k0), T if e < 0 else T[:, ::-1], smooth=False)
            k.more += turned(q.parts(), turn)
        y, W, H = y + H * .36, W * .80, H * .90
    k.shape('steel', *spun([(1.5, y - 1), (1.1, y + 4), (.55, y + 9), (.30, y + 13), (.10, 46), (.02, 48)], 8), smooth=False)
    return k


def mast_tower():
    """the tallest: a shaft of stone and steel with ribs of light, and on it the mast for the airships; its shoulders at 0, 16 m
    wide, the mast's end at 38"""
    k, r = Kit(M), np.random.default_rng(31)
    F = []
    for w, d, y0, y1 in ((26, 20, -70, -26), (21, 17, -26, -8), (16, 14, -8, 0), (12, 11, 0, 4.2), (9.0, 9.0, 4.2, 6.6)):
        k.add('pale', (-w / 2, w / 2, y0, y1, -d / 2, d / 2)).add('steel', *[(x - .16, x + .16, y0, y1 + .5, d / 2, d / 2 + .3) for x in np.arange(-w / 2 + .6, w / 2, 1.9)], *[(q * w / 2 - .15, q * w / 2 + .15, y0, y1 + .5, z - .16, z + .16) for q in (-1, 1) for z in np.arange(-d / 2 + .6, d / 2, 1.9)])
        F += around(w, d, y0, y1)
    lights(k, F, r, .72, 1.9, 2.6, (.85, 1.5))
    k.shape('mast', *spun([(3.1, 6.6), (2.9, 17.4), (.02, 17.41)], 12), smooth=False)
    for q in np.arange(4) / 4 * TAU + math.pi / 4:          # the four wings along it
        c, s_ = math.cos(q), math.sin(q)
        L = np.array([(2.2, 6.6), (5.0, 6.6), (4.6, 10.0), (3.7, 13.0), (3.3, 16.4), (2.2, 17.6)])
        V = np.concatenate([np.stack([L[:, 0] * c - e * s_, L[:, 1], L[:, 0] * s_ + e * c], 1) for e in (-.4, .4)])
        n = len(L)
        k.shape('steel', V, np.array([tuple(range(n))[::-1], tuple(range(n, 2 * n))]), smooth=False)
        k.shape('steel', V, np.array([(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]), smooth=False)
    k.shape('steel', *spun([(3.5, 17.4), (3.5, 18.2), (3.0, 18.4), (3.0, 19.0)], 16)).shape('hall', *spun([(2.7, 18.9), (2.7, 20.8)], 16)).shape('steel', *spun([(3.0, 20.8), (2.5, 22.2), (1.5, 24.4), (.9, 25.4), (.5, 26.5), (.3, 32), (.08, 38), (.02, 38.4)], 16))
    return k


# ---- the street ----------------------------------------------------------------------------------------------------------------

def lamp():
    """a post of cast iron that bends over like a shepherd's crook"""
    k = Kit(M)
    k.shape('iron', *spun([(.34, 0), (.34, .3), (.22, .4), (.24, 1.0), (.13, 1.2), (.09, 1.6), (.075, 6.2)], 9))
    a = np.linspace(math.pi, -.25, 12)
    k.shape('iron', *tube([(0, 6.0, 0)] + [(.75 + .75 * math.cos(t), 6.2 + .85 * math.sin(t), 0) for t in a], .055, 5))
    k.shape('iron', *tube([(0, 5.2, 0), (.35, 5.7, 0), (.55, 6.4, 0), (.3, 6.7, 0)], .03, 4))
    k.shape('iron', *at(spun([(.02, .42), (.12, .36), (.20, .16), (.32, .08), (.34, .04)], 10), 1.48, 5.55, 0)).shape('lantern', *at((BALL[0] * [.20, .27, .20], BALL[1]), 1.48, 5.42, 0))
    return k.mesh('lamp')


def wheel(k, x, y, z, r, w):
    V, F = spun([(.02, -.5), (.78, -.5), (1.0, -.42), (1.0, .42), (.78, .5), (.02, .5)], 14)
    k.shape('tyre', V[:, [1, 0, 2]] * [w, r, r] + [x, y, z], F[:, ::-1])
    V, F = spun([(.02, -.56), (.60, -.54), (.62, .54), (.02, .56)], 10)
    k.shape('steel', V[:, [1, 0, 2]] * [w, r, r] + [x, y, z], F[:, ::-1])


def car(body='cab', roof='black', cab=True):
    """a sedan of 1930, or a cab with its lamp and a band of squares"""
    k = Kit(M)
    k.add('black', (-.62, .62, .34, .52, -2.0, 2.05))
    V, F = slabs([(-.70, .70, .50, 1.10, -1.95, .62)], .02)[:2]
    k.shape(body, V, F, smooth=False)
    V, F = slabs([(-.68, .68, 1.10, 1.74, -1.78, .52)], .10)[:2]
    k.shape(body, V, F, smooth=False)
    V, F = slabs([(-.62, .62, 1.72, 1.84, -1.72, .46)], .22)[:2]
    k.shape(roof, V, F, smooth=False)
    q = np.linspace(0, math.pi, 9)                          # the bonnet, a half round
    L = np.stack([-.46 * np.cos(q), .72 + .42 * np.sin(q) ** .7], 1)
    V = np.concatenate([np.concatenate([L * s_ + [0, .72 * (1 - s_)], np.full((9, 1), z)], 1) for z, s_ in ((.60, 1.12), (1.92, .92))])
    j = np.arange(8)
    k.shape(body, V, np.stack([j, j + 9, j + 10, j + 1], 1)).add(body, (-.44, .44, .5, .74, .6, 1.92)).add('steel', (-.40, .40, .56, 1.10, 1.92, 1.98))
    k.add('glazing', *[(s_ * .695 - .01, s_ * .695 + .01, 1.16, 1.60, z0, z1) for s_ in (-1, 1) for z0, z1 in ((-1.58, -1.02), (-.94, -.30), (-.22, .36))], (-.52, .52, 1.18, 1.62, .47, .50), (-.42, .42, 1.24, 1.56, -1.80, -1.77))
    for s_ in (-1, 1):
        for z in (1.34, -1.28):
            wheel(k, s_ * .74, .36, z, .36, .20)
            k.shape(body if not cab else 'black', *tube([(s_ * .76, .40, z - .56), (s_ * .78, .70, z - .36), (s_ * .78, .82, z), (s_ * .78, .70, z + .38), (s_ * .76, .44, z + .58)], [.10, .15, .17, .15, .07], 6))
        k.add('black', (s_ * .74 - .16, s_ * .74 + .16, .36, .42, -.8, .85))
        k.shape('headlamp', *at((BALL[0] * .13, BALL[1]), s_ * .44, .98, 2.02)).shape('tail', *at((BALL[0] * .075, BALL[1]), s_ * .60, .80, -2.02))
        if cab:
            k.add('black', *[(s_ * .705 - .01, s_ * .705 + .01, .98 + .06 * (i % 2), 1.04 + .06 * (i % 2), -1.9 + i * .13, -1.77 + i * .13) for i in range(19)])
    k.add('steel', (-.80, .80, .44, .52, 2.10, 2.16), (-.78, .78, .44, .52, -2.16, -2.10))
    if cab:
        k.add('hall', (-.22, .22, 1.86, 2.02, -.1, .12))
    return k.mesh('car')


def streetcar():
    k = Kit(M)
    k.add('red', (-1.2, 1.2, .5, 1.5, -6, 6)).add('cream', (-1.2, 1.2, 1.5, 2.75, -6, 6), (-1.15, 1.15, 2.75, 2.95, -6.1, 6.1)).add('roof', (-.8, .8, 2.95, 3.35, -5, 5)).add('black', (-1.0, 1.0, .15, .5, -5.2, 5.2))
    k.add('hall', *[(s_ * 1.21 - .01, s_ * 1.21 + .01, 1.66, 2.5, z, z + .95) for s_ in (-1, 1) for z in np.arange(-5.7, 5.2, 1.18)], *[(x - .29, x + .29, 1.70, 2.42, q * 6.01 - .01, q * 6.01 + .01) for x in (-.72, 0, .72) for q in (-1, 1)], (-.55, .55, 2.98, 3.22, 5.02, 5.05), *[(s_ * .81 - .01, s_ * .81 + .01, 3.02, 3.24, z, z + .7) for s_ in (-1, 1) for z in np.arange(-4.7, 4.4, 1.0)])
    k.shape('headlamp', *at((BALL[0] * .17, BALL[1]), 0, 1.15, 6.05)).shape('iron', *tube([(0, 3.4, -1), (0, 5.6, -6.4)], .04, 4)).add('black', (-1.0, 1.0, .3, .5, 6.0, 6.35), (-.6, .6, 3.35, 3.5, -1.4, -.6)).add('cream', (-1.22, 1.22, 1.44, 1.54, -6.03, 6.03), (-.7, .7, .78, 1.0, 6.0, 6.03))
    for z in (-3.6, -2.4, 2.4, 3.6):
        for s_ in (-1, 1):
            wheel(k, s_ * .95, .36, z, .36, .16)
    return k.mesh('streetcar')


def bus():
    """an open-topped coach of two decks"""
    k = Kit(M)
    k.add('green', (-1.1, 1.1, .5, 1.45, -4, 3.4), (-1.1, 1.1, 2.55, 3.5, -4, 3.4)).add('cream', (-1.1, 1.1, 1.45, 1.6, -4, 3.4), (-1.1, 1.1, 2.4, 2.55, -4, 3.4), (-1.1, 1.1, 1.6, 2.4, -3.9, 3.3)).add('green', (-.6, .6, .6, 1.4, 3.4, 4.7))
    k.add('hall', *[(s_ * 1.105 - .01, s_ * 1.105 + .01, 1.64, 2.36, z, z + .9) for s_ in (-1, 1) for z in np.arange(-3.7, 3.0, 1.1)], (-.9, .9, 1.64, 2.36, 3.4, 3.42), (-.8, .8, 3.0, 3.34, 3.4, 3.44))
    for z in (-2.6, 2.6):
        for s_ in (-1, 1):
            wheel(k, s_ * .98, .5, z, .5, .24)
    for s_ in (-1, 1):
        k.shape('headlamp', *at((BALL[0] * .16, BALL[1]), s_ * .6, 1.1, 4.72)).shape('tail', *at((BALL[0] * .09, BALL[1]), s_ * .9, .9, -4.02))
    for i in range(14):
        V, F = BALL
        k.shape('black', *at((V * [.17, .3, .15], F), (i % 4 - 1.5) * .5, 3.62, -3.4 + (i // 4) * 1.9 + .2 * (i % 3)))
        k.shape('skin', *at((V * [.10, .13, .11], F), (i % 4 - 1.5) * .5, 4.0, -3.4 + (i // 4) * 1.9 + .2 * (i % 3)))
    return k.mesh('bus')


def kiosk():
    """the way down to the underground trains: iron and glass under a scaled roof"""
    k = Kit(M)
    k.add('iron', *[(x - .06, x + .06, 0, 2.9, z - .06, z + .06) for x in (-1.3, 1.3) for z in (-2.4, -.8, .8, 2.4)], (-1.36, 1.36, 0, .8, -2.44, -2.36), (-1.36, -1.26, 0, .8, -2.4, 2.4), (1.26, 1.36, 0, .8, -2.4, 2.4), (-1.5, 1.5, 2.85, 3.0, -2.6, 2.6))
    k.add('hall', (-1.24, 1.24, .82, 2.8, -2.38, -2.34), (-1.30, -1.27, .82, 2.8, -2.3, 2.3), (1.27, 1.30, .82, 2.8, -2.3, 2.3))
    q = np.linspace(0, math.pi, 11)
    L = np.stack([-1.5 * np.cos(q), 3.0 + 1.0 * np.sin(q)], 1)
    V = np.concatenate([np.concatenate([L, np.full((11, 1), z)], 1) for z in (-2.6, 2.6)])
    j = np.arange(10)
    k.shape('copper', V, np.stack([j, j + 11, j + 12, j + 1], 1)).shape('copper', *filled(L, 2.6, 3.0), smooth=False)
    return k.mesh('kiosk')


COATS = np.array([(.030, .028, .034), (.10, .07, .05), (.16, .12, .08), (.045, .055, .08), (.09, .035, .035), (.22, .19, .15), (.05, .07, .055)])
BRIGHT = np.array([(.34, .035, .05), (.03, .13, .10), (.26, .15, .035), (.09, .035, .15), (.46, .41, .33), (.035, .08, .17)])


def people(many, P, turn, seed):
    """men in overcoats and soft hats, women in coats with a cloche, children"""
    r = np.random.default_rng(seed)
    P, turn = np.asarray(P, float).reshape(-1, 3), np.broadcast_to(turn, (len(P),))
    kind = r.choice(4, len(P), p=(.38, .34, .12, .16))
    for j in range(4):
        on = kind == j
        if not on.any():
            continue
        n, tall = on.sum(), (1.02, .95, 1.0, .68)[j]
        q = folk.person(arms=(('down', 'down'), ('fold', 'down'), ('down', 'hold'), ('wave', 'down'))[j], long=j != 3, hair='short', seed=180 + j, cell=.030)
        v, f = np.array(q['cloth'][0]), q['cloth'][1]
        low = np.clip((1.0 - v[:, 1]) / .9, 0, 1)
        v[:, 0] *= 1.06 + low * (.18 if j == 1 else .10)
        coat = np.where(r.random((n, 1)) < (.08, .42, .1, .6)[j], BRIGHT[r.integers(0, len(BRIGHT), n)], COATS[r.integers(0, len(COATS), n)]) * r.uniform(.8, 1.3, (n, 1))
        if j != 3:                                          # the hem ends below the knee
            v[:, 1] = np.where(v[:, 1] < .36, .36 + (v[:, 1] - .36) * .12, v[:, 1])
        many(mesh('coat', [(v, f, M['cloth'], {'smooth': True})]), P[on], turn[on], tall, coat)
        head = q['hair'][0].mean(0)
        V, F = q['skin']
        legs = V[F].mean(1)[:, 1] < .62
        rest = [(V, F[~legs], M['skin'], {'smooth': True}), (V * [1.2, 1, 1.2], F[legs], M['black'], {'smooth': True})]
        many(mesh('rest', rest + ([(*slabs([(s_ * .085 - .06, s_ * .085 + .06, 0, .40, -.07, .10)])[:2], M['black'], {}) for s_ in (-1, 1)] if j != 3 else [])), P[on], turn[on], tall)
        hat = {0: [(.02, .19), (.075, .18), (.105, .10), (.108, .045), (.19, .030), (.185, .015), (.10, .010)], 1: [(.02, .17), (.09, .14), (.125, .05), (.135, -.03), (.15, -.06)]}.get(j if j < 2 else 0 if j == 2 else 1)
        many(mesh('hat', [(*at(spun(hat, 14), *head), M['cloth'], {'smooth': True})]), P[on], turn[on], tall, coat * .8)
