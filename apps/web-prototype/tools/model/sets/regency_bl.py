"""Regency Gilt modelled in Blender (bl.py) to the owner's chosen design picture (picked 2026-11-26,
/mnt/project-files/set-remodel/designs/regency.jpg): glazed ivory porcelain and black lacquer,
polished gold, fluted columns, carved acanthus bands, open gold crowns. The cut-outs in
pics/regency-ref are cut from the 12 picked design pictures.
  /opt/bv/bin/python tools/model/bl.py regency_bl OUT.jpg q w"""
import math
import os

import numpy as np

import bl

PICS = 'tools/model/pics/regency-ref'
TILT = 8.0
STRAIGHTEN = True
HEIGHTS = {'k': 1.70, 'q': 1.50, 'b': 1.32, 'n': 1.15, 'r': 1.00, 'p': 0.78}   # game units (live Regency's heights)
TRIPO = '/mnt/project-files/set-remodel/trellis/regency'
DETAIL = 'tools/model/pics/regency-ref'       # the design pictures themselves (figure() needs them)

_IVORY = bl.mat((200, 220, 232), 0.18, coat=0.6)
_ONYX = bl.mat((7, 7, 8), 0.18, coat=0.8)
_GOLD = bl.mat((95, 196, 232), 0.18, 1.0)
MATS = {'w': {'body': _IVORY, 'gold': _GOLD, 'pearl': bl.mat((215, 232, 240), 0.25, coat=0.8)},
        'b': {'body': _ONYX, 'gold': _GOLD, 'pearl': bl.mat((95, 196, 232), 0.18, 1.0)}}
PALETTE = {'w': {'gold': [(40, 120, 200), (60, 160, 220), (20, 100, 175), (10, 70, 140), (80, 175, 230), (100, 185, 225), (130, 200, 235), (60, 130, 180)],
                 'body': [(173, 192, 202), (122, 141, 154), (213, 226, 233), (150, 165, 175), (100, 115, 125),
                          (190, 205, 215), (135, 160, 180), (110, 135, 160), (120, 150, 175), (140, 170, 195),
                          (90, 120, 150), (160, 185, 205), (70, 95, 120)]},
           'b': {'gold': [(15, 64, 103), (52, 151, 212), (5, 30, 60)],
                 'body': [(46, 47, 47), (25, 26, 26), (73, 74, 74), (200, 200, 200)]}}


# ------------------------------------------------------------------ helpers (this set only)
def recentre(P, lo=0.05, hi=0.75):
    """the axis from the middle rows (the design pictures' feet are not always under the body,
    and a broken plate under the bishop pulls the foot-based axis aside)"""
    pic = P.pic
    if hasattr(pic, 'lean'):
        return                      # already stood upright (STRAIGHTEN)
    H = pic.bot - pic.top
    cs = []
    for r in range(int(pic.bot - hi * H), int(pic.bot - lo * H)):
        c = np.nonzero(pic.mask[r])[0]
        if len(c):
            cs.append((c.min() + c.max()) / 2)
    pic.axis = float(np.median(cs))
    pic.hw = pic._halfwidths()
    for a in ('_hws', '_core'):
        if hasattr(pic, a):
            delattr(pic, a)


def fit(P, h0, h1, sigma=2.5, **kw):
    """P.fit smoothed: the picture's rows leave fine ripples on a turned body"""
    return soft(P.fit(h0, h1, **kw), sigma)


def soft(prof, sigma):
    """a profile smoothed along its height (bulbs and domes: no ripples from the picture's rows)"""
    from scipy.ndimage import gaussian_filter1d
    hs = np.array([h for h, _ in prof])
    rs = gaussian_filter1d(np.array([r for _, r in prof]), sigma, mode='nearest')
    rs[0], rs[-1] = prof[0][1], prof[-1][1]
    return list(zip(hs, rs))


