"""Opulent Emerald (green-black marble and ivory, gold leaf, emeralds, lantern rooks) modelled in
Blender (bl.py) to the owner's board picture (bd922a12). The picture's front row is the dark army,
seen from above at about 16 degrees; the ivory army stands behind it, so the ivory cut-outs are
the dark ones recast (as the live set does) and both armies share one carving.
  /opt/bv/bin/python tools/model/bl.py opulent_bl OUT.jpg kqbrp b"""
import math

import bpy

import bl
import g1paint

PICS = 'tools/model/pics/opulent-ref'
DETAIL = 'tools/model/pics/opulent'          # the hero pictures (sharper), painted onto the knights
TRIPO = '/mnt/project-files/set-remodel/trellis/opulent'   # TRELLIS's knights (README section 8)
HEIGHTS = {'k': 1.600, 'q': 1.285, 'b': 1.195, 'n': 1.176, 'r': 1.002, 'p': 0.885}   # game units (sets/opulent.py)
TILT = 16.0
STRAIGHTEN = True

_GOLD = bl.mat((64, 172, 246), 0.18, 1.0)
_DARK = bl.mat((20, 22, 16), 0.16, coat=0.5,
               veins={'colour': (60, 80, 70), 'scale': 0.3, 'width': 0.005, 'amount': 0.25, 'warp': 0.4})
_IVORY = bl.mat((206, 224, 236), 0.12, coat=0.7,
                veins={'colour': (150, 170, 190), 'scale': 0.3, 'width': 0.006, 'amount': 0.35, 'warp': 0.4})
_EMERALD = bl.gem((120, 170, 20), 1.58)
_LAMP = bl.mat((90, 190, 255), 0.4, glow=0.7)
MATS = {'w': {'body': _IVORY, 'gold': _GOLD, 'gem': _EMERALD, 'cross': _GOLD, 'lamp': _LAMP},
        'b': {'body': _DARK, 'gold': _GOLD, 'gem': _EMERALD, 'cross': _GOLD, 'lamp': _LAMP}}
PALETTE = {'b': {'gold': [(64, 172, 246), (40, 120, 200), (30, 80, 150), (110, 200, 250)],
                 'body': [(34, 38, 28), (60, 66, 55), (20, 22, 18)]}}
PALETTE['w'] = PALETTE['b']
SEEN = -0.35            # the picture turns the pieces: their front stones show this far left


def foot(P, top=0.2):
    """the shared foot: gold rim, a stone bulb with a scroll band and four emeralds, gold ring"""
    for k in range(4):
        P.gem(P.seen(0.09), SEEN + k * math.pi / 2, 0.038, 0.058, 'gem', bezel='gold', upright=0.6)
    P.ring(0.055, 0.008, mat='gold', out=0.004)
    P.ring(0.125, 0.008, mat='gold', out=0.004)


def arches(P, h0, h1, n=8, body='body'):
    """gold pointed arches round a bell (the leaf tips over the foot)"""
    for k in range(n):
        c = k * 2 * math.pi / n
        for sgn in (-1, 1):
            P.meridian(lambda h, c=c, sgn=sgn: c + sgn * (math.pi / n) * (1 - (h - h0) / (h1 - h0)) ** 0.7,
                       h0, h1, 'gold', 0.005, body=body, proud=0.3)


def king(P):
    P.lathe(P.fit(0.0, 0.70, tol=1.5), [(0.03, 'gold'), (0.2, 'body'), (0.218, 'gold'), (0.6, 'body'), (0.632, 'gold'),
                                (0.68, 'body'), (1.0, 'gold')])
    foot(P)
    arches(P, 0.225, 0.34)
    for k in range(12):
        P.gem(0.656, k * math.pi / 6, 0.007, 0.007, 'gem', cut='round', bezel='gold')
    P.crown(0.695, 0.86, 0.13, 0.17, 6, 'body', rim='gold', shape='flame', width=1.0, flare=1.2, curl=0.008,
            gem='gem', gem_size=(0.35, 0.3), phase=SEEN)
    dome = [(0.695, 0.0), (0.695, 0.12), (0.76, 0.12), (0.82, 0.1), (0.86, 0.065), (0.88, 0.0)]
    P.lathe(dome, [(1.0, 'body')], name='dome')
    P.lathe([(0.87, 0.0)] + P.fit(0.87, 0.9, core=True) + [(0.9, 0.0)], [(1.0, 'gold')], name='knop')
    P.cross(0.895, 1.0, depth=0.024)


