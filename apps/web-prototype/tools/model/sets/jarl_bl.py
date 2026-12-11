"""Jarls modelled in Blender (bl.py) to the owner's picture (46f45cce): gilded bronze figures on
round plinths with a Celtic knot band. White wears navy cloth, black dark iron with blue glow.
The cut-outs in pics/jarl-ref are cut from that picture itself (not redrawn).

Figures wait for the kit's figure step (TripoSG base warped to the outline); until then each
piece's figure is a grey stand-in turned from its outline ('proxy'), so the check's scale is
right and the plinth and held parts can be judged against the picture.
  /opt/bv/bin/python tools/model/bl.py jarl_bl OUT.jpg kqbnrp w"""
import math

import bl

PICS = 'tools/model/pics/jarl-ref'
TILT = 4.0

_GOLD = bl.mat((95, 185, 235), 0.25, 1.0)
_BRONZE = bl.mat((60, 85, 120), 0.42, 1.0)
_IRON = bl.mat((48, 50, 58), 0.45, 0.9)
MATS = {'w': {'gold': _GOLD, 'bronze': _BRONZE, 'navy': bl.mat((80, 40, 20), 0.55),
              'snow': bl.mat((215, 222, 228), 0.7), 'steel': bl.mat((190, 195, 200), 0.2, 1.0),
              'wood': bl.mat((40, 70, 110), 0.6), 'proxy': bl.mat((128, 128, 128), 0.8)},
        'b': {'gold': _GOLD, 'bronze': _IRON, 'navy': bl.mat((60, 34, 20), 0.55),
              'snow': bl.mat((150, 150, 155), 0.7), 'steel': bl.mat((150, 155, 160), 0.25, 1.0),
              'wood': bl.mat((30, 45, 70), 0.6), 'proxy': bl.mat((128, 128, 128), 0.8)}}
# how the picture's colours show (BGR samples per class), for tracing the knot band
PALETTE = {'w': {'gold': [(194, 219, 237), (123, 156, 194), (150, 185, 215)],
                 'dark': [(76, 98, 133), (49, 50, 64)]},
           'b': {'gold': [(161, 191, 220), (103, 122, 150)],
                 'dark': [(65, 73, 91), (34, 33, 39)]}}

# the plinth's top (heights, read off bl.py ruler) and the gold rim's height under it
PLINTH = {'wk': 0.11, 'wq': 0.112, 'wb': 0.12, 'wn': 0.13, 'wr': 0.125, 'wp': 0.18,
          'bk': 0.105, 'bq': 0.115, 'bb': 0.12, 'bn': 0.135, 'br': 0.2, 'bp': 0.2}


def plinth(P):
    """the round plinth: gold foot ring, bronze drum carrying the knot band, gold rim, a rough
    top (snow on the white army's, dark rock on the black's)"""
    top = PLINTH[P.side + P.t]
    rim = top * 0.86
    prof = bl.groove(P.fit(0.0, top), top * 0.09, 0.006, 0.004)
    P.lathe(prof, [(top * 0.09, 'gold'), (rim, 'navy'), (1.0, 'gold')], name='plinth')
    knots(P, top * 0.13, rim - top * 0.05)
    return top