def flutes(P, h0, h1, n, depth, body='body', mat='body', radius=None):
    """fluting: n rounded ridges up a column between h0 and h1 (between them the flutes read as
    channels)"""
    r = radius or depth
    for k in range(n):
        P.meridian(k * 2 * math.pi / n + math.pi / n, h0, h1, mat, r, body=body, proud=0.05)


def fret(P, h0, h1, r0, r1, n, half, mat='gold', wire=0.0055, phase=0.0, curl=0.03, tines=True, outline=None):
    """an open crown of n fretwork points: each a flame outline in round wire, its tip curling
    out, a centre tine inside, a gold rim round the foot"""
    out = []
    for k in range(n):
        phi0 = phase + k * 2 * math.pi / n
        def pt(v, s, inner=1.0):
            w = half * inner * (1 - v ** 1.5) * (1 + 0.35 * math.sin(math.pi * v))
            phi = phi0 + s * w
            R = r0 + (r1 - r0) * v + curl * v ** 3
            if outline is not None:
                R = max(bl.radius(outline, h0 + v * (h1 - h0)) - wire, 0.02)
            return (R * math.sin(phi), -R * math.cos(phi), h0 + v * (h1 - h0))
        vs = np.linspace(0, 1, 26)
        line = [pt(v, -1) for v in vs] + [pt(v, 1) for v in vs[::-1]]
        out.append(P.tube(line, mat, wire))
        if tines:
            out.append(P.tube([pt(v, 0) for v in np.linspace(0, 0.72, 14)], mat, wire * 0.8))
            for s in (-1, 1):
                out.append(P.tube([pt(v, s, 0.5) for v in np.linspace(0.05, 0.6, 12)], mat, wire * 0.6))
    return out


def drops(P, h, n, size, mat, body='body', phase=0.0):
    """pearls hanging below a bead"""
    for k in range(n):
        phi = phase + k * 2 * math.pi / n
        Pn, N, T, U = P.frame(h, phi, body)
        P.blob(Pn + N * size * 0.3, (T, N, U), (size * 0.8, size * 0.8, size), mat)


# ------------------------------------------------------------------ pieces
def queen(P):
    recentre(P)
    # the turned body up to the collar under the crown
    prof = fit(P, 0.0, 0.76)
    P.fluted_body(prof, [(0.016, 'gold'), (0.098, 'body'), (0.112, 'gold'), (0.172, 'body'), (0.19, 'gold'),
                   (0.452, 'body'), (0.462, 'gold'), (0.52, 'body'), (0.585, 'gold'), (0.70, 'body'), (1.0, 'gold')],
         [(0.198, 0.445, 20, 0.012), (0.592, 0.695, 14, 0.008)])
    # carving: acanthus lobes on the lower band and the capital, scrolls on the gold collar
    P.lobes(0.142, 10, 0.036, 0.016, 0.026)
    P.lobes(0.142, 10, 0.012, 0.014, 0.012, out=0.012)
    P.lobes(0.494, 10, 0.034, 0.014, 0.022)
    P.lobes(0.494, 10, 0.011, 0.012, 0.011, out=0.011)
    P.lobes(0.57, 10, 0.022, 0.012, 0.014, mat='gold', phase=math.pi / 10)
    drops(P, 0.088, 16, 0.012, 'pearl')
    P.ring(0.106, 0.01, mat='gold', out=0.004)
    # fluting on the column and the neck
    # the collar's rings
    P.ring(0.712, 0.012, mat='gold', out=0.003)
    P.ring(0.745, 0.01, mat='gold', out=0.003)
    # the crown (an ivory bud in open gold leaf points, the finial): TRELLIS's sculpt, gold where
    # the picture shows gold
    gold_top(P, 0.75)


