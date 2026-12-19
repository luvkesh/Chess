"""Fantasy (light and dark marble, champagne gold ribbons) modelled in Blender (bl.py) to the
owner's design sheet (e967ebaa), front views from its LIGHT SIDE / DARK SIDE rows.
  /opt/bv/bin/python tools/model/bl.py fantasy_bl OUT.jpg kqbrp w"""
import math

import bpy

import bl
import g1paint

PICS = 'tools/model/pics/fantasy-ref'
DETAIL = 'tools/model/pics/fantasy'    # the hero pictures (sharper), painted onto TRELLIS's carving
TRIPO = '/mnt/project-files/set-remodel/trellis/fantasy'   # TRELLIS's pieces (README section 8)
HEIGHTS = {'k': 1.660, 'q': 1.426, 'b': 1.345, 'n': 1.285, 'r': 1.104, 'p': 0.884}   # game units (sets/fantasy.py)
TILT = 3.0
STRAIGHTEN = True

_GOLD = bl.mat((125, 182, 226), 0.18, 1.0)
_LIGHT = bl.mat((206, 218, 232), 0.12, coat=0.7,
                veins={'colour': (150, 160, 176), 'scale': 0.3, 'width': 0.008, 'amount': 0.45, 'warp': 0.4})
_DARK = bl.mat((16, 18, 22), 0.14, coat=0.6,
               veins={'colour': (70, 74, 82), 'scale': 0.3, 'width': 0.006, 'amount': 0.35, 'warp': 0.4})
MATS = {'w': {'body': _LIGHT, 'gold': _GOLD, 'cross': _GOLD, 'niche': bl.mat((175, 190, 210), 0.25, coat=0.3), 'pearl': bl.mat((214, 224, 236), 0.1, coat=1.0, veins={'colour': (160, 170, 186), 'scale': 0.2, 'width': 0.01, 'amount': 0.5, 'warp': 0.5}),
              'gem': bl.gem((235, 235, 240), 2.0)},
        'b': {'body': _DARK, 'gold': _GOLD, 'cross': _DARK, 'niche': bl.mat((20, 22, 28), 0.3, coat=0.3), 'pearl': bl.mat((55, 55, 60), 0.02, coat=1.0, glass=0.5),
              'gem': bl.gem((200, 200, 205), 2.0)}}
PALETTE = {'w': {'gold': [(75, 103, 140), (51, 79, 116), (27, 49, 79), (98, 126, 162), (80, 140, 200)],
                 'body': [(157, 177, 204), (186, 202, 224), (221, 234, 245), (124, 151, 185)]},
           'b': {'gold': [(52, 76, 114), (92, 109, 135), (123, 148, 181), (60, 110, 170)],
                 'body': [(29, 35, 44), (44, 52, 67), (13, 16, 22), (72, 78, 89)]}}


def foot(P, top):
    """gold disc, a marble band with gold ribs, gold ring: every piece stands on it"""
    for k in range(16):
        P.meridian(k * math.pi / 8, 0.035, top - 0.03, 'gold', 0.0035)


def ribbons(P, h0, h1, body='body', n=2, turn=0.5, leaves=0.24, radius=0.0075):
    """the gold ribbons: n bands winding each way, crossing on the front and the back (`turn` of a
    full turn from h0 to h1), and a ring of gold-edged leaves rising from the foot (to h0+leaves)"""
    for k in range(n):
        for hand in (-1, 1):
            c = k * 2 * math.pi / n + (math.pi / n if hand > 0 else 0.0)
            P.meridian(lambda h, c=c, hand=hand: c + hand * turn * 2 * math.pi * (h - h0) / (h1 - h0),
                       h0 + 0.005, h1 - 0.005, 'gold', radius, body=body, proud=0.45)
    if leaves:
        top = h0 + leaves
        for k in range(2 * n):
            c = (k + 0.5) * math.pi / n
            for sgn in (-1, 1):
                P.meridian(lambda h, c=c, sgn=sgn: c + sgn * 0.33 * math.sin(math.pi * min(1.0, (h - h0) / (top - h0)) ** 0.8),
                           h0 + 0.004, top, 'gold', radius * 0.7, body=body, proud=0.45)


