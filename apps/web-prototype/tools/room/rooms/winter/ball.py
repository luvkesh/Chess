"""What one sees through the three doors behind the players: the great hall of the palace on the night of the ball, painted.
    /opt/bv/bin/python rooms/winter/ball.py OUT WS SAMPLES SCALE      -> OUT/ball-c.png (WS: what surfaces.py made)
Told in the room's units, turned round: the players sit at +z, the picture hangs at z -PLANE (winter.js puts it at +PLANE)
and is seen from EYE; VIEW are the bearings and heights it holds, as winter.js has them."""
import math, os, sys
import numpy as np
from PIL import Image
import bpy
here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(here, '../..'), here]      # the shared kits first: this folder has a surfaces.py of its own
import dancers as D
import vista as W
from vista import material, tube, spun, f32, TAU, Kit, arched, framed, holed

FL, PLANE, EYE, VIEW, SIZE = -4.6, 35.0, (0.0, 4.4, 14.0), (-21.0, 21.0, -10.8, 11.8), (1536, 832)
U, TILE = 4.85, 1024 / 113      # how large the guests are; one repeat of the parquet
HALF, COL, BAY, FAR, HIGH = 28.0, 19.6, 12.6, -149.0, 31.0      # half the hall's width, its columns, how far apart they stand, its end, its ceiling
M = {}


def put(me, x, z, turn=0.0, size=1.0, y=0.0):
    return W.put(me, (x, FL + y, z), turn, size, (0, 0), 'ball')


def at(shape, x=0.0, y=0.0, z=0.0, s=1.0):
    v, f = shape
    return np.asarray(v) * s + (x, y, z), f


def band(k, name, x0, x1, y0, y1, z, from_=0.0, back=False):
    """a run of an ornament from the painted sheet: its rows of dots as in ../../ornaments.js"""
    top, high = {'acanthus': (0, 128), 'scroll': (128, 192), 'guilloche': (320, 64), 'egg': (384, 80), 'laurel': (560, 80)}[name]
    n, px = max(1, int((x1 - x0) / 6)), high / (y1 - y0)
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        u = [(a - x0 + from_) * px / 2048, (b - x0 + from_) * px / 2048]
        v = [1 - (top + high - 1.5) / 2048, 1 - (top + 1.5) / 2048]
        k.shape('art', np.array([(a, y0, z), (b, y0, z), (b, y1, z), (a, y1, z)], float), [[0, 1, 2, 3]], False, uv=[(u[0], v[0]), (u[1], v[0]), (u[1], v[1]), (u[0], v[1])])


def leaf(a, r0, r1, y0, h, w):
    """one curling leaf of a capital"""
    t = np.linspace(0, 1, 7)
    r = np.interp(t, [0, .5, .85, 1], [r0, r0 * 1.06, r1, r1 * 1.05])
    y = y0 + h * np.interp(t, [0, .5, .85, 1], [0, .55, 1, .86])
    q = w * np.interp(t, [0, .3, .7, 1], [.7, 1, .8, .15])
    c, s = math.cos(a), math.sin(a)
    V = np.stack([np.stack([c * (r - .10 * abs(e)) - s * q * e, y, s * (r - .10 * abs(e)) + c * q * e], 1) for e in (-1, 0, 1)], 1).reshape(-1, 3)
    i = (np.arange(6)[:, None] * 3 + np.arange(2)[None]).reshape(-1)
    return V, np.stack([i, i + 1, i + 4, i + 3], 1)