def king(P):
    recentre(P)
    pal = PALETTE[P.side]
    prof = fit(P, 0.0, 0.765)
    P.fluted_body(prof, [(0.012, 'gold'), (0.08, 'body'), (0.172, 'body'), (0.19, 'gold'), (0.47, 'body'), (0.53, 'body'),
                   (0.548, 'gold'), (0.59, 'gold'), (0.72, 'body'), (1.0, 'gold')],
         [(0.195, 0.465, 20, 0.012)])
    # carving: scrolls and rosettes on the lower band, the capital's frieze, gold leaves at the neck
    P.lobes(0.13, 8, 0.04, 0.016, 0.034)
    P.lobes(0.13, 8, 0.013, 0.014, 0.013, out=0.012, phase=0.0)
    P.lobes(0.5, 12, 0.03, 0.012, 0.016)
    P.lobes(0.57, 6, 0.02, 0.014, 0.02, mat='gold', phase=math.pi / 6)
    P.ring(0.185, 0.012, mat='gold', out=0.003)
    P.relief(pal, 'gold', (0.6, 0.7, -0.06, 0.06), 'gold', depth=0.006, repeat=2)
    # the crown band with its pearls
    for k in range(24):
        Pn, N, T, U = P.frame(0.74, k * math.pi / 12)
        P.blob(Pn + N * 0.004, (T, N, U), (0.007, 0.007, 0.007), 'gold')
    # the crown, cross and orb: TRELLIS's sculpt of the picture (open arches, points), all gold
    gold_top(P, 0.745)


def bishop(P):
    if P.side == 'b':
        # the dark bishop's carved gold pedestal and ribbed mitre: TRELLIS's sculpt on a lathed foot
        recentre(P)
        foot = fit(P, 0.0, 0.06)
        P.lathe(foot, P.gold_rows(0.0, 0.06))
        ob = P.tripo(cut=0.045, turned=True, iters=2, soft=30)
        P.vgild(ob, palette=PALETTE['b'], sat=0.3, rounds=6)
        return
    _bishop(P)


def _bishop(P):
    recentre(P)
    pal = PALETTE[P.side]
    prof = fit(P, 0.0, 0.88)
    prof = [(h, r) for h, r in prof if h < 0.55] + soft([(h, r) for h, r in prof if h >= 0.55], 6)
    P.fluted_body(prof, [(0.03, 'gold'), (0.175, 'body'), (0.19, 'gold'), (0.45, 'body'), (0.53, 'body'), (0.545, 'gold'),
                   (0.85, 'body'), (1.0, 'gold')], [])
    for k in range(8):
        phi = k * math.pi / 4
        P.leaf(0.2, 0.42, phi, 0.035, depth=0.007)
        P.leaf(0.2, 0.33, phi + math.pi / 8, 0.022, depth=0.005)
    for k in range(4):
        phi = k * math.pi / 2
        P.leaf(0.6, 0.8, phi, 0.022, depth=0.006)
        P.leaf(0.56, 0.66, phi, 0.03, depth=0.005)
        for sgn in (-1, 1):
            P.scroll(0.72, phi + sgn * 0.17, 0.018, flip=sgn)
    # swags round the mitre's foot
    for k in range(8):
        a = k * math.pi / 4
        P.tube([P.surf(0.6 - 0.025 * math.sin(math.pi * t), a + t * math.pi / 4, 0.002, body='body') for t in np.linspace(0, 1, 20)],
               'gold', 0.004)
    P.lobes(0.49, 10, 0.03, 0.014, 0.03)
    # gores down the mitre
    for k in range(12):
        P.meridian(k * math.pi / 6 + math.pi / 12, 0.56, 0.84, 'body', 0.005)
    P.lathe([(0.875, 0.0)] + P.fit(0.88, 1.0, core=True), [(0.9, 'gold'), (1.0, 'gold')], name='finial')


