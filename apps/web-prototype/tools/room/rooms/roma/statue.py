"""The arena's sculpture.   Run with Blender's Python: statue.py OUT [names...]   (griffin=.38: with that share of its triangles)
    victory   a winged Victory in gilt bronze on her globe, a wreath held out
    trophy    captured arms hung on a stake: cuirass, helmet, shields, spears
    wolf      the she-wolf with the twins, bronze (her side to the front)
    lion      a lion at rest, marble
    griffin   what the table stands on: the fore part of a winged lion on one great paw
    helmet    a gladiator's, with visor and crest
    eagle     a legion's, on its thunderbolt
Each faces +z with its foot at y = 0; units are the room's."""
import math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '..', '..')]
import carve
import sdf as S
from carve import mirrored
from sdf import f32, smin, smax, step

STUFFS = ['marble', 'porphyry', 'giallo', 'verde', 'bronze', 'gold', 'silver', 'iron', 'walnut', 'leather', 'linen', 'red', 'purple', 'grape', 'bark', 'soot']      # as in ../roma.js
W = carve.Sheet(STUFFS)
TAU = math.tau


KEEP = 1.0                                               # the share of its triangles a thing is left with: main() sets it from ALL


def solid(f, lo, hi, cell, n, *more):
    return W.solid(f, lo, hi, cell, round(n * KEEP), *more)


def fold(a):
    return np.sqrt(np.abs(np.sin(a)) + 1e-4)


def many(fs):
    d = None
    for f in fs:
        d = f if d is None else np.minimum(d, f)
    return d


def feathers(u, v, w, S0, W0, T0, long=1.3, n=(9, 8), wide=.11, first=82, last=-66):
    """a wing in its own plane: u outward, v up, w its thickness (outer side +). S0 the shoulder, W0 the wrist, T0 where the
    longest feathers start. Three layers, one over the other like tiles"""
    P = np.stack([u, v, w * 2.4], 1).astype(f32)
    S0, W0, T0 = (np.array(k, float) for k in (S0, W0, T0))
    ds, m = [], sum(n)
    for row, (part, lift, thick) in enumerate(((1.0, 0, 1), (.58, .11, 1.0), (.30, .21, .95))):
        for i in range(m):
            t = i / (m - 1)
            a = math.radians(first + (last - first) * t ** .85)
            b = W0 + (T0 - W0) * (1 - i / n[0]) if i < n[0] else W0 + (S0 - W0) * ((i - n[0] + .5) / n[1])
            l = long * part * (1 - .42 * t) * (1 if i else .92)
            c = b + np.array([math.cos(a), math.sin(a)]) * l
            ds.append(S.bar(P, (*b, lift), (*c, lift * .5), wide * .62 * thick, wide * thick * (1.12 if row == 0 else 1.2)))
    d = many(ds)
    d = smin(d, S.rope(P, [(*S0, .16), (*W0, .20), (*T0, .10)], [wide * 1.9, wide * 1.5, wide * .8]), .05)
    return d * .72


# ---- Victory: she alights, the wind of her flight still in her clothes ------------------------------------------
def robe(p):
    y = p[:, 1]
    cz = -.34 * step(2.6, 0, y)
    r, a = np.hypot(p[:, 0] * .96, (p[:, 2] - cz) / .92), np.arctan2(p[:, 0], p[:, 2] - cz)
    base = np.interp(y, [0, .4, 1.4, 2.4, 3.0, 3.4], [.86, .76, .60, .54, .43, .38])
    b = a + .16 * np.sin(y * 1.5 + a) + .10 * np.sin(3 * a)
    calm = np.exp(-((a - .45) / .6) ** 2) * .8
    d = (r - (base + .05 - (.19 - .022 * y) * (1 - calm) * (1 - fold(b * 8)))) * .62
    leg = smin(S.bar(p, (.20, 2.6, .10), (.27, 1.5, .47), .33, .26), S.bar(p, (.27, 1.5, .47), (.30, .2, .22), .25, .16), .08)
    leg = np.minimum(leg, smin(S.bar(p, (-.20, 2.6, .04), (-.24, 1.45, .20), .32, .24), S.bar(p, (-.24, 1.45, .20), (-.27, .2, -.28), .23, .15), .08))
    d = smin(d, leg, .16)
    return smax(d, .07 + .07 * np.sin(a * 9) - y, .03)


def bodice(p):
    y = p[:, 1]
    q = mirrored(p)
    r, a = np.hypot(p[:, 0], p[:, 2] / .80), np.arctan2(p[:, 0], p[:, 2])
    base = np.interp(y, [2.1, 2.7, 3.08, 3.16, 3.24, 3.36, 3.75, 4.1, 4.35], [.80, .64, .48, .37, .37, .47, .55, .50, .22])
    b = a + .12 * np.sin(2 * a + 1)
    d = (r - (base + .02 - (.12 - .05 * step(3.0, 3.8, y)) * (1 - fold(b * 9)))) * .66
    d = smin(d, S.egg(q, (.21, 3.78, .24), (.235, .22, .22)), .10)
    d = smin(d, S.bar(q, (0, 4.12, -.02), (.50, 4.05, -.03), .20, .17), .12)
    hem = 2.24 + .20 * np.abs(np.sin(b * 9)) - .16 * np.exp(-((np.abs(a) - 1.6) / .5) ** 2)
    return smax(smax(d, hem - y, .03), y - 4.26, .05)