def king(P):
    P.lathe(P.fit(0.0, 0.645), [(0.03, 'gold'), (0.085, 'body'), (0.11, 'gold'), (0.62, 'body'), (1.0, 'gold')])
    foot(P, 0.11)
    ribbons(P, 0.115, 0.615)
    dome = [(0.64, 0.0), (0.64, 0.105), (0.72, 0.1), (0.78, 0.085), (0.82, 0.062), (0.85, 0.04), (0.87, 0.0)]
    P.lathe(dome, [(1.0, 'body')], name='dome')
    P.crown(0.64, 0.825, 0.118, 0.185, 8, 'body', rim='gold', shape='flame', width=0.85, flare=0.6, curl=0.012)
    P.lathe([(0.865, 0.0)] + P.fit(0.865, 0.885, core=True) + [(0.885, 0.0)], [(1.0, 'gold')], name='knop')
    P.cross(0.88, 1.0, depth=0.022)


def queen(P):
    P.lathe(P.fit(0.0, 0.70), [(0.03, 'gold'), (0.085, 'body'), (0.11, 'gold'), (0.675, 'body'), (1.0, 'gold')])
    foot(P, 0.11)
    ribbons(P, 0.115, 0.67)
    dome = [(0.69, 0.0), (0.69, 0.12), (0.76, 0.12), (0.82, 0.11), (0.87, 0.08), (0.9, 0.04), (0.91, 0.0)]
    P.lathe(dome, [(1.0, 'body')], name='dome')
    P.crown(0.695, 0.93, 0.125, 0.215, 8, 'body', rim='gold', shape='flame', width=1.25, flare=0.6, curl=0.012)
    P.lathe([(0.895, 0.0)] + P.fit(0.9, 1.0, core=True) + [(1.0, 0.0)], [(1.0, 'gem')], name='crystal')


def bishop(P):
    P.lathe(P.fit(0.0, 0.565), [(0.03, 'gold'), (0.085, 'body'), (0.11, 'gold'), (1.0, 'body')])
    foot(P, 0.11)
    ribbons(P, 0.115, 0.55, n=2, turn=0.5, leaves=0.16)
    # the head: a marble teardrop with a window through it front to back, gold round the window,
    # a pearl inside
    head = P.lathe([(0.55, 0.0)] + P.fit(0.55, 1.0) + [(1.0, 0.0)], [(1.0, 'body')], name='head')
    bpy.ops.mesh.primitive_cylinder_add(radius=1.0, depth=1.0, location=(0, 0, 0.73), rotation=(math.pi / 2, 0, 0), vertices=48)
    cut = bpy.context.active_object
    cut.location.z = 0.74
    cut.scale = (0.08, 0.09, 1.0)
    bpy.context.view_layer.objects.active = cut
    bpy.ops.object.transform_apply(scale=True)
    mod = head.modifiers.new('win', 'BOOLEAN'); mod.operation = 'DIFFERENCE'; mod.object = cut
    bpy.context.view_layer.objects.active = head
    bpy.ops.object.modifier_apply(modifier='win')
    bpy.data.objects.remove(cut)
    for sgn in (-1, 1):
        pts = [(0.08 * math.sin(t) * 1.03, sgn * 0.0, 0.74 + 0.09 * math.cos(t)) for t in [i * math.pi / 24 for i in range(49)]]
        y = lambda z: (P.r(z, 'head') if z > 0.56 else 0.06)
        pts = [(x, sgn * (max(y(z) ** 2 - x ** 2, 0.0) ** 0.5 + 0.002), z) for x, _, z in pts]
        P.tube(pts, 'gold', 0.007, closed=True)
    P.pearl((0.0, 0.0, 0.74), 0.092, mat='pearl')
    for k in range(4):
        for sgn in (-1, 1):
            c = k * math.pi / 2 + math.pi / 4
            P.meridian(lambda h, c=c, sgn=sgn: c + sgn * 0.6 * math.sin(math.pi * (h - 0.56) / 0.43), 0.565, 0.985, 'gold', 0.006, body='head')


