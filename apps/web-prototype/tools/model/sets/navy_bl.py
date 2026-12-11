"""Royal Navy modelled in Blender (bl.py) to the owner's lineup picture (1d2e35ab): ivory marble and
navy lacquer, polished gold, rubies on the light army and sapphires on the dark. The cut-outs in
pics/navy-ref are cut from that picture itself (not redrawn).
  /opt/bv/bin/python tools/model/bl.py navy_bl OUT.jpg q w"""
import math

import bl

PICS = 'tools/model/pics/navy-ref'
TILT = 4.0

_IVORY = bl.mat((172, 200, 232), 0.12, coat=0.7,
                veins={'colour': (140, 172, 206), 'scale': 0.25, 'width': 0.012, 'amount': 0.5, 'warp': 0.35})
_NAVY = bl.mat((62, 40, 30), 0.15, coat=0.8,
               veins={'colour': (120, 96, 80), 'scale': 0.25, 'width': 0.01, 'amount': 0.4, 'warp': 0.35})
_GOLD = bl.mat((50, 160, 246), 0.2, 1.0)
MATS = {'w': {'body': _IVORY, 'gold': _GOLD, 'gem': bl.gem((40, 20, 190)), 'enamel': bl.mat((30, 22, 140), 0.25, coat=0.6)},
        'b': {'body': _NAVY, 'gold': _GOLD, 'gem': bl.gem((210, 90, 30)), 'enamel': bl.mat((120, 50, 20), 0.2, coat=0.8)}}
# how the picture's colours show (BGR samples per class), for tracing its lines
PALETTE = {'w': {'gold': [(40, 150, 225), (25, 105, 190), (90, 200, 245), (30, 80, 140), (0, 28, 108), (5, 60, 140), (18, 98, 183)],
                 'body': [(200, 212, 226), (170, 190, 215), (225, 232, 240)],
                 'gem': [(35, 30, 170), (60, 50, 200), (30, 20, 140)], 'dark': [(20, 25, 35)]},
           'b': {'gold': [(40, 150, 225), (25, 105, 190), (90, 200, 245), (30, 80, 140)],
                 'body': [(70, 45, 30), (110, 80, 60), (40, 28, 22)],
                 'gem': [(220, 120, 40), (255, 200, 120)], 'dark': [(15, 15, 18)]}}


def queen(P):
    pal = PALETTE[P.side]
    # the turned body: gold foot, marble bell, gold bead, waisted column, gold collar
    prof = bl.groove(P.fit(0.0, 0.645), 0.029, 0.008, 0.006)
    P.lathe(prof, [(0.056, 'gold'), (0.196, 'body'), (0.238, 'gold'), (0.603, 'body'), (1.0, 'gold')])
    # the crown's band and its dome, the finial
    P.lathe(P.fit(0.64, 0.708), [(0.656, 'gold'), (0.694, 'body'), (1.0, 'gold')], name='band')
    dome = [(0.70, 0.13), (0.74, 0.128), (0.78, 0.118), (0.82, 0.095), (0.85, 0.064), (0.868, 0.03), (0.872, 0.0)]
    P.lathe(dome, [(1.0, 'enamel')], name='dome')
    fin = [(0.862, 0.0), (0.862, 0.03)] + P.fit(0.884, 1.0, core=True)
    P.lathe(fin, [(0.886, 'gold'), (0.926, 'gem'), (1.0, 'gold')], name='finial')
    # crown points: rhombus frames front and back holding the big stones, flames between
    P.crown(0.702, 0.858, 0.148, 0.252, 8, 'body', shape='flame', gem='gem', only=[1, 2, 3, 5, 6, 7], width=0.72, curl=0.01)
    P.crown(0.712, 0.876, 0.15, 0.19, 8, 'gold', shape='rhombus', only=[0, 4], width=0.6, flare=1.0, thick=0.016)
    for phi in (0.0, math.pi):
        R = 0.17 + 0.004
        P.gem_at(bl.Vector((R * math.sin(phi), -R * math.cos(phi), 0.795)), phi, 0.042, 0.068, 'gem',
                 lean=math.atan2(0.04, 0.164), cut='rhombus', bezel=None)
    # gems: the big rhombus on the bell (front and back), small ones at the column's foot and neck
    for phi in (0.0, math.pi):
        P.gem(P.seen(0.148), phi, 0.036, 0.062, 'gem', bezel='gold', upright=0.6)
        P.gem(P.seen(0.266), phi, 0.013, 0.02, 'gem', bezel='gold')
        P.gem(P.seen(0.584), phi, 0.011, 0.02, 'gem', bezel='gold')
    for k in range(12):
        P.gem(0.675, k * math.pi / 6, 0.008, 0.008, 'gem', cut='round', body='band', bezel='gold', rim=0.4)
    # the picture's own gold lines: the column's leaf edges and the scrolls round the bell
    # the column is eight leaves: gold-edged seams every 45 degrees, each pair of edges running
    # together up the waist and opening into a V at the foot and the neck (stones in the front
    # and back V's)
    def gap(h):
        return 0.018 + 0.3 * max(0.0, (0.335 - h) / 0.07) + 0.32 * max(0.0, (h - 0.51) / 0.06)
    for k in range(8):
        for sgn in (-1, 1):
            P.meridian(lambda h, k=k, sgn=sgn: k * math.pi / 4 + sgn * gap(h), 0.245, 0.6, 'gold', 0.0042)
    P.wire(P.lines(pal, 'gold', (0.062, 0.135, -0.28, 0.28), min_px=6, exclude=[(0.07, 0.22, -0.055, 0.055)]),
           'gold', 0.003)