def flesh(p):
    q = mirrored(p)
    d = smin(S.bar(p, (0, 4.05, 0), (0, 4.50, .05), .15, .135), S.egg(p, (0, 4.14, .04), (.34, .12, .22)), .08)
    d = smin(d, S.egg(p, (0, 4.80, .09), (.215, .275, .245)), .04)
    d = smin(d, S.bar(p, (0, 4.86, .30), (0, 4.74, .375), .030, .042), .03)                   # nose, brow, lips, chin
    d = smin(d, S.bar(q, (.03, 4.90, .305), (.14, 4.91, .245), .030, .022), .025)
    d = smax(d, -S.egg(q, (.088, 4.845, .345), (.050, .030, .050)), .02)
    d = smin(d, S.egg(p, (0, 4.665, .318), (.060, .026, .030)), .015)
    d = smin(d, S.egg(p, (0, 4.575, .27), (.075, .05, .06)), .03)
    for s, e, h in ((-1, (-.92, 4.28, .40), (-.92, 4.82, .92)), (1, (.86, 3.34, -.02), (.80, 3.02, .62))):
        a = smin(S.bar(p, (s * .52, 4.04, -.02), e, .155, .115), S.bar(p, e, h, .115, .072), .04)
        a = smin(a, S.egg(p, h, (.085, .11, .10)), .04)
        for i in range(3):
            a = smin(a, S.bar(p, np.array(h) + (.02 * s, .05 - .05 * i, .06), np.array(h) + (.05 * -s, .06 - .05 * i, .19), .032, .024), .015)
        d = smin(d, a, .04)
    for x, z in ((.30, .34), (-.27, -.16)):
        d = np.minimum(d, S.bar(p, (x, .12, z - .10), (x, .03, z + .24), .10, .055))
    return d


def hairdo(p):
    q = mirrored(p)
    d = S.egg(p, (0, 4.87, .015), (.245, .27, .27))
    d = smax(d, .055 + (p[:, 2] - .16) - (np.abs(p[:, 0]) * .75) - (p[:, 1] - 4.95) * .55, .03)
    a = np.arctan2(p[:, 0], p[:, 1] - 4.85)
    d = d - .014 * np.abs(np.sin(a * 9 + p[:, 2] * 9))
    d = smin(d, S.egg(p, (0, 5.02, -.26), (.13, .12, .13)), .04)                                  # knot, and a band of leaves
    return np.minimum(d, S.ring(S.turn(p, -.35, 0, (0, 4.95, 0)), (0, 4.95, 0), .262, .030, 1))


def carried(p):
    """the wreath in her right hand, a branch of palm on her left arm"""
    c = np.array((-.92, 5.12, 1.06), f32)
    q = S.turn(p, .25, 1, c)
    r, a = np.hypot(q[:, 0] - c[0], q[:, 1] - c[1]), np.arctan2(q[:, 0] - c[0], q[:, 1] - c[1])
    lf = np.abs(np.sin(a * 11 + .9 * np.sign(r - .42)))
    d = np.maximum(np.abs(r - .42) - (.045 + .115 * lf * step(0, .5, np.abs(a) + .2)), np.abs(q[:, 2] - c[2]) - .045) * .6
    t = [(.80, 2.5, .72), (.82, 3.02, .66), (1.02, 3.9, .42), (1.30, 4.75, .12), (1.62, 5.35, -.12)]
    d = np.minimum(d, S.rope(p, t, [.03, .035, .03, .025, .015]))
    for i in range(13):
        k = i / 12
        j = 1 + k * 3 * .999
        a0, b0 = np.array(t[int(j)]), np.array(t[min(4, int(j) + 1)])
        o = a0 + (b0 - a0) * (j - int(j))
        for s in (-1, 1):
            d = np.minimum(d, S.bar(p, o, o + np.array((s * (.30 - .16 * k) + .06, .34 - .06 * k, -.10)), .026, .010))
    return d


def victorywings(p):
    q = S.turn(mirrored(p), -.52, 1, (.16, 0, -.24))
    return feathers(q[:, 0] - .16, q[:, 1] - 3.95, -(q[:, 2] + .30), (0, 0), (.62, .95), (.95, 1.45), 1.55, (9, 9), .125)


def globe(p):
    q = p - np.array((0, -.68, 0), f32)
    d = S.ball(q, (0, 0, 0), .78)
    a = S.turn(q, .5, 0)
    return np.minimum(d, np.maximum(np.abs(a[:, 1]) - .055, np.abs(np.linalg.norm(q, axis=1) - .79) - .035))