def rook(P):
    prof = P.fit(0.0, 1.0)
    head = [p for p in prof if p[0] <= 0.99]
    R = head[-1][1]
    head = head + [(1.0, R), (1.0, R - 0.045), (0.9, R - 0.045), (0.9, 0.0)]
    P.lathe(head, [(0.03, 'gold'), (0.085, 'body'), (0.125, 'gold'), (0.84, 'body'), (0.86, 'gold'), (1.0, 'body')])
    foot(P, 0.125)
    for k in range(4):
        c = k * math.pi / 2
        for sgn in (-1, 1):
            P.meridian(lambda h, c=c, sgn=sgn: c + sgn * (math.pi / 4) * (0.35 - h) / 0.21, 0.14, 0.35, 'gold', 0.008)
    niche = [(-0.055, 0.46), (0.055, 0.46), (0.055, 0.74)] + \
        [(0.055 * math.cos(t), 0.74 + 0.06 * math.sin(t)) for t in [i * math.pi / 10 for i in range(1, 10)]] + [(-0.055, 0.74)]
    for k in range(6):
        P.panel(niche, 'niche', depth=0.004, border='gold', wire=0.0065, n=30, phis=[k * math.pi / 3])
    P.notches('body', 0.94, [math.pi / 8 + k * math.pi / 4 for k in range(8)], 0.075, inner=R - 0.045)


def pawn(P):
    P.lathe(P.fit(0.0, 0.61), [(0.03, 'gold'), (0.11, 'body'), (0.14, 'gold'), (0.585, 'body'), (1.0, 'gold')])
    foot(P, 0.14)
    ribbons(P, 0.145, 0.58, n=3, leaves=0.0)
    P.lathe([(0.6, 0.0)] + P.fit(0.6, 1.0) + [(1.0, 0.0)], [(1.0, 'pearl')], name='ball')


def knight(P):
    """gold disc foot with its ribs, then the carved horse (the free model's shape warped onto
    the cut-out), gold where the picture's mane ribbons are gold"""
    base = P.lathe(P.fit(0.0, 0.11), [(0.03, 'gold'), (0.075, 'body'), (1.0, 'gold')])
    ob = P.figure(cut=0.1, smooth=12)
    gold = g1paint.gold_mask(P.pic, 26.0)
    for part in (ob,):
        g1paint.paint(P, part, gold, P.mats['body'], P.mats['gold'])


# Fantasy's pieces are carved all over (ribbons winding round, petal crowns, the bishop's
# window): TRELLIS's carving of each, stood on a crisp lathed plinth (the gold disc and ring),
# the hero picture painted on with its gold as metal. The Blender-only models above stay for
# comparison.
PLINTH = {'k': 0.11, 'q': 0.11, 'b': 0.11, 'n': 0.11, 'r': 0.11, 'p': 0.14}


def sculpted(P):
    top = PLINTH[P.t]
    P.lathe(P.fit(0.0, top), [(0.03, 'gold'), (top - 0.03, 'body'), (1.0, 'gold')])
    foot(P, top)
    ob = P.tripo(cut=top - 0.015, turned=P.t != 'n', iters=2, soft=30)
    dark = P.side == 'b'
    stone = dict(P.mats['body'], coat=0.25, rough=0.25) if dark else P.mats['body']   # the picture's own sheen is painted in
    g1paint.paint(P, ob, g1paint.gold_mask(P.pic, 30.0 if dark else 22.0), stone, P.mats['gold'],
                  lift=0.5 if dark else 1.0)


MODELS = {t: sculpted for t in 'kqbnp'}
MODELS['r'] = rook                       # TRELLIS runs out of memory on the wide rook; Blender's is crisp anyway
