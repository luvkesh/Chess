"""Olympian Marble modelled in Blender (bl.py) to its design pictures (pics/olympian, the design
the owner was shown): white Pentelic marble and black veined marble with gilded bronze.
  /opt/bv/bin/python tools/model/bl.py olympian_bl OUT.jpg r w"""
import math
import os

import bl

PICS = '/tmp/claude-0/ref/olympian'
TILT = 6.0
HEIGHTS = {'k': 1.69, 'q': 1.5, 'b': 1.49, 'n': 1.2, 'r': 1.0, 'p': 0.9}   # game units (olympian_sculpt.py)
DETAIL = os.path.expanduser('~/.cache/chackmate-world/olympian')   # the hero pictures with their masks (TripoSG shapes cached)

_WHITE = bl.mat((214, 226, 234), 0.25, coat=0.3,
                veins={'colour': (170, 190, 205), 'scale': 0.3, 'width': 0.01, 'amount': 0.35, 'warp': 0.35})
_BLACK = bl.mat((20, 19, 19), 0.15, coat=0.6,
                veins={'colour': (70, 70, 74), 'scale': 0.3, 'width': 0.006, 'amount': 0.08, 'warp': 0.35})
_GOLD = bl.mat((95, 205, 240), 0.25, 1.0)
_BRONZE = bl.mat((60, 160, 215), 0.35, 1.0)
MATS = {'w': {'body': _WHITE, 'gold': _GOLD, 'gem': _GOLD, 'bronze': _BRONZE, 'ink': bl.mat((40, 40, 45), 0.5)},
        'b': {'body': _BLACK, 'gold': _GOLD, 'gem': _GOLD, 'bronze': _BRONZE, 'ink': bl.mat((12, 12, 12), 0.3)}}
PALETTE = {'w': {'gold': [(40, 150, 225), (25, 105, 190), (90, 200, 245), (30, 110, 170), (60, 170, 220)],
                 'body': [(200, 212, 226), (170, 190, 215), (225, 232, 240)], 'dark': [(15, 50, 80), (40, 80, 110), (10, 35, 60)]},
           'b': {'gold': [(40, 150, 225), (25, 105, 190), (90, 200, 245), (30, 110, 170)],
                 'body': [(30, 28, 28), (60, 58, 58), (15, 15, 15)], 'dark': [(15, 50, 80), (40, 80, 110), (10, 35, 60)]}}


def flutes(P, h0, h1, n, radius, body='body', phase=0.0, skip=()):
    for k in range(n):
        a = phase + k * 2 * math.pi / n
        if any(abs(math.remainder(a - b, 2 * math.pi)) < 1.2 * math.pi / n for b in skip):
            continue
        P.meridian(a, h0, h1, 'body', radius, body=body, proud=0.45)


def block(P, phi, r0, r1, half_w, h0, h1, mat='body', bevel=0.006, name='merlon'):
    """a squared block standing on a part at angle phi, from radius r0 out to r1, half_w across"""
    n = bl.Vector((math.sin(phi), -math.cos(phi), 0.0))
    t = bl.Vector((math.cos(phi), math.sin(phi), 0.0))
    V = [tuple(t * u + n * v + bl.Vector((0, 0, z))) for u in (-half_w, half_w) for v in (r0, r1) for z in (h0, h1)]
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    ob = bl.make(name, V, F, [P.m(mat)], [0] * 6, smooth=False)
    if bevel:
        b = ob.modifiers.new('round', 'BEVEL')
        b.width = bevel
        b.segments = 2
        ob = bl.evaluated(ob)
    return P.add(ob)


