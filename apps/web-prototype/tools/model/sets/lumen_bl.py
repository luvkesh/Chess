"""Light and Void modelled in Blender (bl.py) to the set's design pictures (cut-outs in
pics/lumen-ref, from the hero pictures): glazed ivory porcelain and midnight enamel, polished
gold (bronze for Void), and light shining from inside (amber for Light, blue for Void).
  /opt/bv/bin/python tools/model/bl.py lumen_bl OUT.jpg r w"""
import math

import bl


GROW = 0.014   # the cut-outs' soft edges sit about a pixel outside the traced outline


def fit(P, h0, h1, tol=0.003):
    """P.fit smoothed harder: the design pictures' soft, glowing edges make the traced outline
    wobble row to row, which a polished body shows as rings"""
    return [(h, r + GROW if r > 0 else r) for h, r in bl.smooth(P.fit(h0, h1), tol)]

PICS = 'tools/model/pics/lumen-ref'
# the design pictures look down on the pieces (a crown's back rim shows well above its front)
TILT = {'w': 15.0, 'b': 22.0}
# the check render keeps a saturated glow its colour
VIEW = {'view': 'Standard', 'look': 'None', 'exposure': -1.3}

_IVORY = bl.mat((226, 232, 238), 0.1, coat=0.8,
                veins={'colour': (200, 206, 214), 'scale': 0.3, 'width': 0.01, 'amount': 0.25, 'warp': 0.35})
_ENAMEL = bl.mat((34, 22, 16), 0.1, coat=0.9)
_GOLD = bl.mat((70, 170, 236), 0.2, 1.0)
_BRONZE = bl.mat((60, 120, 186), 0.24, 1.0)
MATS = {'w': {'body': _IVORY, 'gold': _GOLD, 'crown': _IVORY, 'pilaster': _IVORY, 'light': bl.mat((0, 120, 255), 0.6, glow=0.45, wear=0.0),
              'gem': bl.gem((40, 150, 250))},
        'b': {'body': _ENAMEL, 'gold': _GOLD, 'crown': bl.mat((196, 200, 204), 0.22, 1.0),
              'pilaster': bl.mat((70, 66, 64), 0.25, 1.0), 'light': bl.mat((255, 120, 0), 0.4, glow=0.2, wear=0.0),
              'gem': bl.gem((250, 160, 60))}}
# how the pictures' colours show (BGR samples per class)
PALETTE = {'w': {'light': [(40, 150, 255), (90, 200, 255), (20, 120, 240), (140, 225, 255), (30, 110, 220)],
                 'gold': [(60, 140, 200), (90, 160, 210)],
                 'body': [(220, 225, 230), (190, 196, 205), (240, 242, 245), (160, 168, 180)]},
           'b': {'light': [(255, 170, 60), (255, 210, 120), (230, 120, 30), (255, 240, 190)],
                 'gold': [(60, 120, 186), (90, 160, 220), (40, 80, 130)],
                 'body': [(40, 26, 18), (70, 50, 40), (20, 14, 10), (110, 90, 80)]}}


def rib(P, phi, h0, h1, w, out, mat, body='body', foot=None, n=40, shift=0.0):
    """a square pilaster up a turned part at angle phi: w wide across, standing `out` proud of
    the surface (foot: (up to h, extra) flares it out in a curve to `extra` more at its foot),
    flat faced, sharp edged"""
    s, c = math.sin(phi), math.cos(phi)
    V, F = [], []
    for i in range(n + 1):
        h = h0 + (h1 - h0) * i / n
        o = out + (foot[1] * ((foot[0] - h) / (foot[0] - h0)) ** 2 if foot and h <= foot[0] else 0.0)
        r0 = P.r(h, body) - 0.02
        r1 = P.r(h, body) + o
        for r in (r0, r1):
            for u in (shift - w / 2, shift + w / 2):
                V.append((r * s + u * c, -r * c + u * s, h))
    for i in range(n):
        a, b = 4 * i, 4 * (i + 1)
        F += [(a, a + 1, b + 1, b), (a + 2, b + 2, b + 3, a + 3), (a, b, b + 2, a + 2), (a + 1, a + 3, b + 3, b + 1)]
    F += [(0, 2, 3, 1), (4 * n, 4 * n + 1, 4 * n + 3, 4 * n + 2)]
    return P.add(bl.make('rib', V, F, [P.m(mat)], smooth=True, sharp=30))