def column(h, r):
    k = Kit(M)
    k.add('white', (-1.75 * r, 1.75 * r, 0, 2.4, -1.75 * r, 1.75 * r)).add('gold', (-1.8 * r, 1.8 * r, 2.05, 2.25, -1.8 * r, 1.8 * r), (-1.8 * r, 1.8 * r, .5, .66, -1.8 * r, 1.8 * r))
    k.add('mala', (-1.76 * r, 1.76 * r, .85, 1.85, -1.76 * r, 1.76 * r))
    k.shape('gold', *spun([(r * 1.5, 2.4), (r * 1.55, 2.6), (r * 1.2, 2.8), (r * 1.3, 3.05), (r * 1.02, 3.25)], 24))
    k.shape('stucco', *at(W.shaft(r, r * .86, h - 6.2, 72, 18), 0, 3.2))
    y = h - 3.0
    k.shape('gold', *spun([(r * .86, y - .2), (r * 1.02, y - .05), (r * .86, y + .1)], 24)).shape('gold', *spun([(r * .84, y), (r * .9, y + 1.6), (r * 1.35, y + 2.6)], 20))
    for n, (r1, y0, hh, w, ph) in enumerate(((1.35, .1, 1.25, .30, 0), (1.62, .1, 2.1, .32, .5))):
        for i in range(8):
            k.shape('gold', *leaf((i + ph) / 8 * TAU, r * .88, r * r1, y + y0, hh, w * r))
    for i in range(4):
        a = (i + .5) / 4 * TAU
        k.shape('gold', *at(spun([(.02, -.2), (.30, -.1), (.30, .1), (.02, .2)], 12), math.cos(a) * r * 1.75, y + 2.35, math.sin(a) * r * 1.75))
    k.add('white', (-1.55 * r, 1.55 * r, h - .42, h, -1.55 * r, 1.55 * r))
    return k.mesh('column')


def chandelier():
    """gilt hoops full of candles, strings of cut crystal"""
    k, r = Kit(M), np.random.default_rng(7)
    k.shape('gold', *spun([(.05, 12.0), (.09, 6.4), (.5, 6.1), (.62, 5.8), (.3, 5.5), (.12, 5.2), (.12, 3.9), (.4, 3.6), (.14, 3.3), (.14, 1.8), (.46, 1.4), (.14, 1.0), (.14, -.6), (.5, -1.0), (.05, -1.5)], 12))
    beads, bright = [], []

    def string(a, b, sag, n):
        a, b = np.asarray(a, float), np.asarray(b, float)
        for i in range(1, n):
            t = i / n
            p = a + (b - a) * t - (0, sag * 4 * t * (1 - t), 0)
            (bright if r.random() < .34 else beads).append((p, .105 + .03 * r.random()))
    for R, y, n in ((3.7, 0, 20), (2.55, 2.0, 14), (1.45, 3.9, 8)):
        k.shape('gold', *spun([(R - .12, y - .14), (R + .12, y - .10), (R + .16, y + .10), (R - .08, y + .14), (R - .12, y - .14)], 48))
        for i in range(n):
            a = (i + .5) / n * TAU
            x, z = math.cos(a) * (R + .28), math.sin(a) * (R + .28)
            k.shape('gold', *at(spun([(.03, .0), (.22, .10), (.20, .16), (.05, .12)], 8), x, y, z)).shape('wax', *at(spun([(.075, .12), (.07, .80), (.01, .82)], 7), x, y, z)).shape('flame', *at(spun([(.01, .84), (.085, 1.0), (.055, 1.22), (.005, 1.42)], 7), x, y, z))
            (bright if i % 2 else beads).append(((x, y - .34, z), .15))
        for i in range(n):
            a = i / n * TAU
            c, s = math.cos(a), math.sin(a)
            string((c * .4, min(5.7, y + 2.4), s * .4), (c * R, y + .05, s * R), .55, 13 if R > 3 else 10)
            b = (i + 1) / n * TAU
            string((c * R, y - .1, s * R), (math.cos(b) * R, y - .1, math.sin(b) * R), .42, 6)
        if R > 3:
            for i in range(24):
                a = i / 24 * TAU
                string((math.cos(a) * R, y - .1, math.sin(a) * R), (math.cos(a) * .3, -2.6, math.sin(a) * .3), .75, 14)
    o = np.array([(1, 0, 0), (-1, 0, 0), (0, 1.35, 0), (0, -1.35, 0), (0, 0, 1), (0, 0, -1)], float)
    F = np.array([(0, 4, 2), (4, 1, 2), (1, 5, 2), (5, 0, 2), (4, 0, 3), (1, 4, 3), (5, 1, 3), (0, 5, 3)])
    for name, L in (('crystal', beads), ('spark', bright)):
        k.shape(name, *W.heap([(o @ np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]) * s + p, F) for (p, s), a in zip(L, r.uniform(0, TAU, len(L)))]), False)
    k.shape('spark', *at(spun([(.01, -3.3), (.26, -3.0), (.26, -2.8), (.02, -2.5)], 10)))
    return k.mesh('chandelier')