def victory():
    up = lambda f: (lambda p: f(p - np.array((0, 1.42, .02), f32)))
    pale = [1.0, .97, .86]
    return [solid(up(robe), (-1.1, 1.3, -1.3), (1.1, 5.0, 1.0), .034, 1500, 'gold', pale), solid(up(bodice), (-1, 3.4, -.9), (1, 5.9, .9), .030, 950, 'gold', [1.0, .92, .76]), solid(up(flesh), (-1.3, 1.3, -.7), (1.3, 6.8, 1.4), .026, 1500, 'gold'),
            solid(up(hairdo), (-.4, 5.8, -.6), (.4, 6.8, .6), .020, 420, 'gold', [.86, .74, .54]), solid(up(carried), (-1.6, 3.6, -.5), (2.2, 7.3, 1.5), .024, 1300, 'gold', [.92, 1.0, .70]),
            solid(up(victorywings), (-3.0, 3.6, -2.4), (3.0, 8.9, .4), .034, 2700, 'gold', [1.04, 1.0, .90]), solid(up(globe), (-.9, -.1, -.9), (.9, 1.6, .9), .034, 420, 'bronze', [.75, .8, .8])]


# ---- arms ---------------------------------------------------------------------------------------------------------
def cuirass(p):
    q = mirrored(p)
    y = p[:, 1]
    d = S.egg(p, (0, 3.35, 0), (.80, .95, .56))
    d = smin(d, S.egg(p, (0, 2.60, .02), (.62, .70, .48)), .30)
    d = smin(d, S.egg(q, (.34, 3.62, .34), (.40, .34, .24)), .10)                                 # the muscles beaten into it
    for i, h in enumerate((3.12, 2.84, 2.58)):
        d = smin(d, S.egg(q, (.17, h, .44 - .02 * i), (.17, .13, .10)), .035)
    d = smin(d, S.egg(q, (.50, 2.85, .22), (.16, .42, .22)), .10)
    d = smin(d, S.bar(q, (.40, 4.02, -.10), (.86, 3.86, -.04), .24, .24), .16)
    d = smax(d, -S.egg(p, (0, 4.45, .05), (.36, .42, .40)), .05)                                  # open at neck and arms
    d = smax(d, -S.egg(q, (1.06, 3.62, 0), (.24, .36, .34)), .05)
    d = smax(d, 2.22 + .10 * np.cos(p[:, 0] * 3) - y, .04)
    for h in (2.26,):
        d = np.minimum(d, np.maximum(np.abs(np.hypot(p[:, 0] / 1.28, p[:, 2]) - .47) - .05, np.abs(y - h) - .06))
    return d


def strips(p):
    y = p[:, 1]
    r, a = np.hypot(p[:, 0] / 1.28, p[:, 2]), np.arctan2(p[:, 0] / 1.28, p[:, 2])
    c = np.abs(np.sin(a * 9))
    d = np.maximum(np.maximum(np.abs(r - .46 - .16 * (2.3 - y)) - .035, np.maximum(1.42 + .10 * (1 - c) - y, y - 2.28)), .20 - c * .5) * .7
    q = mirrored(p)
    e = np.hypot(q[:, 0] - .98, (q[:, 2]) * .9)
    b = np.arctan2(q[:, 0] - .98, q[:, 2])
    sl = np.maximum(np.maximum(np.abs(e - .30 - .10 * (3.9 - y)) - .035, np.maximum(3.12 - y, y - 3.84)), .20 - np.abs(np.sin(b * 6)) * .5) * .7
    return np.minimum(d, sl)


def headpiece(p, c=(0, 4.95, .02), k=1.0):
    q = mirrored((p - np.array(c, f32)) / k)
    y, z = q[:, 1], q[:, 2]
    d = S.egg(q, (0, .12, 0), (.40, .44, .48))
    d = smax(d, -S.egg(q, (0, -.22, .50), (.28, .40, .36)), .03)
    d = smax(d, -.30 - y, .03)
    d = np.minimum(d, np.maximum(np.abs(S.egg(q, (0, .12, 0), (.43, .47, .51))) - .03, np.abs(y - .16 - .10 * step(.5, 0, q[:, 0]) * step(0, .4, z)) - .05))
    d = smin(d, np.maximum(np.abs(np.hypot(q[:, 0], z + .05) - .44 - .25 * (-.12 - y)) - .035, np.maximum(np.maximum(z + .12, y + .02), -.34 - y)), .04)
    return np.minimum(d, S.box(q, (.36, -.22, .20), (.035, .24, .13), .05)) * k


def plume(p, c=(0, 4.95, .02), k=1.0):
    q = (p - np.array(c, f32)) / k
    r, a = np.hypot(q[:, 1] - .10, q[:, 2]), np.arctan2(-q[:, 2], q[:, 1] - .10)
    d = np.maximum(np.maximum(np.abs(q[:, 0]) - .075 + .012 * np.abs(np.sin(a * 20)), np.maximum(r - .86 + .03 * np.abs(np.sin(a * 10)), .50 - r)), np.maximum(-1.0 - a, a - 2.1))
    return d * .8 * k


