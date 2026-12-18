"""Falcon Court modelled in Blender (bl.py) to the design pictures the owner approved 2026-12-10
(/mnt/project-files/set-remodel/designs/falcon.jpg): pearl marble and night-blue lacquer, gold
bands and crowns. Cut-outs in pics/falcon-ref. The knights come with the kit's figure fitting.
  /opt/bv/bin/python tools/model/bl.py falcon_bl OUT.jpg kqbrp wb"""
import math

import numpy as np

import bl
from regency_bl import recentre, soft, horse, steed  # noqa: F401  (the Group 6 sets' shared helpers)

PICS = 'tools/model/pics/falcon-ref'
TILT = 8.0
STRAIGHTEN = True
TRIPO = '/mnt/project-files/set-remodel/trellis/falcon'
DETAIL = 'tools/model/pics/falcon-ref'       # the design pictures themselves (figure() needs them)

_PEARL = bl.mat((222, 226, 228), 0.15, coat=0.7,
                veins={'colour': (170, 180, 190), 'scale': 0.2, 'width': 0.01, 'amount': 0.5, 'warp': 0.5})
_NIGHT = bl.mat((40, 26, 20), 0.15, coat=0.85)   # smooth night-blue lacquer, as in the design
_GOLD = bl.mat((80, 180, 230), 0.2, 1.0)
MATS = {'w': {'body': _PEARL, 'gold': _GOLD, 'gem': bl.gem((40, 30, 180))},
        'b': {'body': _NIGHT, 'gold': _GOLD, 'gem': bl.gem((40, 30, 180))}}


def fit(P, h0, h1, sigma=2.0, **kw):
    return soft(P.fit(h0, h1, tol=1.5, **kw), sigma)


def turned(P, h1=1.0):
    recentre(P)
    prof = fit(P, 0.0, h1)
    P.lathe(prof, P.gold_rows(0.0, h1))
    return prof


def king(P):
    prof = turned(P, 0.8)
    R = bl.radius(prof, 0.8)
    P.crown(0.79, 0.9, R, R + 0.03, 6, 'gold', shape='rhombus', width=0.8, rim='gold', gem='gem')
    P.lathe([(0.79, 0.0), (0.79, R - 0.01), (0.86, R - 0.025), (0.9, 0.02), (0.91, 0.0)], [(1.0, 'gold')], name='cap')
    P.lathe([(0.9, 0.0)] + P.fit(0.91, 1.0, core=True), [(1.0, 'gold')], name='finial')


def queen(P):
    prof = turned(P, 0.78)
    R = bl.radius(prof, 0.78)
    P.crown(0.77, 0.92, R - 0.01, R + 0.012, 6, 'gold', shape='rhombus', width=0.7, rim='gold', gem='gem', flare=1.0)
    P.lathe([(0.77, 0.0), (0.77, R - 0.012), (0.85, R - 0.03), (0.9, 0.015), (0.91, 0.0)], [(1.0, 'gold')], name='cap')
    P.lathe([(0.9, 0.0)] + P.fit(0.91, 1.0, core=True), [(1.0, 'gold')], name='finial')


def bishop(P):
    if P.side == 'b':
        # the dark bishop's design picture is cut off at its top: its shape is read from the
        # light bishop's (the same design), its check against its own picture stays low
        import os
        P.pic = bl.Pic(os.path.join(PICS, 'w-b.png'), TILT, straighten=True)
    turned(P, 1.0)


def rook(P):
    recentre(P)
    prof = fit(P, 0.0, 1.0)
    R = bl.radius(prof, 0.96)
    head = [(h, r) for h, r in prof if h <= 0.99] + [(1.0, R), (1.0, R - 0.05), (0.9, R - 0.05), (0.9, 0.0)]
    P.lathe(head, P.gold_rows(0.0, 1.0))
    P.notches('body', 0.91, [k * math.pi / 4 + math.pi / 8 for k in range(8)], 0.09, inner=R - 0.05, round_=0.012)


def pawn(P):
    recentre(P)
    prof = fit(P, 0.0, 0.62)
    P.lathe(prof, P.gold_rows(0.0, 0.62))
    tr = P.trace(0.68, 1.0)
    Rb = max(r for _, r in tr)
    c = 1.0 - Rb
    ball = [(0.6, 0.0)] + [p for p in [(c - Rb * math.cos(a), Rb * math.sin(a)) for a in np.linspace(0, math.pi, 60)] if p[0] > 0.6]
    P.lathe(ball, [(1.0, 'body')], name='ball')


def knight(P):
    steed(P, 0.3)


MODELS = {'k': king, 'q': queen, 'n': knight, 'b': bishop, 'r': rook, 'p': pawn}