def rook(P):
    pal = PALETTE[P.side]
    # gold foot, marble bell, gold bead
    P.lathe(bl.groove(P.fit(0.0, 0.274), 0.043, 0.008, 0.006), [(0.061, 'gold'), (0.246, 'body'), (1.0, 'gold')])
    # the tower: six flat faces (one to the front), gold strips up its corners
    P.lathe(P.fit(0.276, 0.72), [(1.0, 'body')], name='tower', sides=6, phase=math.pi / 6)
    for k in range(6):
        P.meridian(math.pi / 6 + k * math.pi / 3, 0.272, 0.718, 'gold', 0.0065, body='tower')
    # the head: gold ring, flared marble collar, gold ring, battlements (a cup inside)
    head = [p for p in P.fit(0.712, 1.0) if p[0] <= 0.99]
    R = head[-1][1]
    head.append((1.0, R))
    head = head + [(1.0, R - 0.045), (0.955, R - 0.045), (0.955, 0.0)]
    P.lathe(head, [(0.736, 'gold'), (0.834, 'body'), (0.857, 'gold'), (1.0, 'body')], name='head')
    P.notches('head', 0.936, [math.pi / 6 + k * math.pi / 3 for k in range(6)], 0.11, inner=R - 0.045)
    # the shield and its fleur-de-lis on the front face, small lilies on the side faces
    P.relief(pal, 'gold', (0.31, 0.705, -0.104, 0.104), 'gold', depth=0.007, body='tower', repeat=2)
    P.relief(pal, 'gold', (0.33, 0.70, -0.18, -0.125), 'gold', depth=0.006, body='tower', mirror=True, repeat=2,
             min_px=25)
    # stones: the big rhombus on the bell, a small one at the tower's foot and on the collar
    for phi in (0.0, math.pi):
        P.gem(P.seen(0.176), phi, 0.034, 0.056, 'gem', bezel='gold', upright=0.8)
        P.gem(P.seen(0.31, body='tower'), phi, 0.012, 0.02, 'gem', bezel='gold', body='tower')
        P.gem(P.seen(0.792, body='head'), phi, 0.01, 0.016, 'gem', bezel='gold', body='head')
    # the scrolls round the bell
    P.wire(P.lines(pal, 'gold', (0.075, 0.175, -0.33, 0.33), min_px=6, exclude=[(0.08, 0.25, -0.06, 0.06)]),
           'gold', 0.004)


MODELS = {'q': queen, 'r': rook}