SHIELDS = [((-1.52, 2.75, .12), .30, -.22), ((1.52, 2.75, .12), -.30, .22)]


def shields(p):
    d = None
    for c, tz, ty in SHIELDS:
        q = S.turn(S.turn(p, tz, 2, c), ty, 1, c) - np.array(c, f32)
        e = np.hypot(q[:, 0] / .72, q[:, 1] / 1.25)
        a = np.maximum(np.abs(q[:, 2] - .26 * (1 - e * e)) - .045, (e - 1) * .72)
        d = a if d is None else np.minimum(d, a)
    return d


def shieldgold(p):
    d = None
    for c, tz, ty in SHIELDS:
        q = S.turn(S.turn(p, tz, 2, c), ty, 1, c) - np.array(c, f32)
        e, a = np.hypot(q[:, 0] / .72, q[:, 1] / 1.25), np.arctan2(q[:, 0] / .72, q[:, 1] / 1.25)
        z = q[:, 2] - .26 * (1 - e * e)
        b = np.maximum(np.abs(e - .96) * .72 - .055, np.abs(z) - .085)
        b = np.minimum(b, np.maximum((e - .26) * .72, np.abs(z) - .12))
        ray = np.maximum(np.maximum((np.abs(np.sin(a * 4)) * e - .115) * .72, np.abs(e - .55) * .72 - .23), np.abs(z) - .075)
        b = np.minimum(b, ray * .8)
        d = b if d is None else np.minimum(d, b)
    return d


def shafts(p):
    d = S.bar(p, (0, 0, -.12), (0, 5.0, -.05), .17, .12)
    for a, b in (((-1.35, .1, -.45), (1.25, 5.9, -.45)), ((1.35, .1, -.62), (-1.25, 5.9, -.62)), ((-.55, .1, -.55), (-.85, 6.3, -.5)), ((.55, .1, -.55), (.85, 6.3, -.5))):
        d = np.minimum(d, S.bar(p, a, b, .055, .045))
    return d


def points(p):
    d = None
    for (x, y, z), t in (((1.38, 6.22, -.45), -.42), ((-1.38, 6.22, -.62), .42), ((-.87, 6.65, -.5), .05), ((.87, 6.65, -.5), -.05)):
        q = S.turn(p, t, 2, (x, y, z)) - np.array((x, y, z), f32)
        k = np.maximum(np.abs(q[:, 0]) - .15 * np.clip(1 - np.abs(q[:, 1] + .14) / (.30 if t else .5), 0, 1), np.abs(q[:, 2]) - .035) * .6
        k = np.maximum(k, np.abs(q[:, 1]) - .55)
        d = k if d is None else np.minimum(d, k)
    return d


def heap(p):
    """what lies at the stake's foot: greaves, a round shield, a fallen helmet"""
    q = mirrored(p)
    d = smin(S.bar(q, (.42, .15, .42), (.46, 1.05, .30), .19, .24), S.egg(q, (.46, 1.12, .40), (.20, .17, .15)), .05)
    return np.minimum(d, S.egg(p, (0, .10, .0), (1.25, .28, .72)))


def trophy():
    return [solid(cuirass, (-1.3, 1.9, -.8), (1.3, 4.5, .9), .030, 1500, 'gold', [1.0, .94, .80]), solid(strips, (-1.6, 1.2, -1.0), (1.6, 4.0, 1.0), .028, 900, 'leather', [1.2, .95, .8]), solid(headpiece, (-.7, 4.3, -.7), (.7, 5.7, .7), .022, 600, 'bronze', [1.3, 1.25, 1.1]),
            solid(plume, (-.2, 4.6, -1.0), (.2, 6.1, 1.0), .024, 260, 'red', [1.4, .9, .8]), solid(shields, (-2.6, 1.2, -.7), (2.6, 4.2, .9), .032, 480, 'red', [1.0, .55, .55]), solid(shieldgold, (-2.6, 1.2, -.7), (2.6, 4.2, .9), .026, 1000, 'gold'),
            solid(shafts, (-1.6, -.02, -.8), (1.6, 6.5, .2), .036, 340, 'walnut'), solid(points, (-1.8, 5.5, -.8), (1.8, 7.3, -.3), .022, 260, 'silver'), solid(heap, (-1.4, -.1, -.9), (1.4, 1.5, .9), .034, 460, 'bronze')]


