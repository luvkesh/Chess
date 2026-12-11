"""Ocean modelled in Blender (bl.py) to the owner's lineup pictures (4de778ec, 6cbefc82, 23b75d01):
pearl-white enamel with gold and aqua stones, and black iridescent enamel with gold. The
cut-outs in pics/ocean-ref are cut from those pictures themselves; the pictures are nearly level.
  /opt/bv/bin/python tools/model/bl.py ocean_bl OUT.jpg p wb"""
import math

import numpy as np
from mathutils import Vector

import bl
from sets.pagoda_bl import petal

PICS = 'tools/model/pics/ocean-ref'
TILT = 3.0
DETAIL = 'tools/model/pics/ocean'

_GOLD = bl.mat((50, 165, 228), 0.22, 1.0)
MATS = {'w': {'body': bl.mat((205, 222, 236), 0.2, coat=0.8), 'gold': _GOLD,
              'pearl': bl.mat((228, 236, 246), 0.12, coat=1.0, wear=0.0),
              'shell': bl.mat((178, 205, 230), 0.25, coat=0.6),
              'gem': bl.gem((170, 140, 30), 1.58)},
        'b': {'body': bl.mat((28, 24, 26), 0.2, coat=0.8), 'gold': _GOLD,
              'pearl': bl.mat((52, 34, 40), 0.1, 0.4, coat=1.0, wear=0.0),
              'shell': bl.mat((170, 200, 225), 0.25, coat=0.6),
              'gem': bl.gem((170, 140, 30), 1.58)}}


def pawn(P):
    # the foot: gold-rimmed enamel drum, an aqua stone at the front
    P.lathe(P.fit(0.0, 0.205, iters=12, tol=0.8), [(0.018, 'gold'), (0.06, 'body'), (0.075, 'gold'), (0.17, 'body'), (1.0, 'gold')], name='drum')
    for k in range(4):
        P.gem(P.seen(0.11, body='drum'), k * math.pi / 2, 0.03, 0.05, 'gem', body='drum')
    # gold wave scrolls round the drum between the stones
    for k in range(12):
        phi = (k + 0.5) * math.pi / 6
        if k % 3 == 1:
            continue
        pts = []
        for t in np.linspace(0, 1.6 * math.pi, 14):
            p0, N, T, U = P.frame(0.115 + 0.02 * math.sin(t) * (1 - t / 6), phi + 0.07 * (t / (1.6 * math.pi) - 0.5) * 2 + 0.02 * math.cos(t), 'drum')
            pts.append(p0 + N * 0.002)
        P.tube(pts, 'gold', 0.0028)
    # the flared stem with its stone, gold scrolls up it
    P.lathe(P.fit(0.2, 0.4, iters=12, tol=1.0), [(1.0, 'body')], name='body')
    for k in range(4):
        P.gem(P.seen(0.3), k * math.pi / 2, 0.042, 0.065, 'gem')
        for sgn in (-1, 1):
            P.meridian(k * math.pi / 2 + sgn * 0.35, 0.21, 0.39, 'gold', 0.0035)
    # the cup of eight shell petals holding the pearl
    prof = [(0.36, 0.07), (0.4, 0.145), (0.45, 0.215), (0.5, 0.262), (0.545, 0.292), (0.575, 0.306), (0.595, 0.3)]
    for k in range(8):
        petal(P, k * math.pi / 4 + math.pi / 8, 0.36, 0.59, 0.42, 0.012, 'shell', name='leaf', tip=0.07, prof=prof)
    for k in range(8):
        petal(P, k * math.pi / 4, 0.38, 0.565, 0.36, 0.012, 'shell', name='leaf2', tip=0.06,
              prof=[(h, r - 0.012) for h, r in prof])
    # the pearl
    R = 0.268 if P.side == 'w' else 0.277
    c = 1.0 - R
    P.lathe([(c - R * math.cos(t), R * math.sin(t)) for t in np.linspace(0, math.pi, 48)], [(1.0, 'pearl')], name='pearl')
    # nacre: a thin film over the pearl gives its rainbow sheen
    b = P.m('pearl').node_tree.nodes['Principled BSDF']
    if 'Thin Film Thickness' in b.inputs:
        b.inputs['Thin Film Thickness'].default_value = 420.0
        b.inputs['Thin Film IOR'].default_value = 1.5


MODELS = {'p': pawn}