def rook(P):
    pal = PALETTE[P.side]
    # stepped plinth with two gold bands, torus, then the fluted drum
    P.lathe(P.fit(0.0, 0.215), [(0.04, 'body'), (0.06, 'gold'), (0.145, 'body'), (0.165, 'gold'), (1.0, 'body')])
    P.lathe([(h, max(r - 0.024, 0.0)) for h, r in P.fit(0.212, 0.705)], [(1.0, 'body')], name='drum')
    piers = [0.0, math.pi]
    flutes(P, 0.235, 0.7, 24, 0.028, body="drum", phase=math.pi / 24, skip=piers)
    rd = P.r(0.45, 'drum')
    for a in piers:
        block(P, a, rd - 0.02, rd + 0.022, 0.035, 0.225, 0.7, bevel=0.004, name='pier')
    # frieze: gold band with the Greek key in relief, then the collar
    P.lathe(P.fit(0.7, 0.81), [(0.725, 'body'), (0.797, 'gold'), (1.0, 'body')], name='frieze')
    # the frieze: a row of square gold cells, each holding a carved key
    rf = P.r(0.76, 'frieze')
    for k in range(40):
        a = k * 2 * math.pi / 40
        block(P, a, rf - 0.01, rf + 0.006, 0.004, 0.728, 0.792, mat='gold', bevel=0.0, name='cell')
        block(P, a + math.pi / 40, rf - 0.01, rf + 0.004, 0.012, 0.745, 0.775, mat='bronze', bevel=0.002, name='key')
    head = P.fit(0.805, 0.895)
    R = head[-1][1]
    P.lathe(head + [(0.9, R - 0.01), (0.9, 0.0)], [(1.0, 'body')], name='head')
    # six square merlons, one to the front, standing a little proud of the ring
    # each merlon: a stepped footing, the block, an overhanging cap slab and a sunk panel with a
    # carved scroll pair on its face
    for k in range(6):
        a = k * math.pi / 3
        block(P, a, R - 0.09, R + 0.026, 0.082, 0.89, 0.915, name='footing')
        block(P, a, R - 0.085, R + 0.018, 0.068, 0.91, 0.978)
        block(P, a, R - 0.09, R + 0.028, 0.078, 0.972, 1.0, name='cap')
        block(P, a, R + 0.012, R + 0.02, 0.042, 0.925, 0.965, bevel=0.002, name='panel')
        for sgn in (-1, 1):
            c = bl.Vector((math.sin(a), -math.cos(a), 0.0)) * (R + 0.021)
            t = bl.Vector((math.cos(a), math.sin(a), 0.0))
            pts = []
            for i in range(30):
                u = i / 29 * 2.4 * math.pi
                rr = 0.016 * (1 - 0.7 * i / 29)
                pts.append(c + t * (sgn * (0.02 - rr * math.cos(u))) + bl.Vector((0, 0, 0.946 + rr * math.sin(u))))
            P.tube(pts, 'body', 0.0028)


def cross(P, h0, h1, arm0, arm1, half_arm, half_stem, depth=0.016):
    block(P, 0.0, -depth, depth, half_stem, h0, h1, mat='gold', bevel=0.004, name='cross')
    for sgn in (-1, 1):
        c = sgn * (half_stem + half_arm) / 2
        V = [(c + u * (half_arm - half_stem) / 2, v, z) for u in (-1, 1) for v in (-depth * 0.96, depth * 0.96)
             for z in (arm0, arm1)]
        F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        ob = bl.make('arm', V, F, [P.m('gold')], [0] * 6, smooth=False)
        b = ob.modifiers.new('round', 'BEVEL')
        b.width = 0.004
        b.segments = 2
        P.add(bl.evaluated(ob))


def foot_band(P, h0, h1, n=36):
    """the carved Greek-key band round a gold foot: little bronze scrolls set into it"""
    h = (h0 + h1) / 2
    size = min(0.4 * (h1 - h0), 0.012)
    for k in range(n):
        P.scroll(h, k * 2 * math.pi / n, size, mat='bronze', wire=max(size * 0.22, 0.0018), flip=1 if k % 2 else -1)


def shaft(P, h0, h1, n, radius, name='shaft'):
    """a fluted column: the outline brought in so the flutes' ridges, not the core, make the edge"""
    P.lathe([(h, max(r - 0.85 * radius, 0.0)) for h, r in P.fit(h0, h1)], [(1.0, 'body')], name=name)
    flutes(P, h0 + 0.008, h1 - 0.008, n, radius, body=name)


