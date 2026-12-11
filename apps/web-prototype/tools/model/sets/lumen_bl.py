"""Light and Void modelled in Blender (bl.py) to the set's design pictures (cut-outs in
pics/lumen-ref, from the hero pictures): glazed ivory porcelain and midnight enamel, polished
gold (bronze for Void), and light shining from inside (amber for Light, blue for Void).
  /opt/bv/bin/python tools/model/bl.py lumen_bl OUT.jpg r w"""
import math

import bl


def fit(P, h0, h1, tol=0.003):
    """P.fit smoothed harder: the design pictures' soft, glowing edges make the traced outline
    wobble row to row, which a polished body shows as rings"""
    return bl.smooth(P.fit(h0, h1), tol)

PICS = 'tools/model/pics/lumen-ref'
# the design pictures look down on the pieces (a crown's back rim shows well above its front)
TILT = 26.0

_IVORY = bl.mat((226, 232, 238), 0.1, coat=0.8,
                veins={'colour': (200, 206, 214), 'scale': 0.3, 'width': 0.01, 'amount': 0.25, 'warp': 0.35})
_ENAMEL = bl.mat((34, 22, 16), 0.1, coat=0.9)
_GOLD = bl.mat((70, 170, 236), 0.2, 1.0)
_BRONZE = bl.mat((60, 120, 186), 0.24, 1.0)
MATS = {'w': {'body': _IVORY, 'gold': _GOLD, 'light': bl.mat((0, 185, 255), 0.6, glow=0.3, wear=0.0),
              'gem': bl.gem((40, 150, 250))},
        'b': {'body': _ENAMEL, 'gold': _BRONZE, 'light': bl.mat((255, 120, 0), 0.4, glow=0.2, wear=0.0),
              'gem': bl.gem((250, 160, 60))}}
# how the pictures' colours show (BGR samples per class)
PALETTE = {'w': {'light': [(40, 150, 255), (90, 200, 255), (20, 120, 240), (140, 225, 255), (30, 110, 220)],
                 'gold': [(60, 140, 200), (90, 160, 210)],
                 'body': [(220, 225, 230), (190, 196, 205), (240, 242, 245), (160, 168, 180)]},
           'b': {'light': [(255, 170, 60), (255, 210, 120), (230, 120, 30), (255, 240, 190)],
                 'gold': [(60, 120, 186), (90, 160, 220), (40, 80, 130)],
                 'body': [(40, 26, 18), (70, 50, 40), (20, 14, 10), (110, 90, 80)]}}


def rib(P, phi, h0, h1, w, out, mat, body='body', foot=None, n=40):
    """a square pilaster up a turned part at angle phi: w wide across, standing `out` proud of
    the surface (foot: (up to h, extra) steps it further out at its foot), flat faced, sharp edged"""
    s, c = math.sin(phi), math.cos(phi)
    V, F = [], []
    for i in range(n + 1):
        h = h0 + (h1 - h0) * i / n
        o = out + (foot[1] if foot and h <= foot[0] else 0.0)
        r0 = P.r(h, body) - 0.02
        r1 = P.r(h, body) + o
        for r in (r0, r1):
            for u in (-w / 2, w / 2):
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


def rook(P):
    pal = PALETTE[P.side]
    # the plinth: a disc with a gold line round it
    P.lathe(bl.groove(fit(P, 0.0, 0.17), 0.118, 0.008, 0.004), [(0.112, 'body'), (0.124, 'gold'), (1.0, 'body')])
    # the tower, waisted
    P.lathe(fit(P, 0.168, 0.7, 0.007), [(1.0, 'body')], name='tower')
    # six square pilasters between the panels, stepping out at their feet
    for k in range(6):
        rib(P, math.pi / 6 + k * math.pi / 3, 0.17, 0.665, 0.062, 0.016, 'gold' if P.side == 'b' else 'body',
            body='tower', foot=(0.25, 0.01))
    # the head: overhanging band, merlons round a lit well
    head = [p for p in fit(P, 0.66, 1.0) if p[0] <= 0.9]
    R = head[-1][1]
    head = head + [(0.9, R), (0.9, R - 0.04), (0.86, R - 0.04), (0.86, 0.0)]
    P.lathe(head, [(1.0, 'gold' if P.side == 'b' else 'body')], name='head')
    P.lathe([(0.855, 0.0), (0.855, R - 0.04), (0.858, R - 0.04), (0.858, 0.0)], [(1.0, 'light')], name='well')
    P.notches('head', 0.83, [math.pi / 6 + k * math.pi / 3 for k in range(6)], 0.1, inner=R - 0.04)
    # lights: a drop window on every panel, slits beside the pilasters, a sill under each panel,
    # a small drop under the crown and a pointed arch in the crown band over each panel
    for k in range(6):
        phi = k * math.pi / 3
        plate(P, drop(0.235, 0.6, 0.066), 0.235, 0.6, phi, 'light', body='tower')
        plate(P, rect(0.05), 0.155, 0.195, phi, 'light', body='tower')
        plate(P, drop(0.645, 0.69, 0.02), 0.645, 0.69, phi, 'light', body='tower')
        plate(P, arch(0.725, 0.8, 0.02), 0.725, 0.8, phi, 'light', body='head')
        for sgn in (-1, 1):
            q = phi + math.pi / 6 + sgn * (0.031 + 0.012) / 0.2
            plate(P, rect(0.006), 0.18, 0.44 if k % 3 else 0.36, q, 'light', body='tower', cols=2)


MODELS = {'r': rook}
