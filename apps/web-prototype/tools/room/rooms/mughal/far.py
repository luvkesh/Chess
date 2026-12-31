"""The gardens of the Taj Mahal by moonlight, seen from a pavilion at the end of the long pool:
    /opt/bv/bin/python rooms/mughal/far.py OUT SKY SAMPLES SCALE LAYERS ART     ART holds what pictures.js drew
Layers (far.json): front, the mausoleum on its terrace with the two red buildings beside it, and the garden before it;
side, the rest of the garden to the right and behind, up to the great gate (the game turns it over for the left).
All is told in metres from the table, the garden's ground at 0. The pool itself is left open: there the game's own
water shows, up to the marble tank in the middle of the garden."""
import math, os, sys
import numpy as np
import bpy
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'))
import vista as W
from vista import look, BIG, FINE, material, mesh, slabs, heap, spun, f32, TAU, Kit, turned, arched, filled, holed, reveal, framed, cypress

U, BASE, EYE = 5.6, -9.6, (0.0, 5.5, 0.0)                 # units a metre, the garden's ground, where it is painted from
MOON = (.62, .56, .55)                                    # the light on the marble comes over our right shoulder; the moon one sees gives the edges
POOL, POOL1 = 17.5 / U, -98.0                             # half the pool's width, and where the tank ends it
TAJ, WIDE = -330.0, 150.0                                 # the mausoleum's middle; half the garden's width


def put(me, x, y, z, turn=0.0, size=1.0, layer='both'):
    return W.put(me, (x * U, BASE + y * U, z * U), turn, size * U, layer=layer)


def many(me, P, turn, size=1.0, tint=(1, 1, 1), layer='both'):
    P = np.asarray(P, float).reshape(-1, 3)
    return W.scatter(me, P * U + [0, BASE, 0], turn, np.asarray(size) * U, tint, layer)


def moved(v, x=0, y=0, z=0):
    return np.asarray(v) + np.array([x, y, z], f32)


# ---- parts of the mausoleum -------------------------------------------------------------------------------------------
DOME = [(.84, 0), (.90, .045), (.965, .12), (.997, .21), (1.0, .28), (.975, .37), (.90, .485), (.775, .605), (.60, .72), (.42, .81), (.25, .885), (.12, .945), (.045, .99), (.02, 1.02)]      # a bulb: radius, height (of 1.85 radii)


