"""Pharaoh modelled in Blender (bl.py) to the owner's lineup pictures (1f4e9ac8, e0d8aec1, cbb54601):
sandstone ivory with gold and lapis blue, and black basalt with gold and carnelian red. The
cut-outs in pics/pharaoh-ref are cut from those pictures themselves; the pictures are nearly level.
  /opt/bv/bin/python tools/model/bl.py pharaoh_bl OUT.jpg br wb"""
import math
import os

import numpy as np
from mathutils import Vector

import bl
from sets.pagoda_bl import petal, wide, OCT

from sets.pharaoh import HEIGHTS as _H  # noqa: E402  game heights
HEIGHTS = {'w': _H, 'b': _H}   # per side, as blpack reads them
PICS = 'tools/model/pics/pharaoh-ref'
TILT = 3.0
TRIPO = os.environ.get('TRIPO_DIR', '/mnt/project-files/set-remodel/trellis/pharaoh-hero')   # hero-picture sculpts; LINEUP pieces use trellis/pharaoh   # TRELLIS's sculpts (trellis_cpu.py)
DETAIL = 'tools/model/pics/pharaoh'

_GOLD = bl.mat((40, 160, 232), 0.22, 1.0)
MATS = {'w': {'body': bl.mat((160, 196, 222), 0.4, coat=0.3), 'gold': _GOLD,
              'band': bl.mat((110, 38, 8), 0.3, coat=0.5), 'gem': bl.gem((200, 90, 20)),
              'crystal': bl.mat((170, 55, 5), 0.03, glass=0.4, glow=0.12, wear=0.0),
              'lamp': bl.mat((40, 140, 245), 0.5, glow=0.5, wear=0.0), 'dark': bl.mat((30, 35, 40), 0.5)},
        'b': {'body': bl.mat((30, 30, 34), 0.3, coat=0.5), 'gold': _GOLD,
              'band': bl.mat((40, 40, 44), 0.35, coat=0.4), 'gem': bl.gem((30, 30, 200)),
              'crystal': bl.mat((25, 20, 170), 0.03, glass=0.6, glow=0.15, wear=0.0),
              'lamp': bl.mat((20, 60, 230), 0.5, glow=0.5, wear=0.0), 'dark': bl.mat((20, 20, 24), 0.5)}}
PALETTE = {'w': {'gold': [(40, 140, 210), (30, 100, 170), (80, 180, 235)], 'body': [(150, 185, 210), (120, 160, 190), (175, 205, 225)],
                 'dark': [(40, 50, 60)]},
           'b': {'gold': [(40, 140, 210), (30, 100, 170), (80, 180, 235)], 'body': [(30, 30, 34), (55, 55, 60)],
                 'red': [(30, 40, 200)]}}


PADS = {'b': {None: 0.0, 'foot': 1.5}, 'r': {None: 0.5, 'foot': 3.0, 'top': 1.5}}
PAD = 1.5   # pixels: the small cut-outs' soft rim reads about this much wider than a crisp render


def fitp(P, *a, pad=None, **k):
    """P.fit with the rim the soft cut-outs show added round it (pad pixels; per piece in PADS)"""
    pad = PADS.get(P.t, {}).get(pad, PAD) if not isinstance(pad, (int, float)) else pad
    return [(h, r + pad / P.pic.px() if r > 0 else r) for h, r in P.fit(*a, **k)]


def foot(P):
    """the drum both sides share: gold rims, a lapis (or basalt) band with gold marks round it,
    the stone at the front, a gold ledge on top"""
    P.lathe(fitp(P, 0.0, 0.18, iters=12, tol=0.8, pad='foot'), [(0.03, 'gold'), (0.125, 'band'), (1.0, 'gold')], name='drum')
    for k in range(4):
        P.gem(P.seen(0.08, body='drum'), k * math.pi / 2, 0.035, 0.05, 'gem', body='drum')
    for k in range(16):
        if k % 4 == 0:
            continue
        P.gem(P.seen(0.08, body='drum'), k * math.pi / 8, 0.016, 0.03, 'gold', bezel=None, body='drum')


def bishop(P):
    w = P.side == 'w'
    foot(P)
    # the hourglass stem, four gold fins up its corners
    P.lathe(wide(fitp(P, 0.175, 0.62, iters=12, tol=1.0), OCT), [(1.0, 'body')], name='body', sides=8, phase=math.pi / 8)
    for k in range(4):
        P.meridian(k * math.pi / 2, 0.19, 0.6, 'gold', 0.007)
    for k in range(4):
        P.gem(P.seen(0.54), k * math.pi / 2, 0.012, 0.03, 'gem')
    # the lotus of gold-edged petals round the great crystal, the gold point above
    prof = [(0.6, 0.08), (0.66, 0.13), (0.71, 0.168), (0.75, 0.2), (0.78, 0.21), (0.81, 0.2)] if w else \
           [(0.6, 0.07), (0.66, 0.1), (0.71, 0.13), (0.75, 0.165), (0.785, 0.17), (0.82, 0.155)]
    for k in range(6):
        petal(P, k * math.pi / 3 + math.pi / 6, 0.6, prof[-1][0] + 0.01, 0.45, 0.012, 'body' if w else 'gold', name='lotus', tip=0.06, prof=prof)
    inner = [(0.62, 0.06), (0.7, 0.1), (0.78, 0.1), (0.84, 0.07), (0.88, 0.04)]
    for k in range(4):
        petal(P, k * math.pi / 2 + math.pi / 4, 0.62, 0.9, 0.38, 0.01, 'body' if w else 'gold', name='inner', tip=0.08, prof=inner)
    gem = [(0.62, 0.0), (0.66, 0.06), (0.73, 0.095), (0.79, 0.09), (0.95, 0.0)] if w else \
          [(0.6, 0.0), (0.64, 0.05), (0.72, 0.1), (0.77, 0.1), (0.97, 0.0)]
    P.lathe(gem, [(1.0, 'crystal')], name='crystal', sides=6, phase=0.0)
    P.lathe([(0.93, 0.0), (0.94, 0.018), (1.0, 0.0)], [(1.0, 'gold')], name='point', sides=4)