# ---- the she-wolf ----------------------------------------------------------------------------------------------------
def wolf(p):
    y, z = p[:, 1], p[:, 2]
    q = p.copy()
    q[:, 2] = np.abs(z)
    d = S.rope(p, [(-1.75, 2.42, 0), (-.9, 2.42, 0), (.2, 2.45, 0), (1.25, 2.55, 0)], [.56, .50, .58, .70])
    d = smin(d, S.egg(q, (-1.62, 2.10, .30), (.52, .70, .36)), .14)
    d = smin(d, S.egg(q, (1.32, 2.15, .32), (.44, .72, .34)), .14)
    rib = np.sin((p[:, 0] + .25 * (2.6 - y)) * 14) * step(-.75, -.55, p[:, 0]) * step(1.05, .85, p[:, 0]) * step(.2, .4, np.abs(z)) * step(1.95, 2.15, y) * step(2.95, 2.75, y)
    d = d - .022 * rib
    neck = smin(S.bar(p, (1.35, 2.72, .02), (2.02, 3.42, .22), .60, .44), S.egg(p, (2.18, 3.62, .42), (.40, .36, .42)), .12)
    curl = np.sin(y * 13 + np.floor(p[:, 0] * 5) * 1.6) * np.sin(p[:, 0] * 15.7 + z * 6)
    d = smin(d, neck - .032 * curl * step(1.2, 1.5, p[:, 0] + (y - 2.6) * .5), .12)
    d = smin(d, S.rope(p, [(2.24, 3.58, .66), (2.40, 3.48, 1.02), (2.54, 3.40, 1.30)], [.25, .19, .15]), .08)
    d = smax(d, -S.rope(p, [(2.24, 3.34, .98), (2.46, 3.29, 1.22), (2.60, 3.27, 1.46)], [.03, .045, .06]), .03)
    d = smin(d, S.rope(p, [(2.24, 3.28, .84), (2.40, 3.22, 1.08), (2.50, 3.20, 1.26)], [.12, .09, .07]), .03)
    d = smin(d, S.egg(p, (2.58, 3.50, 1.40), (.085, .07, .07)), .03)
    for a, b in (((1.90, 3.92, .34), (1.80, 4.24, .26)), ((2.42, 3.90, .26), (2.52, 4.22, .16))):
        d = smin(d, S.bar(p, a, b, .15, .05), .04)
    for e in ((2.10, 3.68, .80), (2.44, 3.67, .74)):
        d = smin(d, S.egg(p, e, (.07, .055, .06)), .03)
    for s, fx in ((-1, .10), (1, -.10)):
        k = np.array((0, 0, s * .36))
        f = smin(S.bar(p, k + (1.36 + fx, 2.0, 0), k + (1.40 + fx * 1.6, 1.1, .02 * s), .30, .155), S.bar(p, k + (1.40 + fx * 1.6, 1.1, .02 * s), k + (1.38 + fx * 2.2, .24, .03 * s), .145, .115), .05)
        f = smin(f, S.egg(p, k + (1.50 + fx * 2.2, .13, .03 * s), (.25, .13, .16)), .05)
        h = smin(S.bar(p, k + (-1.55 + fx, 2.0, 0), k + (-1.22 + fx, 1.42, .04 * s), .42, .22), S.bar(p, k + (-1.22 + fx, 1.42, .04 * s), k + (-1.72 + fx, .84, .06 * s), .20, .125), .06)
        h = smin(h, S.bar(p, k + (-1.72 + fx, .84, .06 * s), k + (-1.62 + fx, .22, .06 * s), .125, .105), .04)
        h = smin(h, S.egg(p, k + (-1.50 + fx, .13, .06 * s), (.25, .13, .16)), .05)
        d = smin(d, np.minimum(f, h), .10)
    d = smin(d, S.rope(p, [(-2.10, 2.55, 0), (-2.52, 2.05, .02), (-2.52, 1.3, .06), (-2.36, .72, .10)], [.16, .13, .15, .06]), .08)
    for x in (-.55, -.10, .35, .78):
        d = smin(d, S.egg(q, (x, 1.86, .16), (.10, .16, .09)), .05)
    return d


def twins(p):
    d = None
    for x, z, t, up in ((-.42, .14, .5, .0), (.50, .10, -.6, .10)):
        c = np.array((x, 0, z))
        q = S.turn(p, t, 1, c) - np.array(c, f32)
        b = smin(S.egg(q, (0, .66 + up, 0), (.24, .34, .22)), S.egg(q, (0, 1.22 + up, .06), (.19, .21, .20)), .05)
        m = mirrored(q)
        b = smin(b, smin(S.bar(m, (.12, .42 + up, .02), (.24, .30, .36), .14, .10), S.bar(m, (.24, .30, .36), (.22, .08, .10), .095, .06), .03), .04)
        b = smin(b, smin(S.bar(m, (.18, .90 + up, .02), (.30, 1.12 + up, .24), .085, .07), S.bar(m, (.30, 1.12 + up, .24), (.16, 1.50 + up, .30), .065, .055), .03), .04)
        b = smin(b, S.egg(q, (0, 1.20 + up, .25), (.035, .035, .04)), .02) - .010 * np.sin(q[:, 0] * 40) * np.sin(q[:, 1] * 40) * step(1.26 + up, 1.32 + up, q[:, 1])
        d = b if d is None else np.minimum(d, b)
    return d


def shewolf():
    return [solid(wolf, (-2.9, -.02, -1.1), (3.0, 4.5, 1.8), .034, 3600, 'bronze', [.62, .74, .72], 1.7), solid(twins, (-1.1, -.02, -.6), (1.2, 1.95, .8), .022, 1500, 'bronze', [.95, .95, .82], 1.7)]