def king(P):
    pal = PALETTE[P.side]
    # stepped plinth: carved gold foot, marble step, a gold bead, the upper step
    P.lathe(P.fit(0.0, 0.135), [(0.022, 'gold'), (1.0, 'body')])
    foot_band(P, -0.004, 0.022)
    P.ring(0.072, 0.01, mat='gold', out=0.003)
    shaft(P, 0.13, 0.515, 22, 0.011)
    # carved band: a dark-inked meander below a moulded ring, the disc it carries
    P.lathe(P.fit(0.51, 0.6), [(1.0, 'body')], name='band')
    rb = P.r(0.555, 'band')
    for k in range(24):
        a = k * 2 * math.pi / 24
        P.scroll(0.555, a, 0.011, mat='ink', wire=0.003, body='band', flip=1 if k % 2 else -1)
    # the drum and its gold laurel wreath, the dome and its neck
    drum = [(h, r - (0.012 if 0.685 <= h <= 0.75 else 0.0)) for h, r in P.fit(0.6, 0.85)]
    P.lathe(drum, [(0.684, 'body'), (0.752, 'gold'), (1.0, 'body')], name='drum')
    for k in range(18):
        a = k * 2 * math.pi / 18
        P.leaf(0.672, 0.752, a, 0.03, mat='gold', depth=0.012, body='drum', lean=0.25)
    cross(P, 0.845, 1.0, 0.897, 0.943, 0.075, 0.022)


def queen(P):
    pal = PALETTE[P.side]
    P.lathe(P.fit(0.0, 0.155), [(0.018, 'gold'), (0.084, 'body'), (0.096, 'gold'), (1.0, 'body')])
    foot_band(P, -0.004, 0.018)
    shaft(P, 0.15, 0.545, 22, 0.011)
    # Corinthian capital: astragal, bell, abacus; the leaves in relief
    P.lathe([(h, r - (0.012 if 0.56 < h < 0.68 else 0.0)) for h, r in P.fit(0.54, 0.7)], [(1.0, 'body')], name='capital')
    for k in range(8):
        a = k * math.pi / 4
        P.leaf(0.565, 0.64, a, 0.03, mat='body', depth=0.008, body='capital')
        P.leaf(0.585, 0.675, a + math.pi / 8, 0.028, mat='body', depth=0.01, body='capital')
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        for flip in (-1, 1):
            P.scroll(0.652, a + flip * 0.16, 0.022, mat='body', wire=0.008, body='capital', flip=flip)
    if P.side == 'w':
        P.leaf(0.6, 0.66, 0.42, 0.018, mat='gold', depth=0.015, body='capital')
    # the cup and the crown on it
    cup = P.fit(0.7, 0.845)
    R = cup[-1][1]
    P.lathe(cup + [(0.85, R - 0.004), (0.85, R - 0.014), (0.8, 0.0)], [(1.0, 'body')], name='cup')
    # the crown: a white scalloped rim with a gold bead, gold points with round tips
    P.crown(0.838, 0.878, R - 0.012, R + 0.004, 10, 'body', rim=None, shape='arch', width=2 * math.pi / 10 * 0.98,
            thick=0.012, flare=1.0)
    P.ring(0.842, 0.01, body='cup', mat='gold', out=0.002)
    P.crown(0.85, 0.915, R - 0.004, 0.172, 12, 'gold', rim=None, shape='flame', width=0.11, thick=0.012, flare=1.4)
    for k in range(12):
        a = k * math.pi / 6
        rr = 0.172 - 0.004
        P.gem_at(bl.Vector((rr * math.sin(a), -rr * math.cos(a), 0.905)), a, 0.012, 0.014, 'gold', cut='round',
                 bezel=None)
    P.lathe([(0.86, 0.0), (0.86, 0.05)] + P.fit(0.88, 1.0, core=True), [(1.0, 'gold')], name='finial')