def pawn(P):
    recentre(P)
    pal = PALETTE[P.side]
    prof = fit(P, 0.0, 0.70)
    P.fluted_body(prof, [(0.03, 'gold'), (0.505, 'body'), (0.52, 'gold'), (0.575, 'body'), (0.59, 'gold'), (0.68, 'body'),
                   (1.0, 'gold')], [(0.595, 0.675, 16, 0.009)])
    # gores at the foot of the bulb, gold scrolls round its shoulder
    for k in range(14):
        P.meridian(k * math.pi / 7, 0.2, 0.36, 'body', 0.006)
    for k in range(8):
        phi = k * math.pi / 4
        P.scroll(0.44, phi - 0.12, 0.028, wire=0.005, flip=1)
        P.scroll(0.44, phi + 0.12, 0.028, wire=0.005, flip=-1)
        P.leaf(0.4, 0.49, phi + math.pi / 8, 0.02, depth=0.006)
    P.lobes(0.145, 16, 0.012, 0.006, 0.008)
    tr = P.trace(0.70, 1.0)
    R = max(r for _, r in tr)
    c = 1.0 - R
    ball = [(c - R * math.cos(a), R * math.sin(a)) for a in np.linspace(0, math.pi, 60)]
    ball = [(max(h, 0.685), r) for h, r in ball if h >= 0.685 or r < 0.06]
    ball = [(0.685, 0.0)] + [p for p in ball if p[0] > 0.685] if ball[0][0] > 0.685 else ball
    P.lathe(ball, [(1.0, 'body')], name='ball')
    for phi in (0.0, math.pi):
        P.gem(0.85, phi, 0.045, 0.075, 'body', body='ball', bezel='gold', rise=0.12, rim=0.25)
        P.leaf(0.815, 0.885, phi, 0.014, body='ball', depth=0.005)


def rook(P):
    """the carved tower (dripping acanthus, arched panels, battlements) is TRELLIS's sculpt of the
    picture on a crisp lathed foot, in the set's ivory or onyx with the picture's gold"""
    recentre(P)
    foot = fit(P, 0.0, 0.065)
    P.lathe(foot, P.gold_rows(0.0, 0.065))
    ob = P.tripo(cut=0.05, turned=True, iters=2, soft=30)
    P.vgild(ob, sat=0.35)            # stone from TRELLIS's colours (its gold is too coarse here)
    # the picture's fine gold filigree as raised wire laid onto the sculpt
    P.wire(P.lines(PALETTE[P.side], 'gold', (0.07, 0.8, -0.3, 0.3), min_px=14), 'gold', 0.004, onto='tripo', repeat=2)


def knight(P):
    if P.side == 'b':                                   # TRELLIS seed 3 (25 steps): its colours alone gild it
        steed(P, 0.2, None, sat=0.3, yaw=0.0)
    else:
        steed(P, 0.2, PALETTE['w'])


MODELS = {'k': king, 'q': queen, 'n': knight, 'b': bishop, 'r': rook, 'p': pawn}


