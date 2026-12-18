"""Finishing for figure sets made whole by TRELLIS (robots, astro): the sculpt keeps its own
colours as a glazed enamel, gold where it is golden turns to real metal, chrome where the
picture is plain grey metal, and the model is sealed for the game's voxel skin.
A set module sets PICS, TRIPO, HEIGHTS, MATS (with 'gold' and 'chrome') and calls
make_models(SAT, GAMMA) to get MODELS."""
import os

import numpy as np

from sets.army_bl import seal, vc_material


def paint(P, ob, sat=1.4, gamma=1.1, coat=0.8, rough=0.18, rounds=4, chrome=False):
    import bmesh
    import cv2
    me = ob.data
    ca = me.color_attributes.active_color or me.color_attributes[0]
    nf = len(me.polygons)
    n = len(ca.data)
    col = np.empty(n * 4, np.float32)
    ca.data.foreach_get('color_srgb', col)
    col = col.reshape(n, 4)[:, :3]
    li = np.empty(len(me.loops), np.int64)
    me.loops.foreach_get('vertex_index', li)
    if ca.domain == 'POINT':
        col = col[li]
    ls = np.empty(nf, np.int64)
    me.polygons.foreach_get('loop_start', ls)
    tot = np.empty(nf, np.int64)
    me.polygons.foreach_get('loop_total', tot)
    fc = (np.add.reduceat(col, ls, axis=0) / tot[:, None]).clip(0, 1)
    hsv = cv2.cvtColor((fc[None] * 255).astype(np.uint8), cv2.COLOR_RGB2HSV)[0].astype(np.float32)
    hh, ss, vv = hsv[:, 0] * 2, hsv[:, 1] / 255, hsv[:, 2] / 255
    med = float(np.median(ss))
    lab = np.zeros(nf, np.int64)
    gs = float(os.environ.get('GS', 0.12))
    # gold stands out from pale enamel by saturation; on a saturated (cobalt) body by hue alone
    need = med + gs if med < 0.3 else 0.3
    lab[(hh >= 25) & (hh <= 62) & (ss >= max(need, 0.22)) & (vv >= 0.35)] = 1
    if chrome:
        # mid-grey, colourless parts (joints, antennae, rims) are polished steel
        lab[(lab == 0) & (ss < 0.12) & (vv > 0.3) & (vv < 0.72)] = 2
        if P.side == 'b':
            # pale flecks on a black robot (TRELLIS's guesses at the far side) are steel too
            lab[(lab == 0) & (ss < 0.15) & (vv >= 0.72)] = 2
    bm = bmesh.new()
    bm.from_mesh(me)
    pairs = np.array([(e.link_faces[0].index, e.link_faces[1].index) for e in bm.edges
                      if len(e.link_faces) == 2], np.int64).reshape(-1, 2)
    bm.free()
    for _ in range(rounds):
        votes = np.zeros((nf, 3), np.float32)
        votes[np.arange(nf), lab] += 1.5
        np.add.at(votes, (pairs[:, 0], lab[pairs[:, 1]]), 1)
        np.add.at(votes, (pairs[:, 1], lab[pairs[:, 0]]), 1)
        lab = votes.argmax(1)
    me.materials.clear()
    me.materials.append(vc_material(P, ca.name, sat=sat, gamma=gamma, coat=coat, rough=rough))
    me.materials.append(P.m('gold'))
    me.materials.append(P.m('chrome'))
    me.polygons.foreach_set('material_index', lab.astype(np.int32))
    me.update()
    print(f'    paint {P.side}{P.t}: gold {(lab == 1).mean():.2f} chrome {(lab == 2).mean():.2f} (median sat {med:.2f})', flush=True)


def make_models(yaw=None, sat=None, gamma=None, chrome=None, front=180):
    """front: TRELLIS faces a front-view picture away from the camera at 0 deg, so every piece
    turns by this unless yaw names its own angle (None lets the outline search pick)"""
    yaw = yaw or {}

    def figure(P):
        y = os.environ.get('YAW') or yaw.get(P.side, {}).get(P.t, front)
        ob = P.tripo(turned=False, iters=int(os.environ.get('IT', 2)), soft=30,
                     yaw=float(y) if y is not None else None)
        seal(P, ob)
        paint(P, ob, sat=(sat or {}).get(P.side, 1.4), gamma=(gamma or {}).get(P.side, 1.1),
              chrome=(chrome or {}).get(P.side, False))
    return {t: figure for t in 'kqbnrp'}