def plate(P, hw, h0, h1, phi, mat, body='body', out=0.002, rows=36, cols=8):
    """a thin inlay laid on a part at angle phi from h0 to h1, hw(h) its half width across
    (heights): a lit window, a sill, an arch. Made as a fine grid so it follows the curved
    surface instead of cutting through it"""
    V, F = [], []
    for i in range(rows + 1):
        h = h0 + (h1 - h0) * i / rows
        w = max(hw(h), 1e-4)
        r = max(P.r(h, body), 1e-3)
        for j in range(cols + 1):
            u = -w + 2 * w * j / cols
            Q, N, _, _ = P.frame(h, phi + u / r, body)
            V.append(tuple(Q + N * out))
    for i in range(rows):
        for j in range(cols):
            a = i * (cols + 1) + j
            F.append((a, a + 1, a + cols + 2, a + cols + 1))
    ob = bl.make('plate', V, F, [P.m(mat)], smooth=True, outward=False)
    m = ob.modifiers.new('solid', 'SOLIDIFY')
    m.thickness = 0.004
    m.offset = -1.0
    return P.add(ob)


def drop(h0, h1, w):
    """the design's drop window from h0 to h1: a round bulb (half width w) at its foot drawn up
    into a thin stem with a small knob at its top; its half width at height h"""
    L = h1 - h0

    def f(h):
        t = (h - h0) / L
        if t < 0.3:                                       # the bulb
            return w * math.sqrt(max(0.0, 1 - ((t - 0.17) / 0.17) ** 2)) if t < 0.17 else w * (1 - (t - 0.17) / 0.13 * 0.25)
        if t < 0.48:                                      # the bulb drawn up into the stem
            return w * (0.75 - (t - 0.3) / 0.18 * 0.57)
        if t < 0.82:
            return w * 0.18
        return w * 0.32 * math.sqrt(max(0.0, 1 - ((t - 0.91) / 0.09) ** 2)) + 1e-4
    return f


def rect(w):
    return lambda h: w


def arch(h0, h1, w):
    return lambda h: w * math.sqrt(max(0.0, 1 - max(0.0, (h - (h0 + 0.5 * (h1 - h0))) / (0.5 * (h1 - h0))) ** 2))


def lancet(h0, h1, w):
    """a lancet window from h0 to h1: half width w, its top drawn to a point"""
    return lambda h: w if h < h1 - 2 * w else w * max(0.0, (h1 - h) / (2 * w)) ** 0.7 + 1e-4


def diamond(h0, h1, w):
    return lambda h: w * (1 - abs(2 * (h - h0) / (h1 - h0) - 1)) + 1e-4


def rook(P):
    """the owner's rook: a stepped plinth, a tower flared at its foot with six square pilasters
    (gold edged) between tall lit lancets, a gold collar, and a straight crown of six merlons
    round a lit pool. Light: a pilaster and a merlon to the front. Void: a lit slit under a
    diamond on each panel, a silver crown with a diamond under each merlon, a merlon to the front"""
    b = P.side == 'b'
    ph = 0.0 if not b else math.pi / 6                    # the pilasters' angles
    P.lathe(bl.groove(fit(P, 0.0, 0.21), 0.125, 0.008, 0.004),
            [(0.02, 'gold'), (0.12, 'body'), (0.13, 'gold'), (0.195, 'body'), (1.0, 'gold')])
    tw = fit(P, 0.2, 0.68, 0.005)
    P.lathe([(0.19, tw[0][1])] + tw, [(1.0, 'body')], name='tower')
    for k in range(6):
        phi = ph + k * math.pi / 3
        rib(P, phi, 0.2, 0.67, 0.05, 0.006, 'pilaster', body='tower')
        for sg in (-1, 1):
            rib(P, phi, 0.2, 0.67, 0.008, 0.009, 'gold', body='tower', shift=sg * 0.025)
    P.lathe([(0.655, bl.radius(tw, 0.66) + 0.008), (0.72, bl.radius(tw, 0.66) + 0.022)], [(1.0, 'gold')], name='collar')
    hd = fit(P, 0.72, 0.88)
    R = max(r for _, r in hd)
    head = [(0.715, hd[0][1])] + hd + [(1.0, R), (1.0, R - 0.035), (0.83, R - 0.035), (0.83, 0.0)]
    P.lathe(head, [(0.735, 'gold'), (1.0, 'crown')], name='head')
    P.lathe([(0.832, 0.0), (0.832, 0.45 * R), (0.836, 0.45 * R), (0.836, 0.0)], [(1.0, 'light')], name='pool')
    P.notches('head', 0.89, [math.pi / 6 + k * math.pi / 3 for k in range(6)], 0.14, inner=R - 0.035)
    for k in range(6):
        phi = ph + math.pi / 6 + k * math.pi / 3           # the panels
        if b:
            plate(P, lancet(0.22, 0.49, 0.012), 0.22, 0.49, phi, 'light', body='tower')
            plate(P, arch(0.2, 0.26, 0.04), 0.2, 0.26, phi, 'light', body='tower')
            plate(P, diamond(0.505, 0.565, 0.02), 0.505, 0.565, phi, 'light', body='tower', out=0.004)
            plate(P, diamond(0.76, 0.82, 0.018), 0.76, 0.82, k * math.pi / 3, 'light', body='head', out=0.004)
        else:
            plate(P, lancet(0.25, 0.6, 0.032), 0.25, 0.6, phi, 'light', body='tower')


MODELS = {'r': rook}