# ---- the lion at rest ---------------------------------------------------------------------------------------------------
def maned(p, c, k=1.0):
    """a lion's head and mane, looking along +z: c the middle of the skull"""
    q = mirrored((p - np.array(c, f32)) / k)
    x, y, z = q[:, 0], q[:, 1], q[:, 2]
    r, a = np.hypot(x, y + .06), np.arctan2(x, y + .06)
    lock = np.abs(np.sin(a * 8.5 + 1.2 * np.sin(r * 7) + z * 1.5)) ** .7
    m = S.egg(q, (0, -.14, -.44), (.92, 1.08, .72))
    m = m - .080 * lock * step(.35, .7, r) + .045 * np.sin(r * 13 + 2 * a) * step(.4, .8, r)
    h = S.egg(q, (0, .04, .06), (.50, .52, .56))
    h = smin(h, S.box(q, (0, -.16, .50), (.17, .13, .18), .12), .10)                                # the muzzle
    h = smin(h, S.egg(q, (.13, -.18, .66), (.15, .12, .12)), .05)
    h = smin(h, S.egg(q, (0, -.36, .52), (.15, .09, .13)), .05)
    h = smin(h, S.bar(q, (0, .22, .50), (0, -.02, .72), .085, .095), .05)                            # the nose
    h = smin(h, S.egg(q, (0, -.02, .775), (.11, .055, .05)), .03)
    h = smin(h, S.bar(q, (.06, .24, .52), (.30, .20, .42), .075, .06), .05)                          # brows
    h = smax(h, -S.egg(q, (.205, .115, .560), (.085, .045, .06)), .03)
    h = np.minimum(h, S.ball(q, (.200, .115, .475), .062))
    h = smax(h, -np.maximum(np.abs(y + .275) - .012, .45 - z), .02)
    e = smax(S.egg(q, (.47, .56, .06), (.17, .18, .10)), -S.egg(q, (.49, .57, .16), (.10, .11, .07)), .02)
    return smin(smin(m, h, .10), e, .04) * k


def lion(p):
    q = mirrored(p)
    d = S.rope(p, [(0, 1.02, -1.55), (0, 1.10, -.6), (0, 1.35, .55)], [.74, .74, .80])
    d = smin(d, S.egg(p, (0, 1.25, .85), (.78, .95, .62)), .2)
    d = smin(d, S.egg(q, (.60, .92, -1.55), (.44, .82, .78)), .12)
    d = smin(d, S.bar(q, (.80, .26, -1.75), (.86, .25, -.55), .25, .22), .10)
    d = smin(d, S.egg(q, (.86, .22, -.38), (.24, .20, .28)), .05)
    d = smin(d, S.bar(q, (.60, 1.1, .75), (.60, .45, 1.0), .36, .27), .12)
    d = smin(d, S.bar(q, (.60, .28, .75), (.58, .26, 2.25), .27, .23), .10)
    paw = S.egg(q, (.58, .25, 2.50), (.28, .24, .34))
    for i in range(4):
        paw = smin(paw, S.egg(q, (.58 + (i - 1.5) * .135, .17, 2.76 - .05 * abs(i - 1.5)), (.078, .13, .14)), .03)
    d = smin(d, paw, .06)
    d = smin(d, maned(p, (0, 2.28, 1.10), 1.0), .16)
    d = smin(d, S.rope(p, [(.0, .80, -2.3), (.55, .30, -2.55), (1.05, .20, -2.0), (1.18, .20, -1.2), (1.05, .22, -.75)], [.13, .10, .09, .10, .16]), .05)
    return smax(d, -p[:, 1], .03)


def restinglion():
    return [solid(lion, (-1.5, -.02, -2.9), (1.5, 3.7, 3.1), .034, 5200, 'marble', [1.0, .97, .90], 3.0)]


# ---- what the table stands on ------------------------------------------------------------------------------------------------
def griffin(p):
    q = mirrored(p)
    d = S.egg(p, (0, .26, .66), (.34, .27, .42))
    for x in (-.24, -.08, .08, .24):
        d = smin(d, S.egg(p, (x, .18, .98 - .5 * x * x), (.10, .16, .19)), .035)
    d = smin(d, S.rope(p, [(0, .45, .52), (0, .95, .40), (0, 1.45, .46), (0, 1.95, .42)], [.24, .19, .24, .34]), .10)
    d = smin(d, S.egg(p, (0, 2.10, .30), (.44, .52, .42)), .12)
    d = smin(d, maned(p, (0, 2.72, .50), .50), .08)
    back = S.box(p, (0, 1.72, -.42), (.24, 1.72, .22), .05)
    d = smin(d, back, .06)
    a = np.arctan2(q[:, 0], p[:, 2] - .42)                                                           # leaves round the leg's top
    r = np.hypot(q[:, 0], p[:, 2] - .42)
    lf = np.abs(np.sin(a * 3.5))
    d = np.minimum(d, np.maximum(np.maximum(r - (.24 + .13 * step(1.25, 1.75, p[:, 1]) + .08 * lf), 1.18 - p[:, 1]), p[:, 1] - 1.40 - .42 * lf ** .7) * .75)
    d = np.minimum(d, S.box(p, (0, .06, .20), (.46, .09, .98), .03))
    return smax(d, p[:, 1] - 3.44, .02)


