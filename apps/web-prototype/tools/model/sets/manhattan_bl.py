"""Manhattan Deco modelled in Blender (bl.py) to the owner's lineup pictures (f389be7d, c3f9a4cd):
cream enamel and black onyx with polished gold, emerald (and ruby) stones. The cut-outs in
pics/manhattan-ref are cut from those pictures themselves.
  /opt/bv/bin/python tools/model/bl.py manhattan_bl OUT.jpg p w"""
import math

import numpy as np

import bl

PICS = 'tools/model/pics/manhattan-ref'
TILT = 2.0

_CREAM = bl.mat((168, 196, 222), 0.18, coat=0.6,
                veins={'colour': (60, 140, 200), 'scale': 0.3, 'width': 0.006, 'amount': 0.2, 'warp': 0.4})
_ONYX = bl.mat((22, 22, 25), 0.12, coat=0.9,
               veins={'colour': (70, 72, 78), 'scale': 0.3, 'width': 0.004, 'amount': 0.25, 'warp': 0.4})
_GOLD = bl.mat((35, 185, 240), 0.2, 1.0)
_DARK = bl.mat((22, 20, 22), 0.3, coat=0.5)
MATS = {'w': {'body': _CREAM, 'gold': _GOLD, 'gem': bl.gem((80, 150, 30)), 'base': _DARK,
              'glass': bl.mat((150, 175, 160), 0.2, coat=0.6), 'fan': bl.mat((140, 168, 140), 0.12, coat=0.9)},
        'b': {'body': _ONYX, 'gold': _GOLD, 'gem': bl.gem((40, 30, 190)), 'base': _DARK,
              'glass': bl.mat((40, 40, 150), 0.2, coat=0.6), 'fan': bl.mat((20, 40, 150), 0.12, coat=0.9)}}
PALETTE = {'w': {'gold': [(40, 150, 225), (25, 105, 190), (90, 200, 245), (30, 80, 140), (60, 170, 235)],
                 'body': [(170, 195, 215), (200, 215, 228), (140, 165, 190)],
                 'gem': [(90, 140, 40), (120, 170, 80)], 'dark': [(20, 22, 26)]},
           'b': {'gold': [(40, 150, 225), (25, 105, 190), (90, 200, 245), (30, 80, 140), (60, 170, 235)],
                 'body': [(30, 30, 34), (55, 55, 60), (20, 20, 24)],
                 'gem': [(40, 40, 170), (60, 60, 200)], 'dark': [(15, 15, 18)]}}


def pawn(P):
    pal = PALETTE[P.side]
    # the drum: gold foot ring, the band with gold diamonds, gold top ring
    P.lathe(P.fit(0.0, 0.165, iters=14, tol=0.12), [(0.045, 'base'), (0.052, 'gold'), (0.135, 'body'), (1.0, 'gold')], name='drum')
    # the pyramid: eight flat faces, one to the front, gold edges up its corners
    P.lathe(wide(P.fit(0.16, 0.475, iters=14, tol=0.12), 1.05), [(1.0, 'body')], sides=8, phase=math.pi / 8)
    for k in range(8):
        P.meridian(math.pi / 8 + k * math.pi / 4, 0.165, 0.47, 'gold', 0.005, )
    # the neck, the gold collar disc and bead, the ball
    P.lathe(P.fit(0.47, 0.72, iters=14, tol=0.12), [(0.62, 'body'), (1.0, 'gold')], name='neck')
    P.lathe(P.fit(0.715, 1.0, iters=14, tol=0.12), [(1.0, 'body')], name='ball')
    # the sunburst fans: on each face a glass panel (a triangle from the face's foot to near the
    # neck) framed in gold, with gold rays fanning up from its foot to its apex
    fans(P, 8, math.pi / 8, 0.178, 0.455, 0.86, 9)
    # the drum's diamonds: the stone at the front, gold ones round
    for k in range(8):
        phi = k * math.pi / 4
        if k in (0, 4):
            P.gem(P.seen(0.09, body='drum'), phi, 0.018, 0.04, 'gem', bezel='gold', body='drum')
        else:
            P.gem(P.seen(0.09, body='drum'), phi, 0.014, 0.035, 'base', bezel='gold', body='drum')


def wide(prof, f):
    return [(h, r * f) for h, r in prof]


def fans(P, sides, phase, h0, h1, spread, rays, body='body'):
    """on each flat face a glass fan following the face (a triangle from its foot to near the
    top), framed in gold, gold rays fanning up from the foot to the apex"""
    step = 2 * math.pi / sides
    rows, n = 14, 12
    for k in range(sides):
        fc = phase + step / 2 + k * step
        half = step / 2 * spread
        def pt(u, v, out=0.0016):
            # u 0 foot .. 1 apex, v -1 .. 1 across
            return P.frame(h0 + (h1 - h0) * u, fc + v * half * (1 - u), body, out=out)[0]
        V, F = [], []
        for i in range(rows + 1):
            for j in range(n + 1):
                V.append(tuple(pt(i / rows, -1 + 2 * j / n)))
        for i in range(rows):
            for j in range(n):
                a = i * (n + 1) + j
                F.append([a, a + 1, a + n + 2, a + n + 1])
        P.add(bl.make(f'fan{k}', V, F, [P.m('fan')], smooth=False))
        edge = lambda v: [pt(i / rows, v, 0.003) for i in range(rows + 1)]
        P.tube(edge(-1), 'gold', 0.0042)
        P.tube(edge(1), 'gold', 0.0042)
        P.tube([pt(0, -1 + 2 * j / n, 0.003) for j in range(n + 1)], 'gold', 0.0042)
        # the rays rise from the middle of the foot to points up the two sides
        for j in range(1, rays):
            a = j / rays                      # 0 left foot .. 1 right foot, round over the apex
            u_end, v_end = (2 * a, -1) if a < 0.5 else (2 * (1 - a), 1)
            u_end = min(u_end, 0.92)
            pts = [pt(u_end * t, v_end * t * (1 - u_end) / (1 - u_end * t), 0.0028)
                   for t in np.linspace(0.04, 1, 10)]
            P.tube(pts, 'gold', 0.0024)


MODELS = {'p': pawn}
