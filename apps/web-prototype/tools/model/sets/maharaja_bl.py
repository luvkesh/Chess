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
_AGATE = bl.mat((60, 75, 95), 0.2, coat=0.6)
_DIAM = bl.gem((235, 235, 230), ior=2.4)
MATS = {'w': {'body': _WJADE, 'gold': _GOLD, 'gem': _RUBY, 'emerald': _EMER, 'agate': _AGATE, 'diamond': _DIAM},
        'b': {'body': _GJADE, 'gold': _GOLD, 'gem': _RUBY, 'emerald': _EMER, 'agate': _AGATE, 'diamond': _DIAM}}
PALETTE = {'w': {'gold': [(40, 150, 220), (30, 110, 180), (90, 200, 240)], 'body': [(215, 225, 232), (180, 195, 205)],
                 'gem': [(35, 30, 160)], 'dark': [(30, 30, 30)]},
           'b': {'gold': [(40, 150, 220), (30, 110, 180), (90, 200, 240)], 'body': [(40, 90, 20), (70, 130, 40)],
                 'gem': [(35, 30, 160)], 'dark': [(10, 20, 10)]}}


PH, PW = -0.12, 0.85
SHRINK = 0.0045


def fit(P, h0, h1, sigma=3.0, **kw):
    """P.fit, a hair slimmer (the render's soft edge reads a pixel wide) and smoothed so a jpeg's
    row steps do not turn into rings"""
    from scipy.ndimage import gaussian_filter1d
    prof = P.fit(h0, h1, **kw)
    hs = [h for h, _ in prof]
    rs = gaussian_filter1d([r for _, r in prof], sigma, mode='nearest')
    return [(h, max(0.0, r - SHRINK)) for h, r in zip(hs, rs)]


def rook(P):
    # foot with its gold band, the fluted collar, the ruby ring, the tower, the gold rim
    body = fit(P, 0.0, 0.81)
    P.lathe(bl.groove(body, 0.03, 0.006, 0.004),
            [(0.035, 'gold'), (0.15, 'body'), (0.158, 'gold'), (0.232, 'body'), (0.24, 'gold'), (0.785, 'body'),
             (0.81, 'gold')])
    top = P.r(0.80)

    def bud(v):
        # a lotus bud: straight sides, then a round shoulder to a soft point
        return max(0.0, 1 - max(0.0, (v - 0.45) / 0.55) ** 1.6) ** 0.7
    # six lotus-bud battlements leaning out a little
    P.crown(0.80, 0.965, top * 0.98, top * 1.3, 6, 'body', rim=None, shape='arch', width=2 * math.pi / 6 * PW,
            thick=0.05, phase=PH, flare=2.0)
    for k in range(6):
        phi = PH + k * math.pi / 3
        R = top * 1.17
        P.gem_at(bl.Vector((R * math.sin(phi), -R * math.cos(phi), 0.958)), phi, 0.024, 0.024, 'gem', cut='round')
    # the stones: emeralds round the fluted collar, rubies on the ring, ruby-emerald drops under the rim
    for k in range(6):
        phi = k * math.pi / 3
        P.gem(P.seen(0.19), phi, 0.03, 0.035, 'emerald', bezel='gold')
        P.gem(P.seen(0.30), phi + math.pi / 6, 0.017, 0.017, 'gem', cut='round', bezel=None)
        P.gem(P.seen(0.72), phi, 0.03, 0.045, 'emerald', cut='kite', bezel='gold')


def pawn(P):
    # gold foot, jade bell and stem, gold jewelled collar, agate ring, round head, gold cup, ruby
    body = fit(P, 0.0, 0.63, sigma=1.2)
    P.lathe(bl.groove(body, 0.035, 0.006, 0.004),
            [(0.05, 'gold'), (0.16, 'body'), (0.17, 'gold'), (0.205, 'body'), (0.225, 'agate'), (0.555, 'body'),
             (0.60, 'gold'), (1.0, 'agate')])
    P.lathe(fit(P, 0.625, 0.875, sigma=1.2), [(1.0, 'body')], name='head')
    P.lathe(P.fit(0.865, 0.915, core=True), [(1.0, 'gold')], name='cup')
    P.lathe([(0.905, 0.0), (0.905, 0.01)] + P.fit(0.91, 1.0, core=True), [(1.0, 'gem')], name='ball')
    P.gem(P.seen(0.73, body='head'), 0.0, 0.026, 0.026, 'gem', cut='round', body='head', bezel=None)
    # small stones round the collar and gold beads round the stem's swell
    for k in range(16):
        P.gem(0.555, k * math.pi / 8, 0.009, 0.009, 'diamond', cut='round', bezel='gold', rim=0.4)
    for k in range(8):
        P.gem(P.seen(0.30), k * math.pi / 4 + math.pi / 8, 0.018, 0.018, 'gold', cut='round', bezel=None, rise=0.8)
    # gold and pearl drops hanging from the collar
    for k in range(8):
        phi = k * math.pi / 4 + math.pi / 8
        pts = []
        for h in (0.535, 0.51, 0.485, 0.46):
            R = P.r(h) + 0.006
            pts.append((R * math.sin(phi), -R * math.cos(phi), h))
        P.tube(pts, 'gold', 0.009)


MODELS = {'r': rook, 'p': pawn}