def griffinwings(p):
    q = mirrored(p)
    t = q.copy()
    u, v = -(t[:, 2] - .12), t[:, 1] - 2.15
    k = S.rope(np.stack([u, v, 0 * u], 1).astype(f32), [(0, 0, 0), (.3, .4, 0)], .1)
    out = t[:, 0] - .36 - .20 * np.clip(u, 0, 1.2)
    return np.maximum(feathers(u, v, out, (-.16, -.30), (.02, .55), (.22, .92), .98, (6, 6), .098, 62, -58), p[:, 1] - 3.44)


def support():
    return [solid(griffin, (-.7, -.04, -.8), (.7, 3.6, 1.3), .024, 2300, 'marble', [1.0, .97, .90], 2.6), solid(griffinwings, (-1.2, .9, -1.5), (1.2, 3.6, .7), .022, 1300, 'marble', [1.0, .97, .90], 2.6)]


# ---- a gladiator's helmet ----------------------------------------------------------------------------------------------------
def casque(p):
    q = mirrored(p)
    y, z = p[:, 1], p[:, 2]
    d = S.egg(p, (0, 1.02, -.02), (.60, .60, .68))
    d = smax(d, .92 - y, .03)
    wide = np.hypot(p[:, 0], z * .92)
    lip = .90 - .16 * step(.2, .9, z) + .06 * np.abs(q[:, 0])
    d = np.minimum(d, np.maximum(np.abs(y - lip + .22 * (wide - .6)) - .030, np.maximum(wide - 1.0, .50 - wide)) * .85)
    d = np.minimum(d, S.ring(p * np.array((1, 0, .92), f32) + np.array((0, 1, 0), f32) * (y - lip + .22 * .4)[:, None], (0, 0, 0), 1.0, .042, 1))
    r, a = np.hypot(p[:, 0], (z - .02) * .92), np.arctan2(p[:, 0], z - .02)
    foot = .02 + .14 * step(.25, 1.5, np.abs(a)) + .05 * np.abs(a)
    plate = np.maximum(r - .60 + .10 * step(.9, .2, y) * step(1.6, .9, np.abs(a)) - .05 * np.exp(-(a / .10) ** 2), np.maximum(foot - y, y - .90))
    d = np.minimum(d, plate)
    guard = np.maximum(np.maximum(r - .62 - .42 * np.clip(.40 - y, 0, 1), np.maximum(.12 - y, y - .90)), z + .18)
    return smin(d, guard, .03)


EYES = [(s * .275, .575) for s in (-1, 1)]


def visor(p, x, y):
    """how far a point is from the visor's plate, and where it lies on it, seen from the hole's middle"""
    r, a = np.hypot(p[:, 0], (p[:, 2] - .02) * .92), np.arctan2(p[:, 0], p[:, 2] - .02)
    a0 = math.asin(x / .55)
    return r - .60 + .10 * step(.9, .2, p[:, 1]) * step(1.6, .9, np.abs(a)), (a - a0) * .56, p[:, 1] - y


def dark(p):
    return many([np.maximum(np.hypot(u, v) - .205, np.abs(h) - .014) for h, u, v in (visor(p, *e) for e in EYES)])


def grille(p):
    out = []
    for h, u, v in (visor(p, *e) for e in EYES):
        k, c = np.hypot(u, v), .098
        bars = np.minimum(np.abs(np.mod(u + v, c) - c / 2), np.abs(np.mod(u - v, c) - c / 2)) * .707 - .013
        out.append(np.minimum(np.maximum(np.maximum(bars, k - .20), np.abs(h - .012) - .016), np.maximum(np.abs(k - .205) - .022, np.abs(h - .01) - .035)))
    return many(out) * .9


def comb(p):
    """its crest, a dolphin's back with a fringe of feathers"""
    y, z = p[:, 1] - 1.0, p[:, 2] + .02
    r, a = np.hypot(y, z), np.arctan2(-z, y)
    top = 1.02 - .10 * step(.6, 1.8, a) + .10 * step(-.2, -.9, a)
    d = np.maximum(np.maximum(np.abs(p[:, 0]) - .055 + .02 * step(.6, 1, r), np.maximum(r - top, .55 - r)), np.maximum(-1.05 - a, a - 1.75))
    return np.minimum(d, np.maximum(np.maximum(np.abs(p[:, 0]) - .085, np.abs(r - .70) - .045), np.maximum(-1.05 - a, a - 1.75))) * .85


def fringe(p):
    y, z = p[:, 1] - 1.0, p[:, 2] + .02
    r, a = np.hypot(y, z), np.arctan2(-z, y)
    top = 1.02 - .10 * step(.6, 1.8, a) + .10 * step(-.2, -.9, a)
    d = np.maximum(np.maximum(np.abs(p[:, 0]) - .05 + .014 * np.abs(np.sin(a * 24)), np.maximum(r - top - .24 + .05 * np.abs(np.sin(a * 12)), top - .02 - r)), np.maximum(-.98 - a, a - 1.70))
    return d * .8


