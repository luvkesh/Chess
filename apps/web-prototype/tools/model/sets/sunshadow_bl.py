"""Sun Kingdom and Shadow Legion in Blender (bl.py, README sections 7 and 8), to the original
designs the owner approved on 2026-12-10 (pics/sunshadow; no franchise likeness).

Every piece is a figure: the figure from TRELLIS (trellis_cpu.py on
set-remodel/tripo-inputs/sunshadow) standing on a plinth lathed in Blender. The models are
painted in several colours, so the model's faces are sorted into the set's materials by their
vertex colour (paint() below), not only body and gold.
  /opt/bv/bin/python tools/model/bl.py sunshadow_bl OUT.jpg kqbnrp w"""
import math

import cv2
import numpy as np

import bl

PICS = 'tools/model/pics/sunshadow-ref'
TRIPO = '/mnt/project-files/set-remodel/trellis/sunshadow'
TILT = 4.0
SET = 'sunshadow'
HEIGHTS = {'w': {'k': 1.75, 'q': 1.66, 'b': 1.6, 'n': 1.4, 'r': 1.45, 'p': 1.1},
           'b': {'k': 1.75, 'q': 1.66, 'b': 1.6, 'n': 1.3, 'r': 1.45, 'p': 1.1}}

_GOLD = bl.mat((60, 175, 230), 0.22, 1.0)
# colours BGR; each material also names how it shows in the pictures (REF, BGR) for sorting
MATS = {'w': {'gold': _GOLD, 'cream': bl.mat((200, 228, 242), 0.35, coat=0.5),
              'blue': bl.mat((170, 70, 30), 0.3, coat=0.6), 'red': bl.mat((40, 40, 170), 0.35, coat=0.5),
              'pink': bl.mat((190, 175, 235), 0.35, coat=0.5), 'skin': bl.mat((165, 195, 235), 0.45),
              'white': bl.mat((235, 238, 240), 0.4), 'hair': bl.mat((40, 80, 160), 0.5),
              'stone': bl.mat((200, 210, 215), 0.6), 'body': bl.mat((200, 228, 242), 0.35, coat=0.5)},
        'b': {'gold': _GOLD, 'purple': bl.mat((85, 36, 58), 0.3, coat=0.6),
              'violet': bl.mat((200, 90, 140), 0.3, coat=0.5), 'black': bl.mat((25, 22, 25), 0.3, coat=0.6),
              'yellow': bl.mat((30, 200, 240), 0.3, coat=0.5), 'red': bl.mat((30, 30, 190), 0.3, coat=0.5),
              'body': bl.mat((85, 36, 58), 0.3, coat=0.6)}}
REF = {'w': {'gold': [(57, 94, 131), (81, 123, 160), (37, 66, 100), (60, 150, 210)], 'cream': [(205, 226, 236), (180, 208, 225)],
             'blue': [(170, 80, 40), (102, 54, 24), (210, 130, 80)], 'red': [(29, 33, 128), (18, 26, 73), (40, 40, 160)],
             'pink': [(190, 175, 230)], 'skin': [(150, 180, 225), (120, 150, 200), (122, 154, 180), (100, 130, 170)],
             'white': [(230, 232, 235), (205, 208, 212)], 'hair': [(40, 80, 160), (30, 60, 120)],
             'stone': [(195, 205, 210), (170, 180, 185), (140, 150, 158), (115, 122, 130)]},
       'b': {'gold': [(50, 96, 133), (28, 60, 92), (75, 137, 175), (117, 181, 212), (171, 222, 241), (63, 110, 143), (26, 168, 219)],
             'purple': [(42, 31, 44), (87, 54, 72), (131, 79, 105), (61, 30, 39), (95, 47, 60), (74, 32, 50), (108, 67, 84)],
             'violet': [(177, 127, 153), (191, 123, 141), (221, 152, 180), (173, 99, 126), (167, 79, 114)],
             'black': [(11, 8, 12), (26, 14, 18), (18, 11, 17)],
             'yellow': [(61, 202, 242), (139, 221, 246), (44, 126, 173)], 'red': [(30, 30, 190), (40, 40, 140)]}}
# which materials each piece uses (others never chosen), and its plinth's top (heights)
USE = {'wk': 'gold cream blue red white skin', 'wq': 'gold cream blue pink skin hair',
       'wb': 'gold cream blue white skin', 'wn': 'gold blue cream', 'wr': 'gold blue stone',
       'wp': 'gold cream blue skin white', 'bk': 'gold purple black red', 'bq': 'gold purple black violet',
       'bb': 'gold purple yellow black', 'bn': 'gold purple black', 'br': 'gold black violet',
       'bp': 'gold purple black violet'}
PLINTH_MATS = {'w': 'gold cream', 'b': 'gold black purple', 'wn': 'gold blue', 'wr': 'stone', 'bb': 'gold yellow'}
PLINTH = {'wk': 0.13, 'wq': 0.12, 'wb': 0.13, 'wn': 0.23, 'wr': 0.09, 'wp': 0.13,
          'bk': 0.13, 'bq': 0.12, 'bb': 0.13, 'bn': 0.19, 'br': 0.12, 'bp': 0.13}


def _lab(bgr):
    return cv2.cvtColor(np.array([[bgr]], np.uint8), cv2.COLOR_BGR2LAB)[0, 0].astype(np.float32)


