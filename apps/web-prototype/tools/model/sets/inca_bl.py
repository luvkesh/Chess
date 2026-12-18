"""Inca by the free method (README section 8): fitted white granite on the light side and dark
andesite on the dark, Inti's sun, Mama Quilla's moon and the tumi knife in gold, turquoise set in
gold. Every piece is masonry (fitted blocks, a gateway, steps) or a carved horse, so all are
TRELLIS's models of their design pictures (pics/inca), in the set's stone, gold and turquoise.
  /opt/bv/bin/python tools/model/bl.py inca_bl OUT.jpg k w"""
import os

import numpy as np

import bl
from sarsen_bl import vshade

PICS = os.environ.get('INC_PICS', '/tmp/claude-0/ref/inca')
TRIPO = os.environ.get('INC_TRELLIS', '/mnt/project-files/set-remodel/trellis/inca')   # <piece>/model.glb
TILT = 6.0
HEIGHTS = {'k': 1.65, 'q': 1.55, 'b': 1.45, 'n': 1.2, 'r': 1.0, 'p': 0.9}

_GRANITE = bl.mat((205, 210, 212), 0.6, coat=0.1)
_ANDESITE = bl.mat((66, 54, 42), 0.55, coat=0.15)
_GOLD = bl.mat((95, 205, 240), 0.25, 1.0)
_TURQ = bl.mat((170, 175, 60), 0.25, coat=0.6)
MATS = {'w': {'body': _GRANITE, 'gold': _GOLD, 'turq': _TURQ},
        'b': {'body': _ANDESITE, 'gold': _GOLD, 'turq': _TURQ}}
PALETTE = {s: {'gold': [(40, 150, 225), (25, 105, 190), (60, 170, 220), (90, 200, 245)],
               'turq': [(170, 175, 60), (140, 150, 50), (190, 190, 110)],
               'body': [(205, 210, 212), (150, 155, 158), (100, 100, 100)] if s == 'w' else
                       [(44, 42, 40), (70, 70, 66), (25, 25, 25)]} for s in 'wb'}


def turquoise(P, ob, hue=(150, 205), sat=0.12):
    """TRELLIS's blue-green stones (pale) set as turquoise"""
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
    hh, ss = hsv[:, 0] * 2, hsv[:, 1] / 255
    idx = np.empty(nf, np.int32)
    me.polygons.foreach_get('material_index', idx)
    tq = (hh >= hue[0]) & (hh <= hue[1]) & (ss >= max(sat, float(np.median(ss)) + 0.18)) & (idx == 0)
    me.materials.append(P.m('turq'))
    idx[tq] = len(me.materials) - 1
    me.polygons.foreach_set('material_index', idx)
    me.update()
    print(f'    turquoise {P.side}{P.t}: {tq.mean():.1%}', flush=True)


# yaw per piece (degrees, or 'auto': the best outline). TRELLIS faces most to the camera (0); the
# outline search turns the flat sun, moon and tumi away; the dark horse faces the other way
YAW = {'r': 'auto', 'bn': '90'}


def masonry(P):
    yaw = os.environ.get('INC_YAW', YAW.get(P.side + P.t, YAW.get(P.t, '0')))
    yaw = None if yaw == 'auto' else float(yaw)
    ob = P.tripo(turned=False, yaw=yaw, iters=2, soft=30 if P.t == 'n' else 8.0)
    P.vgild(ob, palette=None if P.t == 'n' else PALETTE[P.side], sat=float(os.environ.get('INC_SAT', '0.2')))
    turquoise(P, ob)
    vshade(P, ob, k=float(os.environ.get('INC_K', '2.0')), slot=0)


MODELS = {t: masonry for t in 'kqbnrp'}