def onion(kit, x, y, z, r, seg=40, stuff='marble', ribs=0):
    v, f = spun([(a * r, b * r * 1.85) for a, b in DOME], seg)
    kit.shape(stuff, moved(v, x, y, z), f)
    v, f = spun([(r * .30, r * 1.55), (r * .40, r * 1.60), (r * .27, r * 1.70), (r * .10, r * 1.82), (r * .06, r * 1.90)], max(12, seg // 2))      # the lotus turned over on its head
    kit.shape(stuff, moved(v, x, y, z), f)
    q = r * .62                                            # the finial: balls on a rod, a crescent, a point
    v, f = spun([(.035, 0), (.06, .10), (.14, .20), (.06, .30), (.04, .34), (.10, .42), (.045, .50), (.03, .55), (.07, .62), (.03, .69), (.02, .80), (.004, 1.0)], 10)
    kit.shape('gold', moved(v * q * np.array([1.0, 1.15, 1.0]), x, y + r * 1.88, z), f)


def kiosk(kit, x, y, z, r, h, n=8, stuff='marble', dome=.86, arches=True):
    """a chhatri: a dome on columns under a wide eave"""
    a = (np.arange(n) + .5) / n * TAU
    v, f = heap([(moved(q[0], x + math.cos(b) * r, y, z + math.sin(b) * r), q[1]) for b in a for q in [spun([(r * .085, 0), (r * .085, h * .06), (r * .058, h * .10), (r * .05, h * .80), (r * .10, h)], 8)]])
    kit.shape(stuff, v, f)
    if arches:
        w = 2 * r * math.sin(math.pi / n)
        line = arched(w * .84, h * .30, h * .02, 'cusped', 6, 5, .07)
        parts = []
        for b in a + math.pi / n:
            V, F, _ = holed(-w / 2, w / 2, h * .34, line, 0)
            c, s = math.cos(b), math.sin(b)
            V = np.stack([x + c * r * .92 - V[:, 0] * s, y + h * .70 + V[:, 1], z + s * r * .92 + V[:, 0] * c], 1)
            parts.append((V, F[:, ::-1]))
        kit.shape(stuff, *heap(parts), smooth=False)
    v, f = spun([(r * 1.02, h), (r * 1.42, h - h * .07), (r * 1.44, h - h * .05), (r * 1.10, h + h * .10), (r * 1.02, h + h * .12), (r * 1.02, h + h * .30), (r * dome, h + h * .32)], n * 3)
    kit.shape(stuff, moved(v, x, y, z), f, smooth=False)
    onion(kit, x, y + h * 1.32, z, r * dome, 24, stuff if stuff == 'marble' else 'marble')


def alcove(kit, x, y, z, w, h, deep, lit, W0, H0, art='bay'):
    """one of the arched recesses, in its panel W0 wide and H0 high"""
    line = arched(w, h, h * .60, 'pointed', 14)
    v, f, u = holed(-W0 / 2, W0 / 2, H0, line, 0)
    kit.shape(art, moved(v, x, y, z), f, smooth=False, uv=(u + [W0 / 2, 0]) / [W0, H0])
    v, f = reveal(line, -deep, 0)
    kit.shape('inner', moved(v, x, y, z), f)
    v, f = filled(line, -deep)
    kit.shape('inner', moved(v, x, y, z), f, smooth=False)
    v, f = framed(line, w * .045, 0, .10)
    kit.shape('marble', moved(v, x, y, z), f, smooth=False)
    q = arched(w * .40, h * .52, h * .34, 'pointed', 8)
    v, f = filled(q, -deep + .05)
    kit.shape(lit, moved(v, x, y + (0 if lit == 'warm' else h * .02), z), f, smooth=False)
    v, f = framed(q, w * .05, -deep, -deep + .16)
    kit.shape('marble', moved(v, x, y, z), f, smooth=False)


def facade(M):
    """one side: the great arch in the middle, two storeys of alcoves beside it; its wall at z = 0, looking to +z"""
    k = Kit(M)
    w, h = 12.6, 20.0
    line = arched(w, h, 12.2, 'pointed', 24)
    v, f, u = holed(-10.2, 10.2, 33.0, line, 1.2)
    k.shape('pishtaq', v, f, smooth=False, uv=(u + [10.2, 0]) / [20.4, 33.0])
    v, f = reveal(line, -5.4, 1.2)
    k.shape('inner', v, f)
    v, f = filled(line, -5.4)
    k.shape('inner', v, f, smooth=False)
    v, f = framed(line, .55, 1.2, 1.5)
    k.shape('marble', v, f, smooth=False)
    for y, a, b, lit in ((0, 4.2, 8.2, 'warm'), (9.6, 4.0, 7.0, 'dim')):       # the door, and the window over it, both of pierced marble with lamps behind
        q = arched(a, b, b * .58, 'pointed', 10)
        k.shape(lit, *(lambda e: (moved(e[0], 0, y, 0), e[1]))(filled(q, -5.3)), smooth=False)
        k.shape('marble', *(lambda e: (moved(e[0], 0, y, 0), e[1]))(framed(q, .5, -5.4, -5.0)), smooth=False)
        k.add('jali', *[(x - .05, x + .05, y, y + b * .62, -5.28, -5.2) for x in np.linspace(-a / 2, a / 2, 9)[1:-1]], *[(-a / 2, a / 2, y + e - .05, y + e + .05, -5.28, -5.2) for e in np.linspace(0, b * .62, 9)[1:]])
    k.add('marble', (-10.2, -9.9, 0, 33, -1, 1.2), (9.9, 10.2, 0, 33, -1, 1.2), (-10.2, 10.2, 32.4, 33.0, -1.4, 1.45), (-10.2, 10.2, 0, .8, 1.2, 1.4))
    for x in np.linspace(-9.8, 9.8, 23):
        k.shape('marble', *(lambda e: (moved(e[0], x, 33.0, .9), e[1]))(filled(arched(.72, 1.1, .3, 'pointed', 4), .1)), smooth=False)
    for q in (-1, 1):
        for y, lit in ((0, 'dim'), (10.75, 'dark')):
            alcove(k, q * 15.42, y, 0, 6.3, 8.6, 2.7, lit, 10.45, 10.75)
        k.add('marble', (min(q * 10.2, q * 20.65), max(q * 10.2, q * 20.65), 21.5, 22.1, -1.2, .35), (min(q * 10.2, q * 20.65), max(q * 10.2, q * 20.65), 10.55, 10.95, 0, .14), (min(q * 10.2, q * 20.65), max(q * 10.2, q * 20.65), 0, .8, 0, .2))
        for x in np.linspace(10.6, 20.4, 12):
            k.shape('marble', *(lambda e: (moved(e[0], q * x, 22.1, .1), e[1]))(filled(arched(.72, 1.0, .3, 'pointed', 4), .1)), smooth=False)
        for x, top in ((10.2, 37.6), (20.65, 27.0)):                          # the slender turrets at the edges
            v, f = spun([(.56, 0), (.56, 1), (.46, 1.2), (.44, top - 3.6), (.62, top - 3.3), (.50, top - 3.0), (.40, top - 2.6), (.66, top - 1.9), (.60, top - 1.4), (.22, top - .7), (.05, top)], 10)
            k.shape('chevron', moved(v, q * x, 0, .9 if x < 12 else .1), f)
    return k


def corner(M):
    k = Kit(M)
    for y, lit in ((0, 'dim'), (10.75, 'dark')):
        alcove(k, 0, y, 0, 6.3, 8.6, 2.7, lit, 11.3, 10.75)
    k.add('marble', (-5.65, 5.65, 21.5, 22.1, -1.2, .35), (-5.65, 5.65, 10.55, 10.95, 0, .14), (-5.65, 5.65, 0, .8, 0, .2))
    for x in np.linspace(-5.2, 5.2, 12):
        k.shape('marble', *(lambda e: (moved(e[0], x, 22.1, .1), e[1]))(filled(arched(.72, 1.0, .3, 'pointed', 4), .1)), smooth=False)
    return k


def minaret(M):
    k = Kit(M)
    P = [(3.1, 0), (3.1, .9), (2.85, 1.1), (2.80, 2.6)]
    cuts = [13.0, 24.6, 35.0]
    for i, y in enumerate(cuts):
        r = 2.80 - .34 * (i + 1)
        P += [(r + .05, y - 1.5), (r + .30, y - 1.0), (r + .78, y - .35), (r + .86, y - .3), (r + .86, y + .05), (r - .05, y + .05)]
    v, f = spun(P, 28)
    k.shape('joints', v, f)
    for i, y in enumerate(cuts):                                             # the railings
        r = 2.80 - .34 * (i + 1) + .80
        v, f = spun([(r, y), (r, y + .95), (r - .12, y + .95), (r - .12, y)], 28)
        k.shape('marble', v, f, smooth=False)
    kiosk(k, 0, 35.05, 0, 1.75, 2.9, 8, dome=.98)
    return k.mesh('minaret')


def mausoleum(M):
    k = Kit(M)
    F, C = facade(M).parts(), corner(M).parts()
    more = []
    for i in range(4):
        a = i * math.pi / 2
        more += turned(F, a, (math.sin(a) * 28.65, 0, math.cos(a) * 28.65))
        b = a + math.pi / 4
        d = 28.65 * math.sqrt(2) - 8.0 / math.sqrt(2)
        more += turned(C, b, (math.sin(b) * d, 0, math.cos(b) * d))
    H = 28.55
    v = np.array([(x, 21.6, z) for x, z in ((-H, -H + 8), (-H + 8, -H), (H - 8, -H), (H, -H + 8), (H, H - 8), (H - 8, H), (-H + 8, H), (-H, H - 8))], f32)
    k.shape('marble', v, np.array([range(8)]), smooth=False)
    v, f = spun([(12.2, 21.5), (12.2, 22.6), (11.5, 22.8), (11.3, 27.8), (11.7, 28.1), (12.0, 28.5), (11.6, 28.9), (11.5, 29.7), (11.9, 29.9)], 64)
    k.shape('drum', v, f)
    onion(k, 0, 29.7, 0, 13.0, 72, 'dome')
    for x in (-1, 1):
        for z in (-1, 1):
            v, f = spun([(5.0, 21.5), (5.0, 22.6), (4.6, 22.7), (0, 22.7)], 8)
            k.shape('marble', moved(v, x * 16.6, 0, z * 16.6), f, smooth=False)
            kiosk(k, x * 16.6, 22.7, z * 16.6, 3.7, 5.0, 8, dome=1.04)
    return mesh('mausoleum', k.parts() + more)


def plinth(M):
    k = Kit(M)
    k.add('marble', (-47.7, 47.7, 6.35, 6.75, -47.7, 47.7), (-47.9, 47.9, 0, .8, -47.9, 47.9)).add('jali', (-47.7, 47.7, 6.75, 7.55, 47.45, 47.6))
    F = Kit(M)
    n = 17
    w = 95.4 / n
    line = arched(w * .62, 4.7, 2.9, 'pointed', 8)
    for i in range(n):
        x = -47.7 + (i + .5) * w
        v, f, u = holed(-w / 2, w / 2, 6.4, line, 0)
        F.shape('joints', moved(v, x), f, smooth=False, uv=u)
        F.shape('inner', *(lambda e: (moved(e[0], x), e[1]))(reveal(line, -.5, 0)))
        F.shape('panel', *(lambda e: (moved(e[0], x), e[1]))(filled(line, -.5)), smooth=False)
        F.shape('marble', *(lambda e: (moved(e[0], x), e[1]))(framed(line, .18, 0, .08)), smooth=False)
    out = k.parts()
    for i in range(4):
        a = i * math.pi / 2
        out += turned(F.parts(), a, (math.sin(a) * 47.7, 0, math.cos(a) * 47.7))
    return mesh('plinth', out)


# ---- the red buildings ----------------------------------------------------------------------------------------------------
def redwall(k, x0, x1, h, z, n, lit='dark', deep=1.6, low=0.0, foot=0.0):
    """a wall of sandstone with n arches, lined out in white"""
    w = (x1 - x0) / n
    line = arched(w * .66, h * .74, h * .46, 'pointed', 10)
    for i in range(n):
        x = x0 + (i + .5) * w
        v, f, u = holed(-w / 2, w / 2, h, line, 0)
        k.shape('red', moved(v, x, foot, z), f, smooth=False, uv=u + [x, 0])
        k.shape('redin', *(lambda e: (moved(e[0], x, foot, z), e[1]))(reveal(line, -deep, 0)))
        k.shape('redin', *(lambda e: (moved(e[0], x, foot, z), e[1]))(filled(line, -deep)), smooth=False)
        k.shape('white', *(lambda e: (moved(e[0], x, foot, z), e[1]))(framed(line, .16, 0, .05)), smooth=False)
        if lit != 'none':
            k.shape(lit, *(lambda e: (moved(e[0], x, foot, z), e[1]))(filled(arched(w * .24, h * .40, h * .26, 'pointed', 5), -deep + .05)), smooth=False)
        for e in (-1, 1):                                                    # a white line round each panel
            k.add('white', (x + e * w * .455 - .05, x + e * w * .455 + .05, foot + h * .06, foot + h * .90, z, z + .04))
        k.add('white', (x - w * .455, x + w * .455, foot + h * .90, foot + h * .90 + .12, z, z + .04))
    k.add('red', (x0, x1, foot + h, foot + h + .35, z - .8, z + .45))
    k.add('white', (x0, x1, foot + h - .22, foot + h - .05, z, z + .06))


def merlons(k, x0, x1, y, z, w=.8, h=1.1, stuff='red'):
    for x in np.arange(x0 + w / 2, x1, w * 1.06):
        k.shape(stuff, *(lambda e: (moved(e[0], x, y, z), e[1]))(filled(arched(w * .9, h, h * .3, 'pointed', 4), 0)), smooth=False)


def mosque(M):
    """three white domes on a red building, its front to +z"""
    k = Kit(M)
    k.add('red', (-28, 28, 0, 13.2, -19, 0))
    redwall(k, -28, -8.5, 13.2, .1, 2, 'dim')
    redwall(k, 8.5, 28, 13.2, .1, 2, 'dim')
    line = arched(10.5, 14.5, 9, 'pointed', 14)
    v, f, u = holed(-8.5, 8.5, 19.5, line, 1.0)
    k.shape('red', v, f, smooth=False, uv=u)
    k.shape('redin', *reveal(line, -4, 1.0)).shape('redin', *filled(line, -4), smooth=False).shape('white', *framed(line, .5, 1.0, 1.1), smooth=False).shape('warm', *filled(arched(3.4, 6.5, 4, 'pointed', 8), -3.9), smooth=False)
    k.add('red', (-8.5, -8.1, 0, 19.5, -2, 1), (8.1, 8.5, 0, 19.5, -2, 1), (-8.7, 8.7, 19.5, 20, -2, 1.3)).add('white', (-7.9, -7.5, .6, 18.6, 1.0, 1.06), (7.5, 7.9, .6, 18.6, 1.0, 1.06), (-7.9, 7.9, 18.2, 18.6, 1.0, 1.06))
    merlons(k, -8.5, 8.5, 20, .9)
    merlons(k, -28, -8.7, 13.5, .3)
    merlons(k, 8.7, 28, 13.5, .3)
    for x, r in ((-17.5, 5.6), (0, 7.0), (17.5, 5.6)):
        v, f = spun([(r * .98, 13), (r * .98, 15.5), (r * .92, 15.8), (r * .90, 17.0)], 32)
        k.shape('white', moved(v, x, 0, -9.5), f)
        onion(k, x, 17.0, -9.5, r, 40)
    for x in (-27, 27):
        for z in (-1, -18):
            k.shape('red', *(lambda e: (moved(e[0], x, 0, z), e[1]))(spun([(1.9, 0), (1.9, 14.6), (2.3, 15), (2.3, 15.3), (0, 15.3)], 8)), smooth=False)
            kiosk(k, x, 15.3, z, 1.7, 2.6, 8, 'red')
    return k.mesh('mosque')


def tower(M, tall=1.0):
    k = Kit(M)
    v, f = spun([(5.2, 0), (5.2, 5.6), (5.7, 5.9), (5.7, 6.2), (5.0, 6.2), (5.0, 11.2), (5.6, 11.5), (5.6, 11.8), (4.4, 11.8)], 8)
    k.shape('red', v, f, smooth=False)
    for i in range(8):
        a = (i + .5) / 8 * TAU
        s = Kit(M)
        w = 2 * 5.2 * math.sin(math.pi / 8) * .98
        redwall(s, -w / 2, w / 2, 5.0, 0, 1, 'dim' if i % 2 else 'dark', .8)
        redwall(s, -w / 2 * .96, w / 2 * .96, 4.4, 0, 1, 'dark', .8, foot=6.3)
        k.more += turned(s.parts(), a, (math.sin(a) * 5.2 * .93, 0, math.cos(a) * 5.2 * .93))
    kiosk(k, 0, 11.8, 0, 3.6, 4.2, 8, 'red')
    return k.mesh('tower')


def gate(M):
    """the great gate behind us, its front to +z: red and white, a row of small domes on its head"""
    k = Kit(M)
    k.add('red', (-21, 21, 0, 24, -20, -.05))
    line = arched(11.6, 18.5, 11.5, 'pointed', 20)
    v, f, u = holed(-10.4, 10.4, 30, line, 1.2)
    k.shape('gateart', v, f, smooth=False, uv=(u + [10.4, 0]) / [20.8, 30])
    k.shape('redin', *reveal(line, -6, 1.2)).shape('redin', *filled(line, -6), smooth=False).shape('white', *framed(line, .55, 1.2, 1.35), smooth=False)
    k.shape('warm', *filled(arched(4.6, 8.6, 5, 'pointed', 10), -5.9), smooth=False).shape('white', *framed(arched(4.6, 8.6, 5, 'pointed', 10), .4, -6, -5.7), smooth=False).shape('dim', *(lambda e: (moved(e[0], 0, 10, 0), e[1]))(filled(arched(3.4, 5.2, 3, 'pointed', 8), -5.9)), smooth=False)
    k.add('red', (-10.4, -10, 0, 30, -4, 1.2), (10, 10.4, 0, 30, -4, 1.2), (-10.6, 10.6, 30, 30.6, -4.4, 1.6))
    for q in (-1, 1):
        for y in (0, 11.8):
            s = Kit(M)
            redwall(s, -5.2, 5.2, 11.4, 0, 1, 'dim' if y == 0 else 'dark', 2.2)
            k.more += turned(s.parts(), 0, (q * 15.7, y, 0))
        k.shape('red', *(lambda e: (moved(e[0], q * 22.4, 0, -.6), e[1]))(spun([(2.6, 0), (2.6, 24.4), (3.1, 24.8), (3.1, 25.2), (0, 25.2)], 8)), smooth=False)
        for y in np.linspace(3, 23, 9):
            k.shape('white', *(lambda e: (moved(e[0], q * 22.4, y, -.6), e[1]))(spun([(2.64, 0), (2.64, .22)], 8)), smooth=False)
        kiosk(k, q * 22.4, 25.2, -.6, 2.6, 4.0, 8, 'red')
        merlons(k, *(sorted((q * 10.6, q * 20.6))), 24.3, .2)
    for x in np.linspace(-9.2, 9.2, 11):
        kiosk(k, x, 30.6, 0, .74, 1.7, 4, 'red', arches=False)
    # lamps on the ledges and by the door
    return k.mesh('gate')


# ---- the garden -------------------------------------------------------------------------------------------------------------
def build(ART):
    m = lambda n, c, r=.8, **o: material(n, c, r, **o)
    pic = lambda n, r=.6, **o: material(n, None, r, picture=f'{ART}/{n}.png', **o)
    M = {
        'marble': m('marble', (.78, .775, .75), .42, noise=.03, scale=.5), 'joints': m('joints', (.78, .775, .75), .45, noise=.03, scale=.5, courses=(.75, 2.0)), 'dome': m('dome', (.80, .795, .77), .38, noise=.035, scale=.35),
        'inner': m('inner', (.66, .645, .62), .5, noise=.04, scale=.6), 'jali': m('jali', (.72, .71, .69), .5), 'panel': m('panel', (.70, .69, .665), .5, noise=.04, scale=1.2), 'drum': m('drum', (.77, .765, .74), .42, noise=.05, scale=.8),
        'pishtaq': pic('pishtaq'), 'bay': pic('bay'), 'gateart': pic('gateart', .8), 'chevron': m('chevron', (.62, .60, .56), .5, noise=.12, scale=3.0),
        'red': m('red', (.36, .125, .072), .82, noise=.09, scale=.5, courses=(.6, 1.7)), 'redin': m('redin', (.30, .105, .062), .85, noise=.06, scale=.5), 'white': m('white', (.72, .69, .64), .55),
        'gold': m('gold', (.90, .60, .22), .30, metal=1), 'warm': W.lamp('warm', (2.6, 1.15, .32), (16, 6.6, 1.7)), 'dim': W.lamp('dim', (.46, .19, .055), (1.6, .62, .16)), 'dark': m('dark', (.020, .022, .030), .7),
        'stone': m('stone', (.34, .165, .11), .85, noise=.10, scale=.6, courses=(.9, .9)), 'edge': m('edge', (.70, .68, .63), .5, noise=.04), 'lawn': material('lawn', None, .95, noise=.16, scale=1.2, bump=.35), 'water': m('water', (.010, .020, .035), .03),
        'leaf': W.painted(material('leaf', None, .75, thin=.15)), 'bark': m('bark', (.10, .075, .055), .9), 'cypress': material('cypress', None, .75, thin=.08), 'core': m('core', (.010, .020, .008), .95),
        'bloom': W.painted(material('bloom', None, .8)), 'lamp': W.lamp('lamp', (3.2, 1.5, .42), (150, 60, 15)),
    }
    leafy = lambda n, c: material(n, c, .75, noise=.18, scale=.35, thin=.12)

    # the mausoleum on its terrace
    T = 1.3
    put(plinth(M), 0, T, TAJ)
    put(mausoleum(M), 0, T + 6.75, TAJ)
    mi = minaret(M)
    for x in (-1, 1):
        for z in (-1, 1):
            put(mi, x * 44.2, T + 6.75, TAJ + z * 44.2)
    k = Kit(M).add('stone', (-WIDE, WIDE, 0, T, TAJ - 58, TAJ + 66)).add('red', (-WIDE, WIDE, 0, T - .02, TAJ + 66, TAJ + 66.2)).add('edge', (-WIDE, WIDE, T - .12, T + .02, TAJ + 65.6, TAJ + 66.4), (-9, 9, 0, .45, TAJ + 66.2, TAJ + 68.5), (-9, 9, 0, .9, TAJ + 66.2, TAJ + 67.4))
    s = Kit(M)
    merlons(s, -WIDE, -48.5, T, TAJ + 66, 1.0, .9)
    merlons(s, 48.5, WIDE, T, TAJ + 66, 1.0, .9)
    k.more += s.more
    put(k.mesh('terrace'), 0, 0, 0)
    mq = mosque(M)
    for q in (-1, 1):
        put(mq, q * 138, T, TAJ, -q * math.pi / 2)
        put(tower(M), q * WIDE, 0, TAJ + 66, 0, 1.25)
        put(tower(M), q * WIDE, 0, TAJ - 56, 0, 1.25)
    # the walls of the garden, a pavilion in the middle of each long side, the gate at our back
    for q in (-1, 1):
        s = Kit(M)
        redwall(s, -160, 160, 5.6, 0, 60, 'dark', .7)
        merlons(s, -160, 160, 5.95, .2, 1.0, 1.0)
        s.add('red', (-160, 160, 0, 5.6, -1.5, -.8))
        put(s.mesh('wall'), q * (WIDE + 1), 0, -104, -q * math.pi / 2)
        h = Kit(M)
        h.add('red', (-9, 9, 0, 12, -8, 0))
        redwall(h, -9, 9, 6.0, .1, 3, 'dim')
        redwall(h, -9, 9, 5.4, .1, 3, 'dim', 1.2, foot=6.4)
        merlons(h, -9, 9, 12.2, .2)
        for x in (-7.6, 7.6):
            kiosk(h, x, 12.2, -1.6, 1.6, 2.8, 8, 'red')
        kiosk(h, 0, 12.2, -4, 3.2, 4.0, 8, 'red')
        put(h.mesh('house'), q * WIDE, 0, -98, -q * math.pi / 2)
    put(gate(M), 0, 0, 58, math.pi)
    s = Kit(M)
    redwall(s, -WIDE, -24, 6.4, 0, 22, 'dim', 1.6)
    redwall(s, 24, WIDE, 6.4, 0, 22, 'dim', 1.6)
    s.add('red', (-WIDE, WIDE, 0, 6.4, -3, -1.7))
    merlons(s, -WIDE, -24, 6.75, .2, 1.0, 1.0)
    merlons(s, 24, WIDE, 6.75, .2, 1.0, 1.0)
    put(s.mesh('southwall'), 0, 0, 59.5, math.pi)

    # the ground: lawns, the paths of red stone with their white edges; the pool is left out of it
    a = np.linspace(-WIDE, WIDE, 301)
    b = np.linspace(-264, 60, 325)
    X, Z = np.meshgrid(a, b)
    n = len(a)
    i = (np.arange(len(b) - 1)[:, None] * n + np.arange(n - 1)[None]).reshape(-1)
    c = np.array((.050, .088, .030)) * (1 + .30 * look(BIG, X, Z, 60) + .22 * look(FINE, X, Z, 9))[..., None] + np.array((.028, .018, .002)) * np.clip(look(FINE, X, Z, 23), 0, 1)[..., None]
    F = np.stack([i, i + 1, i + n + 1, i + n], 1)
    cx, cz = X.reshape(-1)[F].mean(1), Z.reshape(-1)[F].mean(1)
    keep = ~((np.abs(cx) < 6.9) & (cz < -5))
    put(mesh('lawn', [(np.stack([X, .035 + .035 * look(FINE, X, Z, 14), Z], -1).reshape(-1, 3), F[keep], M['lawn'], {'col': c.reshape(-1, 3), 'smooth': True})]), 0, 0, 0)
    k = Kit(M)
    e, p1 = .55, 3.0                                                          # the rim of the pool, the walk beside it
    for q in (-1, 1):
        lo, hi = sorted((q * POOL, q * (POOL + e)))
        k.add('edge', (lo, hi, -.4, .16, POOL1, -6.2), (lo, hi, -.4, .16, -264, POOL1 - 16))
        lo, hi = sorted((q * (POOL + e), q * (POOL + e + p1)))
        k.add('stone', (lo, hi, -.2, .14, -264, -5))
        lo, hi = sorted((q * (POOL + e + p1), q * (POOL + e + p1 + .3)))
        k.add('edge', (lo, hi, 0, .24, -264, -5))
        for x in (31, 78):
            k.add('stone', (min(q * x, q * (x + 4)), max(q * x, q * (x + 4)), 0, .15, -264, 40))
            for d in (0, 4):
                k.add('edge', (min(q * (x + d - .12), q * (x + d + .12)), max(q * (x + d - .12), q * (x + d + .12)), 0, .22, -264, 40))
        for z in (-50, -98, -155, -210):
            w = 7 if z == -98 else 3.4
            lo, hi = sorted((q * (POOL + e + p1), q * WIDE))
            k.add('stone', (lo, hi, 0, .15, z - w, z + w))
            for d in (-w, w):
                k.add('edge', (lo, hi, 0, .23, z + d - .12, z + d + .12))
        k.add('stone', (min(q * 4, q * WIDE), max(q * 4, q * WIDE), 0, .14, 6, 58))
    k.add('stone', (-4, 4, 0, .14, 10, 58))
    # the tank in the middle of the garden, and the second pool behind it
    k.add('edge', (-9, 9, 0, 1.25, POOL1 - 16, POOL1), (-10.4, 10.4, 0, .35, POOL1 - 17.4, POOL1 + 1.4), (-9.6, 9.6, 0, .8, POOL1 - 16.6, POOL1 + .6)).add('jali', *[(x - .06, x + .06, 1.25, 2.0, POOL1 - .5, POOL1 - .4) for x in np.linspace(-8.8, 8.8, 45) if abs(x) > 2.4]).add('marble', (-8.9, -2.4, 2.0, 2.1, POOL1 - .55, POOL1 - .35), (2.4, 8.9, 2.0, 2.1, POOL1 - .55, POOL1 - .35))
    k.add('water', (-POOL, POOL, -.5, -.07, -264, POOL1 - 16))
    put(k.mesh('paths'), 0, 0, 0)

    # trees: the clipped cypresses by the water beyond the game's own, the broad ones of the orchards, roses on the beds
    r = np.random.default_rng(1650)
    tall = [cypress('cyp%d' % j, 50 + j, M, h) for j, h in enumerate((4.6, 5.0, 4.3))]
    for q in (-1, 1):
        for j, z in enumerate(np.arange(-122, -262, -6.4)):
            put(tall[j % 3], q * 4.35, .1, z, r.random() * 6)
        for z in np.arange(8, -262, -9.5):
            for x in (30, 36):
                put(tall[int(r.random() * 3)], q * x, .1, z + r.normal(0, .2), r.random() * 6, 1.25)
    greens = [leafy('leaf%d' % j, c) for j, c in enumerate(((.040, .075, .022), (.055, .090, .026), (.032, .062, .024)))]
    wood = [W.tree('mango%d' % j, 70 + j, M, greens[j % 3], rr, hh, sq, 2.4) for j, (rr, hh, sq) in enumerate(((3.6, 3.2, .85), (4.4, 3.8, .75), (3.0, 3.6, 1.0), (4.0, 3.0, .8)))]
    spots = []
    for x in np.arange(42, 147, 8.6):
        for z in np.arange(-254, 34, 8.6):
            px, pz = x + r.normal(0, 1.2), z + r.normal(0, 1.2)
            if min(abs(pz - w) for w in (-50, -98, -155, -210)) < 6.5 or 75 < px < 85 or pz > 3 and px < 60:
                continue
            spots.append((px, pz))
    for x in (13.5, 22.5):                                                    # fruit trees in tubs of box on the inner lawns, few and low
        for z in np.arange(-32, -258, -14.5):
            if min(abs(z - w) for w in (-50, -98, -155, -210)) > 5:
                spots.append((x, z))
    for j, (x, z) in enumerate(spots):
        near = x < 26
        for q in (-1, 1):
            put(wood[(j * 7 + 3) % 4], q * x, 0, z, j * 2.4 * q, (.50 if near else .95 + .35 * ((j * 13) % 7) / 7))
    hedge = []
    for q in (-1, 1):
        for z0, z1 in ((-46, -8), (-91, -54), (-151, -105), (-206, -159), (-258, -214)):
            for x in (7.6, 28.2):
                hedge.append((min(q * x, q * (x + .7)), max(q * x, q * (x + .7)), 0, .62, z0, z1))
    put(mesh('box', [(*slabs(hedge)[:2], leafy('boxwood', (.030, .058, .020)))]), 0, 0, 0)
    P, S, C = [], [], []
    for q in (-1, 1):                                                        # roses, white and red, along the hedges
        n_ = 5200
        z = r.uniform(-258, -8, n_)
        x = q * (np.where(r.random(n_) < .5, 8.9, 27.2) + r.normal(0, .35, n_))
        P.append(np.stack([x, .25 + .25 * r.random(n_), z], 1))
        S.append(r.uniform(.05, .10, n_))
        C.append(np.array(((.75, .72, .66), (.60, .06, .07), (.72, .30, .32)))[r.integers(0, 3, n_)])
    many(mesh('rose', [(*spun([(0, -1), (.8, -.5), (1, .2), (.5, .9), (0, 1)], 6), M['bloom'], {'smooth': True})]), np.concatenate(P), 0 * np.concatenate(S), np.concatenate(S), np.concatenate(C))

    # lamps: along the walks beyond the game's own, on the terrace, before the walls
    L = []
    for q in (-1, 1):
        L += [(q * (POOL + .3), .34, z) for z in np.arange(-106 - 12, -262, -6.4)] + [(q * x, T + .25, TAJ + 66.6) for x in np.arange(12, 148, 9)] + [(q * 33, .4, z) for z in np.arange(2, -260, -12.5)] + [(q * (12 + j * 9.5), .4, -98 + 7.6) for j in range(15)]
        L += [(q * x, T + 6.75 + .95, TAJ + 47.5) for x in np.arange(4, 47, 6.2)] + [(q * (WIDE - 2.5), .5, z) for z in np.arange(-250, 50, 16)] + [(q * x, .5, 55.5) for x in np.arange(8, 146, 9)]
    flame = mesh('flame', [(*spun([(0, 0), (.055, .06), (.062, .12), (.035, .22), (0, .36)], 7), M['lamp'], {'smooth': True})])
    dish = mesh('dish', [(*spun([(.04, -.22), (.10, -.2), (.05, -.12), (.12, -.02), (.16, .03), (.10, .02), (0, 0)], 9), M['gold'], {'smooth': True})])
    L = np.array(L)
    many(flame, L, np.zeros(len(L)), 1.5)
    many(dish, L, np.zeros(len(L)), 1.4)
    print('trees', len(spots) * 2, 'lamps', len(L), flush=True)


def main(out, sky, samples, scale, layers, art):
    W.begin('mughal', EYE, MOON, haze=(6200, (.115, .185, .36), (.115, .185, .36)))
    build(art)
    E = np.load(os.path.join(sky, 'sky.npy'))
    W.light(E * 1.1, 3.1, (.84, .92, 1.06), .02, 2.0)
    s = bpy.data.lights.new('edge', 'SUN')                                    # the moon that one sees, low on the right
    s.energy, s.color, s.angle = 1.5, (.86, .93, 1.0), .01
    o = bpy.data.objects.new('edge', s)
    from mathutils import Vector
    az, el = math.radians(28), math.radians(14)
    o.rotation_euler = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el))).to_track_quat('Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)
    os.makedirs(out, exist_ok=True)
    for l in layers:
        W.render(out, l, samples, scale)


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], int(a[2]), float(a[3]), a[4].split(','), a[5])