def headgear():
    return [solid(casque, (-1.15, -.02, -1.2), (1.15, 1.75, 1.2), .020, 1500, 'bronze', [1.35, 1.30, 1.15], 1.4), solid(dark, (-.7, .2, -.2), (.7, .9, .9), .014, 120, 'soot'), solid(grille, (-.7, .2, -.2), (.7, .9, .9), .0105, 900, 'gold', None, 1.4), solid(comb, (-.2, .9, -1.2), (.2, 2.2, 1.2), .016, 420, 'gold', None, 1.4), solid(fringe, (-.2, .9, -1.5), (.2, 2.5, 1.4), .018, 420, 'red', [1.5, .85, .75], 1.4)]


def headgear_far():                                       # the same, for the rack that nobody comes near
    return [solid(casque, (-1.15, -.02, -1.2), (1.15, 1.75, 1.2), .030, 620, 'bronze', [1.35, 1.30, 1.15], 1.4), solid(dark, (-.7, .2, -.2), (.7, .9, .9), .030, 90, 'soot', [1.6, 1.3, 1.1]), solid(comb, (-.2, .9, -1.2), (.2, 2.2, 1.2), .026, 200, 'gold', None, 1.4), solid(fringe, (-.2, .9, -1.5), (.2, 2.5, 1.4), .030, 220, 'red', [1.5, .85, .75], 1.4)]


# ---- a legion's eagle ----------------------------------------------------------------------------------------------------------
def aquila(p):
    q = mirrored(p)
    d = S.egg(p, (0, .74, .04), (.23, .42, .23)) - .010 * np.sin(p[:, 1] * 40) * np.sin(p[:, 0] * 30)
    d = smin(d, S.egg(p, (.05, 1.24, .10), (.15, .16, .17)), .09)
    d = smin(d, S.rope(p, [(.08, 1.27, .23), (.15, 1.25, .37), (.17, 1.14, .42)], [.075, .055, .018]), .03)
    d = smin(d, S.box(S.turn(p, -.3, 0, (0, .3, -.1)), (0, .20, -.14), (.20, .30, .045), .04), .06)
    return smin(d, S.bar(q, (.12, .45, .07), (.16, .14, .10), .11, .065), .05)


def aquilawings(p):
    w = S.turn(mirrored(p), -.18, 1, (.14, 0, -.04))
    return feathers(w[:, 0] - .12, w[:, 1] - .94, (w[:, 2] + .06) * .62, (0, 0), (.44, .44), (.62, .70), .80, (7, 6), .078, 74, -72)


def bolt(p):
    d = S.rope(p, [(-.60, .06, .06), (0, .04, .06), (.60, .06, .06)], [.035, .115, .035]) + .014 * np.sin(p[:, 0] * 34)
    for s in (-1, 1):
        for h in (-.13, .13):
            d = np.minimum(d, S.rope(p, [(s * .18, .06, .06), (s * .36, .06 + h, .06), (s * .46, .06 + h * .4, .06), (s * .66, .06 + h * 1.3, .06)], [.045, .036, .032, .010]))
    return np.minimum(d, S.box(p, (0, -.11, .04), (.40, .09, .20), .025))


def bird():
    return [solid(aquila, (-.4, -.1, -.5), (.4, 1.6, .7), .022, 700, 'gold'), solid(aquilawings, (-1.6, .1, -.5), (1.6, 2.5, .4), .022, 2100, 'gold', [1.04, 1, .92]), solid(bolt, (-.8, -.25, -.25), (.8, .35, .35), .020, 460, 'gold', [.9, .86, .74])]


# name: what makes it, how the look of it is taken, how much of it is kept
ALL = {'victory': (victory, (.35, .05, 1), (900, 1100), .72), 'trophy': (trophy, (.3, .05, 1), (760, 1000), .76), 'wolf': (shewolf, (.12, .12, 1), (1000, 800), .82), 'lion': (restinglion, (.8, .25, 1), (900, 760), .72),
       'griffin': (support, (.9, .10, 1), (640, 900), .66), 'helmet': (headgear, (.55, .15, 1), (760, 800), 1.0), 'helmet-far': (headgear_far, (.55, .15, 1), (760, 800), 1.0), 'eagle': (bird, (.15, .05, 1), (800, 800), .80)}


def main(out, *what):
    global KEEP
    os.makedirs(out, exist_ok=True)
    for n in what or ALL:
        n, _, keep = n.partition('=')
        fn, eye, size, KEEP = ALL[n]
        KEEP = float(keep or KEEP)
        gs = fn()
        W.save(f'{out}/{n}.part', gs)
        print(n, sum(len(g['F']) for g in gs), 'triangles', flush=True)
        if os.environ.get('LOOK'):
            tone = {}
            carve.lit(gs, f"{os.environ['LOOK']}/{n}.png", size, eye, tone)


if __name__ == '__main__':
    main(*sys.argv[1:])