def bay(mirror):
    """one stretch of the side wall, looking to +z: an arched mirror, or a window with curtains; panels in gold round it"""
    k, w, h = Kit(M), BAY / 2, 19.0
    line = np.asarray(arched(6.4, 14.6, 11.4, 'round', 24)) + (0, 2.6)
    v, f, u = holed(-w, w, h, line, 0, 2.6)
    k.shape('white', v, f, False).add('white', (-w, w, 0, 2.6, -.3, 0)).add('gold', (-w, w, 2.45, 2.7, 0, .22), (-w, w, .45, .6, 0, .12))
    k.shape('gold', *at(framed(np.asarray(arched(6.4, 14.6, 11.4, 'round', 24)), .42, -.1, .32), 0, 2.6), False)
    k.add('mirror' if mirror else 'night', (-3.3, 3.3, 2.6, 17.3, -.42, -.40))
    if not mirror:
        for x in (-1.1, 1.1):
            k.add('white', (x - .1, x + .1, 2.6, 17, -.4, -.2))
        for y in (6.4, 10.2, 14.0):
            k.add('white', (-3.2, 3.2, y - .09, y + .09, -.4, -.2))
    for e in (-1, 1):                                                 # curtains tied back
        s, t = np.meshgrid(np.linspace(0, 1, 40), np.linspace(0, 1, 18))
        wide = 2.6 - 1.7 * np.exp(-(((t - .62) / .16) ** 2)) - .4 * t
        x = e * (4.35 - s * wide)
        z = .55 + .22 * np.sin(s * TAU * 6 + 1) * (.4 + .6 * t)
        V, i = np.stack([x, 17.9 - t * 17.4, z], -1).reshape(-1, 3), (np.arange(17)[:, None] * 40 + np.arange(39)[None]).reshape(-1)
        k.shape('velvet', V, np.stack([i, i + 1, i + 41, i + 40], 1))
        k.shape('gold', *at(spun([(.5, -.10), (.6, 0), (.5, .10)], 12), e * 3.75, 17.9 - .62 * 17.4, .55))
    s, t = np.meshgrid(np.linspace(-1, 1, 60), np.linspace(0, 1, 8))      # the swag over them
    V = np.stack([s * 4.5, 18.4 - (1 - s ** 2) * (.4 + 1.5 * t) - .9 * t - .25 * np.abs(np.sin(s * 7)) * t, .95 + .2 * (1 - s ** 2) + .1 * np.sin(t * 14)], -1).reshape(-1, 3)
    i = (np.arange(7)[:, None] * 60 + np.arange(59)[None]).reshape(-1)
    k.shape('velvet', V, np.stack([i, i + 1, i + 61, i + 60], 1)).add('gold', (-4.7, 4.7, 18.25, 18.6, .3, .8))
    for e in (-1, 1):                                                 # a branch of candles on each side
        x = e * 5.35
        k.shape('gold', *at(spun([(.02, -.9), (.34, -.5), (.18, 0), (.36, .6), (.02, 1.1)], 10), x, 9.2, .12))
        for q in (-1, 0, 1):
            p = (x + q * .62, 9.7 + .35 * (q == 0), 1.0)
            k.shape('gold', *tube([(x, 8.9, .15), (x + q * .5, 8.7, .75), p], .055, 5)).shape('wax', *at(spun([(.08, 0), (.075, .6), (.01, .62)], 7), *p)).shape('flame', *at(spun([(.01, .64), (.09, .8), (.06, 1.02), (.005, 1.22)], 7), *p))
    return k.mesh('bay')


