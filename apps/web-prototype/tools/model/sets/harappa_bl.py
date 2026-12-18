"""Harappa by the free method (README section 8): Indus Valley terracotta, buff on the light side,
red on the dark, painted in black and red slip. The priest-king, the dancing-girl queen, the
bishop's seal pillar (its unicorn painted on every face) and the toy-cart horse are TRELLIS's
models of their design pictures (pics/harappa), given the set's clay and paint; the rook (a
brick citadel tower) and the pawn (a ball on a drum) are turned in Blender.
  /opt/bv/bin/python tools/model/bl.py harappa_bl OUT.jpg k w"""
import math
import os

import numpy as np

import bl

PICS = os.environ.get('HAR_PICS', '/tmp/claude-0/ref/harappa')
TRIPO = os.environ.get('HAR_TRELLIS', '/mnt/project-files/set-remodel/trellis/harappa')   # <piece>/model.glb
TILT = 6.0
HEIGHTS = {'k': 1.69, 'q': 1.56, 'b': 1.45, 'n': 1.2, 'r': 1.0, 'p': 0.9}

_BUFF = bl.mat((100, 170, 214), 0.7, coat=0.05,
               veins={'colour': (95, 140, 180), 'scale': 0.12, 'width': 0.03, 'amount': 0.25, 'warp': 0.8})          # fired buff clay, matte
_RED = bl.mat((36, 58, 136), 0.6, coat=0.1)           # red slip terracotta
_INK = bl.mat((28, 30, 36), 0.6)                         # black slip paint
_BROWN = bl.mat((52, 82, 122), 0.65)                     # the pawn ball's burnt band
MATS = {'w': {'body': _BUFF, 'ink': _INK, 'red': _RED, 'gold': _RED, 'brown': _BROWN},
        'b': {'body': _RED, 'ink': _INK, 'red': _RED, 'gold': _INK, 'brown': bl.mat((30, 45, 90), 0.6)}}
PALETTE = {'w': {'body': [(126, 177, 214), (150, 200, 232), (100, 150, 190), (80, 120, 160)],
                 'ink': [(30, 30, 35), (50, 50, 60)],
                 'red': [(60, 80, 180), (50, 70, 150)]},
           'b': {'body': [(62, 96, 188), (80, 120, 210), (45, 70, 150), (35, 55, 120)],
                 'ink': [(30, 30, 35), (50, 50, 60)],
                 'red': [(62, 96, 188)]}}
INK = {'n': 0.75}        # the darkness (share of the median face) that reads as black slip: the horses' grey manes
YAW = {'k': 180, 'q': 180, 'b': 'auto', 'n': 'auto'}


def paint(P, ob, ink=0.55, red=0.12, pic=True):
    """TRELLIS's pale colours read as the set's clay and slips: a face is black slip where it is
    much darker than the median face, red slip (light side only) where it is clearly redder"""
    import cv2
    me = ob.data
    ca = me.color_attributes.active_color or me.color_attributes[0]
    n, nf = len(ca.data), len(me.polygons)
    col = np.empty(n * 4, np.float32)
    ca.data.foreach_get('color_srgb', col)
    col = col.reshape(n, 4)[:, :3]
    li = np.empty(len(me.loops), np.int64)
    me.loops.foreach_get('vertex_index', li)
    if ca.domain == 'POINT':
        col = col[li]
    ls, tot = np.empty(nf, np.int64), np.empty(nf, np.int64)
    me.polygons.foreach_get('loop_start', ls)
    me.polygons.foreach_get('loop_total', tot)
    fc = (np.add.reduceat(col, ls, axis=0) / tot[:, None]).clip(0, 1)
    hsv = cv2.cvtColor((fc[None] * 255).astype(np.uint8), cv2.COLOR_RGB2HSV)[0].astype(np.float32)
    hh, ss, vv = hsv[:, 0] * 2, hsv[:, 1] / 255, hsv[:, 2] / 255
    idx = np.zeros(nf, np.int32)
    idx[vv < ink * np.median(vv)] = 1
    if P.side == 'w':
        reddish = ((hh < 18) | (hh > 340)) & (ss > np.median(ss) + red) & (idx == 0)
        idx[reddish] = 2
    if pic:
        # the picture's own slip painting laid on from its camera (the far side as the near one),
        # as vgild lays gold: TRELLIS paints the unicorn and the bands pale and blurred
        names, cls = P.pic.classes(PALETTE[P.side])
        C = np.empty(nf * 3)
        me.polygons.foreach_get('center', C)
        C = C.reshape(nf, 3)
        yy = -np.abs(C[:, 1])
        c = np.round(np.asarray(P.pic.col(C[:, 0], yy)) * P.pic.f).astype(np.int64)
        r = np.round(np.asarray(P.pic.row(C[:, 2], yy)) * P.pic.f).astype(np.int64)
        ok = (r >= 0) & (r < cls.shape[0]) & (c >= 0) & (c < cls.shape[1])
        for k, m in ((1, 'ink'), (2, 'red')):
            if m in names and (P.side == 'w' or m == 'ink'):
                cm = cv2.morphologyEx((cls == names.index(m)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
                hit = np.zeros(nf, bool)
                hit[ok] = cm[r[ok], c[ok]] > 0
                idx[hit] = k
    me.materials.clear()
    for m in ('body', 'ink', 'red'):
        me.materials.append(P.m(m))
    me.polygons.foreach_set('material_index', idx)
    me.update()
    print(f'    paint {P.side}{P.t}: ink {np.mean(idx == 1):.0%}, red {np.mean(idx == 2):.0%}', flush=True)


# a piece made from the other side's model (the same design): this side's TRELLIS model leaks
# into flakes in the game skin whatever the seed
SHAPE = {'bk': 'w-k'}


def figure(P):
    shape = SHAPE.get(P.side + P.t)
    path = os.path.join(TRIPO, shape, 'model.glb') if shape else None
    yaw = os.environ.get('HAR_YAW', YAW[P.t])
    yaw = None if yaw in (None, 'auto') else float(yaw)
    ob = P.tripo(path=path, turned=False, yaw=yaw, iters=int(os.environ.get('HAR_ITERS', '2')), soft=30)
    paint(P, ob, ink=float(os.environ.get('HAR_INK', INK.get(P.t, 0.62))), pic=os.environ.get('HAR_PIC', '1' if P.t == 'b' else '0') == '1')   # picture painting: the seal pillar only (on figures it lays shadows as ink)


def rook(P):
    """the citadel tower: a broad flared foot, the brick drum with its black bands, the
    crenellated top (five merlons seen across the front)"""
    import olympian_bl as ol
    top = 0.86
    # the black slip lines round the drum, at the picture's heights (bands.py)
    P.lathe(P.fit(0.0, top, tol=3), [(0.268, 'body'), (0.287, 'ink'), (0.442, 'body'), (0.462, 'ink'),
                                       (0.693, 'body'), (0.708, 'ink'), (1.0, 'body')], name='body')
    for k in range(10):
        ol.block(P, k * 2 * math.pi / 10 + math.pi / 10, P.r(top - 0.01) - 0.06, P.r(top - 0.01) + 0.004,
                 0.045, top - 0.015, 1.0, mat='body', bevel=0.006, name='merlon')


def pawn(P):
    """a ball on a drum on a flared foot"""
    P.lathe(P.fit(0.0, 1.0, tol=3), [(0.474, 'body'), (0.492, 'ink'), (0.652, 'body'), (0.774, 'brown'), (1.0, 'body')])


MODELS = {'k': figure, 'q': figure, 'b': figure, 'n': figure, 'r': rook, 'p': pawn}