def plinth(P):
    """the plinth turned from the picture's outline, each height band in the colour the picture
    shows there down the middle"""
    top = PLINTH[P.side + P.t]
    names = PLINTH_MATS.get(P.side + P.t, PLINTH_MATS[P.side]).split()
    pal = {n: REF[P.side][n] for n in names}
    cls_names, C = P.pic.classes(pal)
    spans, last = [], None
    for h in np.arange(0.0, top + 1e-6, 0.005):
        r = int(P.pic.row(h, -P.pic.width(h) * 0.9))
        c0, c1 = int(P.pic.col(-0.06)), int(P.pic.col(0.06))
        r = min(max(r, 0), C.shape[0] - 1)
        v = C[r, c0:c1]
        v = v[v >= 0]
        n = cls_names[np.bincount(v).argmax()] if len(v) else (last or names[0])
        if n != last and last is not None:
            spans.append((float(h), last))
        last = n
    spans.append((1.0, last))
    P.lathe(P.fit(0.0, top), spans, name='plinth')
    return top


def paint(P, ob):
    """the model's faces sorted into the piece's materials by vertex colour: TRELLIS's colours are
    pale, so their chroma is first stretched to the picture's (median to median), then each face
    takes the nearest material's picture colour (hue and chroma mostly, lightness a quarter);
    a vote among neighbours cleans the edges"""
    me = ob.data
    names = USE[P.side + P.t].split()
    ca = me.color_attributes.active_color or me.color_attributes[0]
    n = len(ca.data)
    col = np.empty(n * 4, np.float32)
    ca.data.foreach_get('color_srgb', col)
    col = col.reshape(n, 4)[:, :3]
    li = np.empty(len(me.loops), np.int64)
    me.loops.foreach_get('vertex_index', li)
    if ca.domain == 'POINT':
        col = col[li]
    nf = len(me.polygons)
    ls = np.empty(nf, np.int64)
    me.polygons.foreach_get('loop_start', ls)
    lt = np.empty(nf, np.int64)
    me.polygons.foreach_get('loop_total', lt)
    fc = np.add.reduceat(col, ls) / lt[:, None]
    bgr = np.clip(fc[:, ::-1] * 255, 0, 255).astype(np.uint8)[None]
    L = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)[0].astype(np.float32)
    # stretch the model's chroma to the picture's
    crop = P.pic.crop[P.pic.mask > 0]
    pl = cv2.cvtColor(crop[None], cv2.COLOR_BGR2LAB)[0].astype(np.float32)
    ch_m = np.median(np.hypot(L[:, 1] - 128, L[:, 2] - 128)) + 1e-3
    ch_p = np.median(np.hypot(pl[:, 1] - 128, pl[:, 2] - 128))
    k = max(1.0, ch_p / ch_m)
    L[:, 1:] = 128 + (L[:, 1:] - 128) * k
    lm, lp = np.median(L[:, 0]), np.median(pl[:, 0])
    L[:, 0] = L[:, 0] - lm + lp
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    nb = [[g.index for e in f.edges for g in e.link_faces if g.index != f.index] for f in bm.faces]
    bm.free()
    # TRELLIS colours are speckled: average each face with its neighbours first
    flat = np.concatenate([np.array(ns + [i], np.int64) for i, ns in enumerate(nb)])
    own = np.repeat(np.arange(nf), [len(ns) + 1 for ns in nb])
    cnt = np.bincount(own, minlength=nf)[:, None]
    for _ in range(3):
        acc = np.zeros_like(L)
        np.add.at(acc, own, L[flat])
        L = acc / cnt
    d = []
    for nme in names:
        P_ = np.stack([_lab(c) for c in REF[P.side][nme]])
        d.append(np.min(((L[:, None, 1:] - P_[None, :, 1:]) ** 2).sum(-1) + 0.25 * (L[:, None, 0] - P_[None, :, 0]) ** 2, 1))
    lab = np.argmin(np.stack(d, 1), 1)
    # faces the picture's camera sees take the picture's own colour class there
    cn, C = P.pic.classes({n: REF[P.side][n] for n in names})
    cen = np.empty(nf * 3, np.float32)
    me.polygons.foreach_get('center', cen)
    cen = cen.reshape(nf, 3)
    M = np.array(ob.matrix_world)
    cen = cen @ M[:3, :3].T + M[:3, 3]
    nor = np.empty(nf * 3, np.float32)
    me.polygons.foreach_get('normal', nor)
    nor = nor.reshape(nf, 3) @ np.linalg.inv(M[:3, :3])
    nor /= np.linalg.norm(nor, axis=1, keepdims=True) + 1e-9
    rows = np.asarray(P.pic.row(cen[:, 2], cen[:, 1]), float).round().astype(int)
    cols = np.asarray(P.pic.col(cen[:, 0]), float).round().astype(int)
    ok = (nor[:, 1] < -0.15) & (rows >= 0) & (rows < C.shape[0]) & (cols >= 0) & (cols < C.shape[1])
    pc = np.full(nf, -1)
    pc[ok] = C[rows[ok], cols[ok]]
    hit = pc >= 0
    lab[hit] = np.array([names.index(cn[c]) for c in pc[hit]])
    # neighbours' vote (faces sharing an edge)
    for _ in range(4):
        new = lab.copy()
        for i, ns in enumerate(nb):
            if ns:
                v = np.bincount(lab[ns], minlength=len(names))
                if v.max() > len(ns) / 2:
                    new[i] = v.argmax()
        lab = new
    me.materials.clear()
    for nme in names:
        me.materials.append(P.m(nme))
    me.polygons.foreach_set('material_index', lab.astype(np.int32))
    return {nme: float((lab == i).mean()) for i, nme in enumerate(names)}


def figure(P):
    top = plinth(P)
    ob = P.tripo(cut=top - 0.015, turned=False, iters=2, soft=30)
    paint(P, ob)


MODELS = {t: figure for t in 'kqbnrp'}