def seat():
    """a gilt chair in crimson"""
    k = Kit(M)
    k.add('velvet', (-.85, .85, 2.1, 2.45, -.8, .8), (-.7, .7, 3.2, 5.2, -.95, -.80)).add('gold', (-.9, .9, 1.95, 2.12, -.85, .85), (-.8, .8, 5.2, 5.45, -1.0, -.78), (-.8, .8, 3.0, 3.2, -.98, -.78))
    for x in (-.8, .8):
        k.shape('gold', *tube([(x, 0, .85), (x * .95, 1.0, .72), (x, 2.0, .75)], .09, 6)).shape('gold', *tube([(x, 0, -.95), (x, 2.0, -.8), (x, 5.4, -.95)], .09, 6))
    return k.mesh('seat')


def build(ws):
    m, l = material, W.lamp
    M.update({
        'floor': m('floor', None, .17, picture=os.path.join(ws, 'floor-c.png')), 'white': m('white', (.74, .70, .62), .5, noise=.03, scale=3), 'stucco': m('stucco', (.78, .74, .66), .28, noise=.03, scale=2), 'gold': m('gold', (.95, .64, .24), .26, 1), 'mala': m('mala', (.035, .20, .12), .14, noise=.35, scale=2.2),
        'art': m('art', None, .45, picture=os.path.join(ws, 'art-c.png')), 'mirror': m('mirror', (.84, .84, .82), .03, 1), 'velvet': m('velvet', (.36, .020, .035), .75), 'night': l('night', (.030, .062, .16), (.03, .06, .15)), 'crystal': m('crystal', (.92, .93, .95), .06, 1), 'spark': l('spark', (2.6, 2.2, 1.6), (0, 0, 0)),
        'wax': m('wax', (.80, .74, .60), .5, glow=.35), 'flame': l('flame', (3.4, 2.5, 1.2), (0, 0, 0)), 'cloth': m('cloth', None, .8), 'silk': m('silk', None, .34), 'skin': m('skin', (.62, .40, .30), .55), 'hair': m('hair', None, .5), 'leather': m('leather', None, .18), 'linen': m('linen', (.80, .78, .73), .7), 'gem': l('gem', (2.4, 2.5, 2.7), (0, 0, 0)),
        'wood': m('wood', (.26, .085, .025), .2), 'sky': m('sky', (.40, .52, .66), .8), 'black': m('black', (.02, .02, .022), .4)})
    k = Kit(M)
    V = np.array([(-HALF, 0, -30), (HALF, 0, -30), (HALF, 0, FAR), (-HALF, 0, FAR)], float)
    k.shape('floor', V, [[0, 1, 2, 3]], False, uv=V[:, [0, 2]] * [1, -1] / TILE)
    # over the columns: beams with gilt scrolls, a gallery's rail, windows above; the ceiling with its coffers
    k2, X = Kit(M), COL + .9
    n = 9
    z0 = -30.0
    for e in (-1, 1):
        k.add('white', (e * X - 1.5, e * X + 1.5, 19.4, 23.2, FAR, z0)).add('gold', (e * X - 1.62, e * X + 1.62, 19.35, 19.62, FAR, z0), (e * X - 1.62, e * X + 1.62, 20.4, 20.6, FAR, z0), (e * X - 2.1, e * X + 2.1, 22.9, 23.3, FAR, z0)).add('white', (min(e * X, e * HALF), max(e * X, e * HALF), 23.0, 23.3, FAR, z0))
        s = Kit(M)
        band(s, 'scroll', FAR, z0, 20.65, 22.6, 0)
        for v, f, mt, o in s.more:                                    # turned to look into the hall
            v = np.asarray(v)
            k.more.append((np.stack([np.full(len(v), e * (X - 1.53)), v[:, 1], v[:, 0] if e > 0 else FAR + z0 - v[:, 0]], 1), f, mt, o))
        for i in range(int((z0 - FAR) / 1.05)):
            k.shape('gold', *at(spun([(.13, 0), (.10, .2), (.24, .75), (.09, 1.3), (.13, 1.7)], 8), e * (X - 1.5), 23.3, FAR + .5 + i * 1.05))
        k.add('gold', (e * (X - 1.5) - .22, e * (X - 1.5) + .22, 25.0, 25.35, FAR, z0)).add('white', (min(e * HALF, e * (HALF + .5)), max(e * HALF, e * (HALF + .5)), 19, HIGH, FAR, z0))
    k.add('white', (-HALF, HALF, HIGH, HIGH + .4, FAR, z0))
    for x in (-HALF + .5, -COL, -9.8, 0, 9.8, COL, HALF - .5):
        k.add('white', (x - .7, x + .7, HIGH - .8, HIGH, FAR, z0)).add('gold', (x - .5, x + .5, HIGH - .92, HIGH - .8, FAR, z0))
    for i in range(n + 1):
        z = -36.3 - i * BAY
        k.add('white', (-HALF, HALF, HIGH - .8, HIGH, z - .7, z + .7)).add('gold', (-HALF, HALF, HIGH - .93, HIGH - .8, z - .5, z + .5))
        for x in (-14.7, -4.9, 4.9, 14.7):
            k.add('sky', (x - 3.6, x + 3.6, HIGH - .12, HIGH - .02, z - BAY / 2 - 4.6, z - BAY / 2 + 4.6))
            R = 2.6
            a, f = spun([(R + .5, -.22), (R + .2, -.45), (R - .2, -.45), (R - .5, -.22)], 32)
            k.shape('gold', *at((a, f), x, HIGH - .05, z - BAY / 2)).shape('gold', *at(spun([(.02, -.7), (.9, -.5), (1.3, -.25), (1.4, 0)], 16), x, HIGH - .05, z - BAY / 2))
    # the end of the hall: a gallery for the musicians before a crimson hanging, a great mirror over the doors
    z = FAR
    k.add('white', (-HALF, HALF, 0, HIGH, z - .5, z)).add('gold', (-HALF, HALF, 2.4, 2.7, z, z + .25), (-HALF, HALF, 22.9, 23.3, z, z + .7))
    band(k, 'scroll', -HALF, HALF, 20.6, 22.7, z + .05)
    k.shape('gold', *at(framed(np.asarray(arched(17, 13.6, 7.6, 'round', 40)), .8, 0, .7), 0, 11.6, z), False)
    line = np.asarray(arched(16.8, 13.4, 7.6, 'round', 40))
    k.shape('velvet', *W.filled(line + (0, 11.6), z + .1, 11.6)[:2], False)
    for i in range(24):                                               # its folds
        x = -8.0 + i * 16 / 23
        k.shape('velvet', *tube([(x, 11.6, z + .3), (x, 11.6 + 8 + 5 * math.sqrt(max(0, 1 - (x / 8.3) ** 2)), z + .3)], .30, 6))
    k.add('white', (-12.5, 12.5, 10.4, 11.6, z, z + 7)).add('gold', (-12.7, 12.7, 11.35, 11.75, z, z + 7.2), (-12.6, 12.6, 10.35, 10.55, z, z + 7.1))
    band(k, 'laurel', -12.5, 12.5, 10.55, 11.35, z + 7.03)
    for i in range(27):
        k.shape('gold', *at(spun([(.15, 0), (.11, .2), (.27, .8), (.10, 1.5), (.15, 1.9)], 8), -12.35 + i * .95, 11.75, z + 6.9))
    k.add('gold', (-12.6, 12.6, 13.6, 13.95, z + 6.6, z + 7.2))
    for x in (-11.4, -4.2, 4.2, 11.4):
        k.add('mala', (x - .62, x + .62, .9, 10.4, z + 5.6, z + 6.8)).add('white', (x - .85, x + .85, 0, .9, z + 5.4, z + 7.0)).add('gold', (x - .8, x + .8, 9.8, 10.4, z + 5.45, z + 6.95), (x - .72, x + .72, .9, 1.2, z + 5.5, z + 6.9))
    for x in (-7.8, 0, 7.8):
        k.add('gold', (x - 2.8, x + 2.8, 0, 9.4, z, z + .3)).add('mirror', (x - 2.4, x + 2.4, .4, 9.0, z + .3, z + .34))
    for e in (-1, 1):                                                 # beside it tall mirrors
        line = np.asarray(arched(6.4, 14.6, 11.4, 'round', 24))
        k.shape('gold', *at(framed(line, .42, 0, .5), e * 21, 2.6, z), False).add('mirror', (e * 21 - 3.2, e * 21 + 3.2, 2.6, 17.1, z + .02, z + .06))
    W.put(k.mesh('hall'), (0, FL, 0), 0, 1.0, (0, 0), 'ball')
    C, A, B, S = column(19.4, .98), bay(True), bay(False), seat()
    for i in range(n):
        z = -42.6 - i * BAY
        for e in (-1, 1):
            put(C, e * COL + e * .9, z)
            put(A if (i + (e > 0)) % 2 else B, e * HALF, z + BAY / 2, -e * math.pi / 2)
            for q in (-3.2, 3.2):
                put(S, e * (HALF - 1.6), z + BAY / 2 + q, -e * math.pi / 2)
    # light: ten great chandeliers; what they give comes from a soft ball in each that the eye does not see
    L = chandelier()
    M['glow'] = l('glow', (0, 0, 0), (70, 51, 33))
    glow = Kit(M)
    glow.shape('glow', *spun([(math.sin(q) * 1.5, -math.cos(q) * 1.5) for q in np.linspace(.05, math.pi - .05, 9)], 16))
    G = glow.mesh('glow')
    for i in range(5):
        for e in (-1, 1):
            p = (e * 9.9, 16.4, -54.0 - i * 21.0)
            put(L, p[0], p[2], .2 * i, .92, p[1])
            o = bpy.data.objects.new('glow', G)
            o.location = (p[0], -p[2], FL + p[1] + .6)
            bpy.context.scene.collection.objects.link(o)
            o.visible_camera = o.visible_shadow = False
    k = Kit(M)                                                        # the ballroom behind the eye, as the mirrors and the floor show it
    k.add('white', (-HALF, HALF, 0, HIGH, -30.4, -30))
    o = bpy.data.objects.new('front', k.mesh('front'))
    o.location = (0, 0, FL)
    bpy.context.scene.collection.objects.link(o)
    o.visible_camera = o.visible_shadow = False
    # the guests
    GOWNS = [(.80, .74, .60), (.78, .38, .45), (.36, .54, .80), (.44, .68, .55), (.60, .44, .72), (.82, .58, .22), (.55, .035, .07), (.08, .20, .46), (.84, .80, .78), (.82, .52, .40)]
    who = lambda parts: W.mesh('guest', [(v, f, M[s], o) for v, f, s, o in parts])
    pairs = [who(D.couple(i, c, GOWNS[g], .018, 96)) for i, (c, g) in enumerate((('white', 1), ('red', 2), ('black', 0), ('blue', 5), ('white', 6), ('green', 8), ('black', 4), ('red', 3), ('white', 7), ('black', 9)))]
    r, spots = np.random.default_rng(12), [(-3.4, -47.5), (4.6, -53.5), (-12.6, -50.5), (13.4, -46.5), (-7.4, -61), (10.8, -62), (1.2, -67)]
    while len(spots) < 30:                                            # they go round the hall, none treading on another
        p = (r.uniform(-16.2, 16.2), r.uniform(-139, -70))
        if min(math.hypot(p[0] - a, (p[1] - b) * .75) for a, b in spots) > 6.2:
            spots.append(p)
    for i, (x, z) in enumerate(spots):
        put(pairs[(i * 3 + i // 10) % 10], x, z, r.uniform(0, TAU), U)
    rest = [who(p) for p in (D.gent('rest', 'black', 21, .018), D.lady('rest', GOWNS[2], 22, .018, 96), D.gent('rest', 'white', 23, .018), D.lady('rest', GOWNS[5], 24, .018, 96), D.gent('rest', 'green', 25, .018), D.lady('rest', GOWNS[1], 26, .018, 96), D.lady('rest', GOWNS[8], 27, .018, 96), D.gent('rest', 'red', 28, .018))]
    for i in range(n):                                                # those who look on, under the columns
        for e in (-1, 1):
            for j in range(2):
                z = -40.5 - i * BAY - 3.2 - j * 5.2 + r.uniform(-1, 1)
                a, x = r.integers(8), COL + r.uniform(1.6, 4.6)
                put(rest[a], e * x, z, -e * math.pi / 2 + r.uniform(-.6, .6), U)
                put(rest[(a + 1 + 2 * r.integers(3)) % 8], e * (x + .3), z + 3.0, -e * math.pi / 2 + r.uniform(-.7, .7), U)
    band_ = [who(D.gent('play', 'black', 30 + i, .02)) for i in range(3)]
    for i in range(9):                                                # the musicians, a harp among them
        x = -10.4 + i * 2.6
        put(band_[i % 3], x, FAR + 3.4 - .8 * (i % 2), r.uniform(-.3, .3), U * .86, 11.6)
    k = Kit(M)
    for i in range(9):
        x, z = -10.4 + i * 2.6, FAR + 3.4 - .8 * (i % 2)
        if i == 4:
            k.shape('gold', *tube([(x - 1.2, 11.6, z + 1.6), (x - 1.4, 19.2, z + 1.6), (x - .4, 19.6, z + 1.6), (x + .7, 17.4, z + 1.6), (x + 1.0, 15.2, z + 1.6), (x - 1.0, 12.0, z + 1.6)], .16, 8))
        else:
            v, f = spun([(.02, -.10), (.34, -.08), (.36, .08), (.02, .10)], 14)
            v = np.asarray(v) @ np.array([[1, 0, 0], [0, .3, .95], [0, -.95, .3]])
            k.shape('wood', *at((v * (1, 1.5, 1), f), x + .1, 17.6, z + 1.5)).shape('wood', *tube([(x + .1, 17.9, z + 1.6), (x + .5, 18.8, z + 2.0)], .05, 5))
    W.put(k.mesh('music'), (0, FL, 0), 0, 1.0, (0, 0), 'ball')


def main(out, ws, samples, scale):
    W.begin('winter', EYE, (0, 1, 0), haze=(99999, (0, 0, 0), (0, 0, 0)))
    W.LAYERS = {'ball': {'f': list(VIEW), 'size': list(SIZE)}}
    W.WHERE['ball'] = bpy.data.collections.new('ball')
    bpy.context.scene.collection.children.link(W.WHERE['ball'])
    build(ws)
    W.light(np.broadcast_to(np.array((.24, .195, .15), f32), (8, 16, 3)), 0.0, (1, 1, 1))      # what goes to and fro between the walls more often than the light is followed
    os.makedirs(out, exist_ok=True)
    W.render(out, 'ball', samples, scale)
    a = np.load(os.path.join(out, 'ball-0.npz'))['a'][..., :3].astype(f32)
    a = np.clip(a / 3.4, 0, 1)                                       # coded as ../../view.py codes the far views
    c = np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)
    Image.fromarray((c * 255 + .5).astype(np.uint8)).save(os.path.join(out, 'ball-c.png'))
    print('mean light', a.mean((0, 1)) * 3.4)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]), float(sys.argv[4]))