def queen(P):
    P.lathe(P.fit(0.0, 0.715, tol=1.5), [(0.03, 'gold'), (0.215, 'body'), (0.235, 'gold'), (0.63, 'body'), (0.66, 'gold'),
                                 (0.705, 'body'), (1.0, 'gold')])
    foot(P)
    arches(P, 0.24, 0.36)
    for k in range(12):
        P.gem(0.683, k * math.pi / 6, 0.007, 0.007, 'gem', cut='round', bezel='gold')
    P.crown(0.71, 0.885, 0.14, 0.205, 8, 'body', rim='gold', shape='flame', width=1.0, flare=1.2, curl=0.008,
            gem='gem', gem_size=(0.35, 0.3), phase=SEEN)
    dome = [(0.71, 0.0), (0.71, 0.13), (0.78, 0.13), (0.84, 0.11), (0.88, 0.07), (0.905, 0.0)]
    P.lathe(dome, [(1.0, 'body')], name='dome')
    P.lathe([(0.9, 0.0)] + P.fit(0.9, 1.0, core=True) + [(1.0, 0.0)], [(0.93, 'gold'), (0.97, 'gem'), (1.0, 'gold')],
            name='finial')


def bishop(P):
    P.lathe(P.fit(0.0, 0.535, tol=1.5), [(0.03, 'gold'), (0.2, 'body'), (0.23, 'gold'), (0.48, 'body'), (1.0, 'gold')])
    foot(P)
    arches(P, 0.235, 0.36)
    P.lathe(P.fit(0.53, 0.905, tol=1.5), [(1.0, 'body')], name='mitre')
    for k in range(6):
        for sgn in (-1, 1):
            c = SEEN + k * math.pi / 3
            P.meridian(lambda h, c=c, sgn=sgn: c + sgn * 0.42 * math.sin(math.pi * (h - 0.54) / 0.36), 0.54, 0.9, 'gold',
                       0.0045, body='mitre', proud=0.3)
    for phi in (SEEN, SEEN + math.pi):
        P.gem(P.seen(0.68, body='mitre'), phi, 0.045, 0.075, 'gem', bezel='gold', body='mitre', upright=0.6)
    P.lathe([(0.9, 0.0)] + P.fit(0.9, 1.0, core=True) + [(1.0, 0.0)], [(1.0, 'gold')], name='finial')


def rook(P):
    prof = P.fit(0.0, 1.0, tol=1.5)
    head = [p for p in prof if p[0] <= 0.99]
    R = head[-1][1]
    head = head + [(1.0, R), (1.0, R - 0.045), (0.9, R - 0.045), (0.9, 0.0)]
    P.lathe(head, [(0.03, 'gold'), (0.22, 'body'), (0.245, 'gold'), (0.78, 'body'), (0.8, 'gold'), (1.0, 'body')])
    foot(P)
    P.notches('body', 0.95, [SEEN + math.pi / 6 + k * math.pi / 3 for k in range(6)], 0.08, inner=R - 0.045)
    # lantern windows: glowing panes in gothic gold frames, four round the tower
    d = P.seen(0.45) - 0.45
    win = [(-0.058, 0.34 + d), (0.058, 0.34 + d), (0.058, 0.56 + d), (0.0, 0.63 + d), (-0.058, 0.56 + d)]
    for k in range(4):
        P.panel(win, 'lamp', depth=0.003, border='gold', wire=0.008, n=24, phis=[-0.6 + k * math.pi / 2])
        P.meridian(-0.6 + k * math.pi / 2, 0.345 + d, 0.6 + d, 'gold', 0.004, proud=0.9)
        for hh in (0.45 + d, 0.53 + d):
            P.tube([tuple(P.frame(hh, -0.6 + k * math.pi / 2 + u * 0.27, 'body', out=0.006)[0]) for u in (-1, -0.5, 0, 0.5, 1)],
                   'gold', 0.004)
    for k in range(6):
        P.meridian(SEEN - 0.5 + k * math.pi / 3, 0.25, 0.78, 'gold', 0.004, proud=0.3)


def pawn(P):
    P.lathe(P.fit(0.0, 0.555, tol=1.5), [(0.03, 'gold'), (0.23, 'body'), (0.26, 'gold'), (0.5, 'body'), (1.0, 'gold')])
    foot(P)
    P.lathe([(0.55, 0.0)] + P.fit(0.55, 0.885, tol=1.5) + [(0.885, 0.0)], [(1.0, 'body')], name='ball')
    P.lathe([(0.87, 0.0)] + P.fit(0.875, 1.0, core=True) + [(1.0, 0.0)], [(1.0, 'gold')], name='finial')


def knight(P):
    """the shared foot and bulb, a gold ring, then TRELLIS's horse fitted to the
    cut-out, gold where the model and the picture's mane and harness are gold"""
    P.lathe(P.fit(0.0, 0.30, tol=1.5), [(0.03, 'gold'), (0.23, 'body'), (0.26, 'gold'), (1.0, 'body')])
    foot(P)
    ob = P.tripo(cut=0.265, turned=False, iters=2, soft=30)
    g1paint.paint(P, ob, g1paint.gold_mask(P.pic, 35.0), P.mats['body'], P.mats['gold'], lift=0.8 if P.side == 'b' else 1.0)


MODELS = {'n': knight, 'k': king, 'q': queen, 'b': bishop, 'r': rook, 'p': pawn}
