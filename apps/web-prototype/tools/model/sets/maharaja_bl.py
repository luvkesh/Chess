"""Maharaja's Jade modelled in Blender (bl.py) to the design the owner chose (4 Dec 2026):
white jade and deep green jade, polished gold, rubies and emeralds. Cut-outs in pics/maharaja-ref
are cut from the approved design pictures (pics/maharaja).
  /opt/bv/bin/python tools/model/bl.py maharaja_bl OUT.jpg r w"""
import math

import bl

PICS = 'tools/model/pics/maharaja-ref'
TILT = 6.0

_WJADE = bl.mat((205, 222, 232), 0.18, coat=0.6,
                veins={'colour': (170, 200, 215), 'scale': 0.3, 'width': 0.015, 'amount': 0.35, 'warp': 0.4})
_GJADE = bl.mat((40, 90, 20), 0.15, coat=0.7,
                veins={'colour': (70, 140, 50), 'scale': 0.3, 'width': 0.015, 'amount': 0.45, 'warp': 0.4})
_GOLD = bl.mat((50, 165, 230), 0.22, 1.0)
_RUBY = bl.gem((35, 25, 160))
_EMER = bl.gem((110, 140, 20))
MATS = {'w': {'body': _WJADE, 'gold': _GOLD, 'gem': _RUBY, 'emerald': _EMER},
        'b': {'body': _GJADE, 'gold': _GOLD, 'gem': _RUBY, 'emerald': _EMER}}
PALETTE = {'w': {'gold': [(40, 150, 220), (30, 110, 180), (90, 200, 240)], 'body': [(215, 225, 232), (180, 195, 205)],
                 'gem': [(35, 30, 160)], 'dark': [(30, 30, 30)]},
           'b': {'gold': [(40, 150, 220), (30, 110, 180), (90, 200, 240)], 'body': [(40, 90, 20), (70, 130, 40)],
                 'gem': [(35, 30, 160)], 'dark': [(10, 20, 10)]}}


def rook(P):
    # foot with its gold band, the fluted collar, the ruby ring, the tower, the gold rim
    body = P.fit(0.0, 0.81)
    P.lathe(bl.groove(body, 0.03, 0.006, 0.004),
            [(0.035, 'gold'), (0.15, 'body'), (0.158, 'gold'), (0.232, 'body'), (0.24, 'gold'), (0.785, 'body'),
             (0.81, 'gold')])
    top = P.r(0.80)
    # six lotus-bud battlements leaning out a little
    P.crown(0.80, 0.965, top * 0.98, top * 1.3, 6, 'body', rim=None, shape='arch', width=2 * math.pi / 6 * 0.95,
            thick=0.05, phase=0.0, flare=2.0)
    for k in range(6):
        phi = k * math.pi / 3
        R = top * 1.17
        P.gem_at(bl.Vector((R * math.sin(phi), -R * math.cos(phi), 0.958)), phi, 0.024, 0.024, 'gem', cut='round')
    # the stones: emeralds round the fluted collar, rubies on the ring, ruby-emerald drops under the rim
    for k in range(6):
        phi = k * math.pi / 3
        P.gem(P.seen(0.19), phi, 0.03, 0.035, 'emerald', bezel='gold')
        P.gem(P.seen(0.30), phi + math.pi / 6, 0.017, 0.017, 'gem', cut='round', bezel=None)
        P.gem(P.seen(0.72), phi, 0.03, 0.045, 'emerald', cut='kite', bezel='gold')


MODELS = {'r': rook}