def bishop(P):
    pal = PALETTE[P.side]
    P.lathe(P.fit(0.0, 0.155), [(0.024, 'gold'), (1.0, 'body')])
    foot_band(P, -0.004, 0.024)
    shaft(P, 0.15, 0.47, 18, 0.013)
    P.lathe(P.fit(0.465, 0.59), [(0.508, 'gold'), (0.535, 'body'), (0.575, 'gold' if P.side == 'w' else 'body'),
                                (1.0, 'body')], name='collar')
    cap = 0.835 if P.side == 'b' else 0.92
    P.lathe(P.fit(0.585, 0.925), [(cap, 'body'), (1.0, 'gold')], name='mitre')
    if P.side == 'w':
        # the mitre's sash: a gold band sweeping down across the front
        for dh in (0.0, 0.012, 0.024):
            P.meridian(lambda h, dh=dh: (0.75 + dh - h) / 0.05, 0.69 + dh, 0.81 + dh, 'gold', 0.005, body='mitre')
    else:
        # gold leaf tongues in staggered rows
        for row, (h0, h1) in enumerate([(0.62, 0.69), (0.68, 0.75), (0.74, 0.81)]):
            for k in range(8):
                P.leaf(h0, h1, (k + 0.5 * row) * math.pi / 4, 0.018, mat='gold', depth=0.008, body='mitre')
    P.lathe([(0.915, 0.0), (0.915, 0.02)] + P.fit(0.93, 1.0, core=True), [(1.0, 'gold')], name='spike')


def pawn(P):
    pal = PALETTE[P.side]
    P.lathe(P.fit(0.0, 0.245), [(0.065, 'gold'), (0.145, 'body'), (0.175, 'gold'), (1.0, 'body')])
    foot_band(P, 0.005, 0.06, n=24)
    shaft(P, 0.24, 0.535, 16, 0.014)
    P.lathe(P.fit(0.53, 0.625), [(0.565, 'gold'), (0.575, 'body'), (1.0, 'gold')], name='saucer')
    c, rb, rz = 0.812, 0.19, 0.19
    ball = [(c - rz * math.cos(t), rb * math.sin(t)) for t in [0.6 + i * (math.pi - 0.6) / 60 for i in range(61)]]
    ball = [(0.625, 0.0), (0.625, ball[0][1])] + ball
    P.lathe(ball, [(1.0, 'body')], name='ball')
    # gold drops: a wavy gilded garland round the ball with drips hanging from it; teardrops
    # under the white column's capital
    if P.side == 'w':
        for k in range(14):
            P.leaf(0.5, 0.435, k * math.pi / 7, 0.02, mat='gold', depth=0.012, body='shaft', vein=False, shape=0.5)
    ring = []
    for i in range(241):
        a = i * 2 * math.pi / 240
        ring.append(P.surf(0.842 + 0.008 * math.sin(12 * a), a, 0.002, body='ball'))
    P.tube(ring, 'gold', 0.007, closed=True)
    for k in range(12):
        P.leaf(0.846, 0.808, k * math.pi / 6 + 0.06, 0.022, mat='gold', depth=0.012, body='ball', vein=False,
               shape=0.45, lean=0.12)

def knight(P):
    from navy_bl import _gold
    # the turned plinth: carved gold foot, marble steps
    P.lathe(P.fit(0.0, 0.185), [(0.045, 'gold' if P.side == 'w' else 'body'), (1.0, 'body')])
    # the horse: the free model's shape of the picture warped onto the cut-out; gold bridle
    P.figure(cut=0.175, gold=_gold(P.pic, c_min=30.0, min_area=0.0001), smooth=12)
    # the bridle and the robe's gold hem: the picture's gold lines as raised wire on the horse
    pal = PALETTE[P.side]
    P.wire(P.lines(pal, 'gold', (0.2, 0.62, -0.4, 0.4), min_px=10), 'gold', 0.004, onto='figure', repeat=1)
    # the bridle, read off the white picture (both pictures draw the same one): cheek strap,
    # noseband running up to the browband
    D = 2100.0
    def pts(xy):
        return [((X - 1042) / D, 1.0 - (Y - 220) / D) for X, Y in xy]
    bridle = [pts([(940, 320), (942, 450), (938, 600), (932, 780)]),
              pts([(620, 780), (700, 715), (780, 640), (850, 545), (900, 480), (935, 420)]),
              pts([(700, 440), (790, 432), (880, 430)])]
    P.wire(bridle, 'gold', 0.006, onto='figure', repeat=1, smooth_px=0)


MODELS = {'n': knight, 'k': king, 'q': queen, 'b': bishop, 'r': rook, 'p': pawn}
