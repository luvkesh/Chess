"""Olympian by the free method (the sets lead's trial, 2026-12-18): G5's Blender modelling
(olympian_bl.py) for the turned pieces, TRELLIS's horse (trellis_cpu.py) on G5's turned plinth
for the knights, in the set's own marble and gold."""
import os

import olympian_bl as g5

PICS = os.environ.get('OLY_PICS', g5.PICS)
TRIPO = os.environ.get('OLY_TRELLIS', '/mnt/project-files/set-remodel/trellis/olympian')   # <piece>/model.glb
SET = 'olympian'
TILT, HEIGHTS, MATS, PALETTE, DETAIL = g5.TILT, g5.HEIGHTS, g5.MATS, g5.PALETTE, g5.DETAIL
VIEW = getattr(g5, 'VIEW', None)


def knight(P):
    P.lathe(P.fit(0.0, 0.185), [(0.045, 'gold' if P.side == 'w' else 'body'), (1.0, 'body')])
    g5.foot_band(P, -0.004, 0.04)                    # the Greek-key band of the other pieces' feet
    ob = P.tripo(cut=0.17, turned=False, iters=2, soft=30)
    # gold where TRELLIS painted it: stricter on the white side, whose ivory mane is warm
    P.vgild(ob, palette=PALETTE[P.side], sat=float(os.environ.get('KN_SAT', '0.3' if P.side == 'w' else '0.2')))
    if os.environ.get('KN_WIRE', '1') == '1':
        # G5's bridle: the picture's gold lines as raised wire on the horse, and the straps read
        # off the white picture (both pictures draw the same one)
        pal = PALETTE[P.side]
        P.wire(P.lines(pal, 'gold', (0.2, 0.62, -0.4, 0.4), min_px=10), 'gold', 0.004, onto='tripo', repeat=1)
        D = 2100.0

        def pts(xy):
            return [((X - 1042) / D, 1.0 - (Y - 220) / D) for X, Y in xy]
        bridle = [pts([(940, 320), (942, 450), (938, 600), (932, 780)]),
                  pts([(620, 780), (700, 715), (780, 640), (850, 545), (900, 480), (935, 420)]),
                  pts([(700, 440), (790, 432), (880, 430)])]
        P.wire(bridle, 'gold', 0.006, onto='tripo', repeat=1, smooth_px=0)


MODELS = dict(g5.MODELS, n=knight)
