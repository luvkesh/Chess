"""The Royal Army in Blender (bl.py) from TRELLIS sculpts (trellis_cpu.py, free, on our CPU):
each figure (king, queen, foot soldier, the camel, horse and elephant with their riders) is
TRELLIS's model of the owner-approved picture, standing on a crisp lathed plinth, and painted with
the set's own materials where the picture shows them (ivory or black stone, gold, red, blue and
green enamel, lapis).
  /opt/bv/bin/python tools/model/bl.py army_bl OUT.jpg n w"""
import math
import os

import numpy as np

import bl

PICS = 'tools/model/pics/army-ref'
TRIPO = '/mnt/project-files/set-remodel/trellis/army'
HEIGHTS = {'k': 1.75, 'q': 1.62, 'b': 1.5, 'n': 1.42, 'r': 1.36, 'p': 1.06}
TILT = 4.0
SQUARE = 0.95     # game fit, as the live Royal Army (army_sculpt)

_IVORY = bl.mat((200, 222, 234), 0.22, coat=0.6)
_BLACK = bl.mat((24, 24, 28), 0.12, coat=0.8)
_GOLD = bl.mat((70, 175, 228), 0.2, 1.0)
_RED = bl.mat((30, 30, 150), 0.18, coat=0.9)
_BLUE = bl.mat((120, 60, 20), 0.15, coat=0.9)
_GREEN = bl.mat((60, 110, 30), 0.15, coat=0.9)
_SKIN = bl.mat((150, 190, 225), 0.35, coat=0.3)
MATS = {'w': {'body': _IVORY, 'gold': _GOLD, 'red': _RED, 'blue': _BLUE, 'green': _GREEN, 'skin': _SKIN, 'dark': _BLACK},
        'b': {'body': _BLACK, 'gold': _GOLD, 'red': _RED, 'blue': _BLUE, 'green': _GREEN, 'skin': _SKIN, 'dark': _BLACK}}
# what each colour looks like in the pictures (BGR)
PALETTE = {'w': {'body': [(200, 222, 234), (160, 190, 210), (225, 235, 240)],
                 'gold': [(40, 150, 215), (30, 110, 170), (90, 190, 235)],
                 'red': [(40, 40, 170), (30, 30, 120)], 'blue': [(140, 90, 40), (110, 70, 30)],
                 'green': [(60, 120, 40)], 'dark': [(40, 40, 50)]},
           'b': {'body': [(30, 30, 35), (55, 55, 60), (80, 80, 85)],
                 'gold': [(40, 150, 215), (30, 110, 170), (90, 190, 235)],
                 'blue': [(120, 50, 20), (160, 80, 30), (90, 40, 20)],
                 'red': [(40, 40, 170)], 'green': [(90, 130, 30)]}}
# where each plinth ends, as a share of the piece's height (measured on the masks)
PLINTH = {'w': {'k': 0.134, 'q': 0.177, 'b': 0.137, 'n': 0.195, 'r': 0.212, 'p': 0.189},
          'b': {'k': 0.146, 'q': 0.201, 'b': 0.156, 'n': 0.159, 'r': 0.223, 'p': 0.189}}
# the front of each sculpt (degrees): the outline search cannot tell a figure's front from its
# back, so these are its picks with the back turned to the front where it chose the back
YAW = {'w': {'k': 180, 'q': 196, 'p': 168},
       'b': {'k': 183, 'q': 176, 'p': 195}}     # the animals (b, n, r) are side views: the search finds them
BLOCK = {'r'}           # the elephant's plinth is a stepped block, not turned: TRELLIS keeps it