def knots(P, h0, h1, n=14):
    """the Celtic knot band round the drum: two gold strands weaving over and under each other
    (an interlace of n loops), framed by a gold wire above and below, and the round wheel
    medallion at the front (the picture is too small to trace the knots, so they are drawn)"""
    mid, amp = (h0 + h1) / 2, (h1 - h0) * 0.36
    r = lambda h: P.r(h, 'plinth') + 0.002
    for k, sgn in enumerate((1, -1)):
        pts = []
        for i in range(721):
            phi = 2 * math.pi * i / 720
            h = mid + sgn * amp * math.sin(n * phi)
            lift = 0.004 * (1 + sgn * math.cos(n * phi)) / 2      # over and under at the crossings
            R = r(h) + lift
            pts.append(bl.Vector((R * math.sin(phi), -R * math.cos(phi), h)))
        P.tube(pts, 'gold', 0.0042, closed=True)
    for h in (h0, h1):
        R = r(h)
        P.tube([bl.Vector((R * math.sin(a), -R * math.cos(a), h)) for a in
                [2 * math.pi * i / 360 for i in range(361)]], 'gold', 0.003, closed=True)
    # the medallion: a gold ring and a six-spoked wheel, facing out at the front
    R0 = r(mid) + 0.006
    rad = (h1 - h0) * 0.55
    c = bl.Vector((0, -R0, mid))
    P.tube([bl.Vector((rad * math.cos(a), -R0 - 0.002, mid + rad * math.sin(a))) for a in
            [2 * math.pi * i / 96 for i in range(97)]], 'gold', 0.0045, closed=True)
    for k in range(6):
        a = k * math.pi / 3
        P.tube([c + bl.Vector((0, -0.003, 0)), bl.Vector((rad * math.cos(a), -R0 - 0.003, mid + rad * math.sin(a)))],
               'gold', 0.0032)


def proxy(P, top):
    """the figure's stand-in until the figure step lands"""
    P.lathe(P.fit(top, 1.0), [(1.0, 'proxy')], name='figure')


def at(P, row, col, depth=0.0):
    """a picture pixel of the cut-out (row, col) at a depth in front of the axis (negative: toward
    the camera) as a Blender point"""
    x, h = P.pic.at(row, col, depth)
    return bl.Vector((x, depth, h))


def obj(P, ob, mat):
    ob.data.materials.append(P.m(mat))
    for f in ob.data.polygons:
        f.use_smooth = True
    return P.add(ob)


def shield(P, row, col, r_px, depth, face='navy', rim='gold', boss='gold', thick=0.02, lean=0.0):
    """a round shield facing the camera: a dished board, a metal rim, a domed boss"""
    c = at(P, row, col, depth)
    R = r_px / P.pic.px()
    bpy = bl.bpy
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=R, depth=thick, location=c,
                                        rotation=(math.pi / 2 - lean, 0, 0))
    obj(P, bpy.context.active_object, face)
    ring = [bl.Vector((c.x + R * math.cos(a), c.y - thick / 2, c.z + R * math.sin(a)))
            for a in [2 * math.pi * k / 96 for k in range(97)]]
    P.tube(ring, rim, thick * 0.45, closed=True)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=R * 0.16,
                                         location=(c.x, c.y - thick * 0.5, c.z))
    ob = bpy.context.active_object
    ob.scale = (1, 0.6, 1)
    obj(P, ob, boss)
    return c, R


def spear(P, top, butt, col, head_len, depth=-0.06, shaft='wood', head='steel'):
    """a spear held upright: shaft from the butt row up to the head, a leaf blade on top"""
    a, b = at(P, butt, col, depth), at(P, top + head_len, col, depth)
    P.tube([a, b], shaft, 0.0085)
    t = at(P, top, col, depth)
    hl = t.z - b.z
    w = hl * 0.22
    V = [(t.x, t.y, t.z), (t.x - w, t.y, b.z + hl * 0.35), (t.x, t.y - w * 0.35, b.z + hl * 0.35),
         (t.x + w, t.y, b.z + hl * 0.35), (t.x, t.y + w * 0.35, b.z + hl * 0.35), (b.x, b.y, b.z)]
    F = [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 1), (5, 2, 1), (5, 3, 2), (5, 4, 3), (5, 1, 4)]
    P.add(bl.make('blade', V, F, [P.m(head)], sharp=30))
    P.tube([b, bl.Vector((b.x, b.y, b.z + 0.012))], 'gold', 0.012)


def wp(P):
    top = plinth(P)
    proxy(P, top)
    spear(P, 5, 150, 15, 30)
    shield(P, 78, 67, 26, -0.27)


def figure(P):
    top = plinth(P)
    proxy(P, top)


MODELS = {t: figure for t in 'kqbnrp'}
MODELS['wp'] = wp