def rook(P):
    w = P.side == 'w'
    foot(P)
    # the tapered tower, carved; the crowning band; the crenellated top round the fire
    P.lathe(wide(fitp(P, 0.175, 0.74, iters=12, tol=1.0), OCT * 1.015), [(0.22, 'gold'), (1.0, 'body')], name='body', sides=8, phase=math.pi / 8)
    for k in range(8):
        P.meridian(math.pi / 8 + k * math.pi / 4, 0.22, 0.73, 'gold', 0.004)
    if w:
        P.relief(PALETTE['w'], 'gold', (0.27, 0.69, -0.075, 0.075), 'gold', depth=0.014, repeat=4, min_px=80, close=4)
    else:
        P.relief(PALETTE['b'], 'gold', (0.3, 0.66, -0.08, 0.08), 'gold', depth=0.014, repeat=2, min_px=80, close=4)
        for k in range(8):
            if k % 2 == 0:
                continue
            p0, N, T, U = P.frame(0.45, k * math.pi / 4)
            V = [p0 + T * x + U * y for x, y in ((-0.012, -0.16), (0.012, -0.16), (0.012, 0.14), (-0.012, 0.14))]
            P.add(bl.make('slot', [tuple(v + N * 0.003) for v in V] + [tuple(v - N * 0.004) for v in V],
                          [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], [P.m('lamp')], smooth=False))
    P.lathe(wide(fitp(P, 0.73, 0.88, iters=12, tol=0.8), OCT), [(0.76, 'gold'), (0.835, 'band' if w else 'body'), (1.0, 'gold')],
            name='crown', sides=8, phase=math.pi / 8)
    for k in range(8):
        P.gem(P.seen(0.8, body='crown'), k * math.pi / 4, 0.012, 0.022, 'gem', body='crown')
    top = wide(fitp(P, 0.86, 0.95, iters=12, tol=0.8, pad='top'), OCT)
    R = max(r for _, r in top) * 1.01
    top = [(h, r) for h, r in top if r < R * 0.98 or h < 0.9] + [(0.93, R), (1.0, R)]
    P.lathe(top + [(1.0, R - 0.03), (0.9, R - 0.03), (0.9, 0.0)], [(1.0, 'body')], name='parapet', sides=8, phase=math.pi / 8)
    P.notches('parapet', 0.955, [math.pi / 8 + k * math.pi / 4 for k in range(8)], 0.04, inner=0.06)
    # the fire in the bowl
    P.lathe([(0.9, 0.0), (0.9, 0.11), (0.94, 0.1), (0.98, 0.07), (1.02, 0.035), (1.06, 0.0)], [(1.0, 'lamp')], name='fire')


MODELS = {'b': bishop, 'r': rook}

# the carved pieces: plinth lathed, figure from the free model warped onto the cut-out
import bl as _bl  # noqa: E402
from sets.carve_bl import carved  # noqa: E402
for _s in MATS.values():
    _s.setdefault('enamel', _bl.mat((150, 70, 20), 0.3, coat=0.6))
    _s.setdefault('cloth', _bl.mat((35, 30, 160), 0.55))
    _s.setdefault('black', _bl.mat((18, 18, 22), 0.35, coat=0.4, wear=0.2))
    _s.setdefault('jade', _bl.mat((80, 140, 25), 0.3, coat=0.6))
YAW = {'bq': 180}   # side+type: the sculpt's turn in degrees where the best outline match faces it backwards
LINEUP = set()   # side+type whose sculpt from the lineup picture fits better
SEEDS = {'wk': 7, 'bk': 7}   # side+type -> another start for the free model where its first shape came out poor
PAINT = {'gold': 'gold', 'blue': 'enamel', 'red': 'cloth', 'dark': 'black', 'green': 'jade'}
RODS = {'k': [(0.17, 0.83)], 'p': [(0.38, 0.86)]}     # the staff, the spear shaft
for _t in ['k', 'q', 'n', 'p']:
    MODELS.setdefault(_t, lambda P: carved(P, [(0.2, 'gold'), (0.8, 'band'), (1.0, 'gold')], PAINT, rod=RODS.get(P.t), seed=SEEDS.get(P.side + P.t), palette=PALETTE[P.side], lineup=(P.side + P.t) in LINEUP, yaw=YAW.get(P.side + P.t)))