def vc_material(P, attr, sat=1.6, gamma=1.25, coat=0.6, rough=0.25):
    """the sculpt's own colours (TRELLIS paints them pale), richer and deeper, as glazed stone:
    the robes, saddle cloths and faces keep the picture's colours, softly shaded"""
    import bpy
    name = f'{P.side}.vc'
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    ca = nt.nodes.new('ShaderNodeVertexColor')
    ca.layer_name = attr
    hs = nt.nodes.new('ShaderNodeHueSaturation')
    hs.inputs['Saturation'].default_value = sat
    gm = nt.nodes.new('ShaderNodeGamma')
    gm.inputs['Gamma'].default_value = gamma
    nt.links.new(ca.outputs['Color'], hs.inputs['Color'])
    nt.links.new(hs.outputs['Color'], gm.inputs['Color'])
    nt.links.new(gm.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    return m


def paint(P, ob, rounds=4, gold_sat=0.1, col_sat=0.08):
    """each face of the sculpt takes one of the set's materials from TRELLIS's own colours (pale,
    but their hue holds on every side): gold where it is golden and clearly more saturated than
    the stone, enamel red, blue or green by hue, the rest the side's stone; neighbours vote so
    the edges stay clean. On the dark army, the dark stone (black) and lapis (blue) by value."""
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
    names = ['body', 'gold', 'red', 'blue', 'green']
    lab = np.zeros(nf, np.int64)
    gold = (hh >= 25) & (hh <= 65) & (ss >= med + gold_sat) & (vv >= 0.3)
    red = ((hh < 18) | (hh > 330)) & (ss >= med + col_sat)
    blue = (hh > 180) & (hh < 270) & (ss >= med + col_sat)
    green = (hh > 75) & (hh < 170) & (ss >= med + col_sat)
    lab[gold] = 1
    lab[red] = 2
    lab[blue] = 3
    lab[green] = 4
    if P.side == 'b':
        # the dark army is black and lapis: anything warm and bright on it is gold
        lab[(hh >= 18) & (hh <= 70) & (vv >= 0.45) & ~blue & ~green] = 1
    if P.side == 'w':
        # the ivory army's sculpt is too pale to tell gold from ivory: the picture says where its
        # gold and enamel are (the far side as the near one)
        pn, cls = P.pic.classes(PALETTE['w'])
        C = np.empty(nf * 3)
        me.polygons.foreach_get('center', C)
        C = C.reshape(nf, 3)
        yy = -np.abs(C[:, 1])
        c = np.round(np.asarray(P.pic.col(C[:, 0], yy)) * P.pic.f).astype(np.int64)
        r = np.round(np.asarray(P.pic.row(C[:, 2], yy)) * P.pic.f).astype(np.int64)
        ok = (r >= 0) & (r < cls.shape[0]) & (c >= 0) & (c < cls.shape[1])
        got = np.full(nf, -1, np.int64)
        got[ok] = cls[r[ok], c[ok]]
        lab[(got == pn.index('gold')) & (hh >= 22) & (hh <= 66) & (ss >= med + float(os.environ.get('GS', 0.0)))] = 1
    bm = bmesh.new()
    bm.from_mesh(me)
    pairs = np.array([(e.link_faces[0].index, e.link_faces[1].index) for e in bm.edges
                      if len(e.link_faces) == 2], np.int64).reshape(-1, 2)
    bm.free()
    k = len(names)
    for _ in range(rounds):
        votes = np.zeros((nf, k), np.float32)
        votes[np.arange(nf), lab] += 1.5
        np.add.at(votes, (pairs[:, 0], lab[pairs[:, 1]]), 1)
        np.add.at(votes, (pairs[:, 1], lab[pairs[:, 0]]), 1)
        lab = votes.argmax(1)
    me.materials.clear()
    if P.side == 'w':
        # gold is metal; every other face keeps the sculpt's own colour, glazed (the ivory army's
        # robes, saddle cloths and faces are many colours)
        me.materials.append(vc_material(P, ca.name))
        me.materials.append(P.m('gold'))
        me.polygons.foreach_set('material_index', (lab == 1).astype(np.int32))
    else:
        # the dark army: black stone, gold, lapis blue and enamel, each a material of its own
        for nm in names:
            me.materials.append(P.m(nm))
        # faces, beards and hands (pale in the sculpt) keep the sculpt's own colour
        me.materials.append(vc_material(P, ca.name, sat=1.3, gamma=1.0))
        # where the picture shows skin (faces, beards, hands), far side as near
        sk = {'skin': [(140, 160, 215), (120, 140, 190), (170, 185, 225)], 'other': [(30, 30, 35), (40, 150, 215), (30, 120, 190), (60, 170, 230), (20, 90, 150), (140, 70, 25), (210, 215, 225)]}
        pn, cls = P.pic.classes(sk)
        C = np.empty(nf * 3)
        me.polygons.foreach_get('center', C)
        C = C.reshape(nf, 3)
        front = C[:, 1] < 0
        c = np.round(np.asarray(P.pic.col(C[:, 0], C[:, 1])) * P.pic.f).astype(np.int64)
        r = np.round(np.asarray(P.pic.row(C[:, 2], C[:, 1])) * P.pic.f).astype(np.int64)
        ok = front & (r >= 0) & (r < cls.shape[0]) & (c >= 0) & (c < cls.shape[1])
        skin = np.zeros(nf, bool)
        skin[ok] = cls[r[ok], c[ok]] == 0
        idx = lab.copy()
        idx[skin & (vv > 0.4) & (C[:, 2] > 0.55 * C[:, 2].max())] = len(names)
        me.polygons.foreach_set('material_index', idx.astype(np.int32))
    me.update()
    share = {nm: round(float((lab == i).mean()), 2) for i, nm in enumerate(names)}
    print(f'    paint {P.side}{P.t}: {share} (median sat {med:.2f})', flush=True)


def seal(P, ob, rounds=4):
    """close the sculpt for the game's voxel skin: holes the kit could not fill (tangled rims)
    lose the faces round them and are filled again, until nothing is open (an open model comes
    out of the game export as flakes)"""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    nb = lambda: [e for e in bm.edges if e.is_boundary]
    start = len(nb())
    for _ in range(rounds):
        if not nb():
            break
        bad = {f for e in nb() for f in e.link_faces}
        bmesh.ops.delete(bm, geom=list(bad), context='FACES')
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        bmesh.ops.holes_fill(bm, edges=nb())
    left = len(nb())
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    if start:
        print(f'    seal {P.side}{P.t}: {start} open edges -> {left}', flush=True)


def figure(P):
    # the whole sculpt, carved plinth included (its relief medallions are the design's); the
    # warp kept gentle so the figure is not pulled out of shape
    yaw = os.environ.get('YAW') or YAW[P.side].get(P.t)
    ob = P.tripo(turned=False, iters=int(os.environ.get('IT', 2)), soft=30, yaw=float(yaw) if yaw is not None else None)
    seal(P, ob)
    paint(P, ob)


MODELS = {t: figure for t in 'kqbnrp'}