def gold_mask(pic, c_min=35.0, hue=(40, 85), min_area=0.0015):
    """the picture's gold on a figure (navy_bl._gold with this set's chroma and hue range):
    strongly coloured gold pixels in parts big enough to be a part, specks left out"""
    import cv2
    L = pic.lab()
    a, b = L[..., 1] - 128.0, L[..., 2] - 128.0
    h = np.degrees(np.arctan2(b, a))
    m = ((np.hypot(a, b) > c_min) & (h > hue[0]) & (h < hue[1]) & (pic.dmask > 0)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    m = cv2.medianBlur(m * 255, 7) // 255          # whole parts (mane, collar), not speckle
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    keep = np.zeros(n, bool)
    keep[1:] = st[1:, cv2.CC_STAT_AREA] >= min_area * m.size
    return keep[lab].astype(np.uint8)


def horse(P, cut, smooth=10, c_min=35.0, hue=(40, 85)):
    """a knight: the turned foot up to `cut` (its gold bands read from the picture), the horse
    above it carved by the kit's figure() from the free model's shape of the design picture and
    warped onto its outline, gold where the picture's mane, bridle and collar are gold
    (c_min=None: no gold, e.g. a wooden set)"""
    recentre(P)
    foot = fit(P, 0.0, cut + 0.02)
    P.lathe(foot, P.gold_rows(0.0, cut + 0.02) if c_min else [(foot[-1][0], 'body')])
    P.figure(cut=cut, gold=gold_mask(P.pic, c_min, hue) if c_min else None, smooth=smooth)


def steed(P, cut, palette=None, sat=0.2, plinth=None, yaw=None, hue=(22, 68), gold_above=None):
    """a knight by the free method (README section 8): the turned plinth lathed up to `cut`
    (its gold bands read from the picture, or all `plinth` material), and TRELLIS's sculpted
    horse standing on it, sunk 1.5 mm into the plinth, warped gently to the outline, given the
    set's own stone and gold (sat=1: no gold, e.g. a wooden set)"""
    recentre(P)
    foot = fit(P, 0.0, cut + 0.015)
    P.lathe(foot, [(foot[-1][0], plinth)] if plinth else P.gold_rows(0.0, cut + 0.015))
    ob = P.tripo(cut=cut, turned=False, iters=2, soft=30, yaw=yaw)
    if sat < 1.0:
        P.vgild(ob, palette=palette, sat=sat, hue=hue)
    else:                                       # no gold in this set: all the set's body
        ob.data.materials.clear()
        ob.data.materials.append(P.m(plinth or 'body'))
        for f in ob.data.polygons:
            f.material_index = 0
    if gold_above is not None:                  # a crown on a figure: all gold above that height
        mats = list(ob.data.materials)
        g = P.m('gold')
        if g.name not in [m.name for m in mats]:
            ob.data.materials.append(g)
            mats.append(g)
        gi = [m.name for m in mats].index(g.name)
        mw = ob.matrix_world
        for f in ob.data.polygons:
            if (mw @ f.center).z > gold_above:
                f.material_index = gi
    return ob


def gold_top(P, cut, name='crown'):
    """a crown (and whatever stands on it) from TRELLIS above `cut`, all in the set's gold: the
    lathed body below is sunk 1.5 mm into it"""
    ob = P.tripo(cut=cut, turned=True, iters=2, soft=30, name=name)
    ob.data.materials.clear()
    ob.data.materials.append(P.m('gold'))
    for f in ob.data.polygons:
        f.material_index = 0
    return ob


def vpaint(P, ob, palette, cls, mat, opening=3, zmax=None):
    """after vgild: the faces of a TRELLIS model whose middle the picture shows in colour class
    `cls` (a key of palette, e.g. 'blue' enamel or sapphires) take material `mat`, the far side as
    the near one (as vgild's palette pass)"""
    import cv2
    me = ob.data
    nf = len(me.polygons)
    names, cl = P.pic.classes(palette)
    pg = cv2.morphologyEx((cl == names.index(cls)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((opening, opening), np.uint8))
    C = np.empty(nf * 3)
    me.polygons.foreach_get('center', C)
    C = C.reshape(nf, 3)
    yy = -np.abs(C[:, 1])
    c = np.round(np.asarray(P.pic.col(C[:, 0], yy)) * P.pic.f).astype(np.int64)
    r = np.round(np.asarray(P.pic.row(C[:, 2], yy)) * P.pic.f).astype(np.int64)
    ok = (r >= 0) & (r < pg.shape[0]) & (c >= 0) & (c < pg.shape[1])
    hit = np.zeros(nf, bool)
    hit[ok] = pg[r[ok], c[ok]] > 0
    if zmax is not None:                        # only below this height (a smooth body, not a crown)
        hit &= np.array([(ob.matrix_world @ f.center).z < zmax for f in me.polygons])
    m = P.m(mat)
    if m.name not in [x.name for x in me.materials]:
        me.materials.append(m)
    mi = [x.name for x in me.materials].index(m.name)
    idx = np.empty(nf, np.int32)
    me.polygons.foreach_get('material_index', idx)
    idx[hit] = mi
    me.polygons.foreach_set('material_index', idx)
    me.update()
    return float(hit.mean()) if nf else 0.0
