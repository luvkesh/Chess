"""Royal Ivory & Sapphire modelled in Blender (bl.py) to the owner's lineup picture (b781657f):
ivory porcelain and lapis enamel, polished gold, sapphires. Cut-outs in pics/sapphire-ref are cut
from that picture itself.
  /opt/bv/bin/python tools/model/bl.py sapphire_bl OUT.jpg q w"""
import math

import bpy

import bl

PICS = 'tools/model/pics/sapphire-ref'
TILT = 4.0
STRAIGHTEN = True

_IVORY = bl.mat((178, 206, 234), 0.12, coat=0.7,
                veins={'colour': (120, 170, 215), 'scale': 0.25, 'width': 0.01, 'amount': 0.45, 'warp': 0.35})
_LAPIS = bl.mat((48, 20, 9), 0.12, coat=0.6,
                veins={'colour': (50, 115, 175), 'scale': 0.25, 'width': 0.005, 'amount': 0.08, 'warp': 0.35})
_GOLD = bl.mat((70, 170, 240), 0.2, 1.0)
_ENAMEL = bl.mat((84, 28, 8), 0.2, coat=0.7)
MATS = {'w': {'body': _IVORY, 'gold': _GOLD, 'gem': bl.gem((150, 40, 10)), 'enamel': _ENAMEL, 'cross': _IVORY, 'panel': _IVORY},
        'b': {'body': _LAPIS, 'gold': _GOLD, 'gem': bl.gem((170, 60, 20)), 'enamel': _ENAMEL, 'cross': _IVORY,
              'panel': bl.mat((48, 20, 9), 0.32, coat=0.25)}}
PALETTE = {'w': {'gold': [(63, 120, 184), (34, 83, 146), (20, 50, 94), (90, 160, 225), (40, 100, 170)],
                 'body': [(147, 178, 215), (181, 206, 233), (224, 238, 249)],
                 'enamel': [(110, 45, 20), (150, 80, 40), (70, 30, 15)], 'dark': [(21, 19, 25)]},
           'b': {'gold': [(35, 67, 118), (59, 123, 194), (145, 185, 222)],
                 'body': [(60, 34, 26), (103, 66, 51), (138, 120, 131)],
                 'enamel': [(110, 45, 20)], 'dark': [(17, 15, 23)]}}


def tiles(P, h0, h1, n, share, body='body', mat='gold', depth=0.005, phase=None):
    """n square plates standing proud round a band from h0 to h1, each `share` of its pitch wide,
    curved with the part (the enamel foot's gold tiles); the first between front and side"""
    pitch = 2 * math.pi / n
    ph = pitch / 2 if phase is None else phase
    for k in range(n):
        c = ph + k * pitch
        us, vs = 9, 5
        V, F = [], []
        for i in range(us + 1):
            for j in range(vs + 1):
                phi = c + (i / us - 0.5) * share * pitch
                h = h0 + (h1 - h0) * j / vs
                p = P.frame(h, phi, body, out=0.0005)[0]
                V.append(tuple(p))
        for i in range(us):
            for j in range(vs):
                a = i * (vs + 1) + j
                F.append((a, a + vs + 1, a + vs + 2, a + 1))
        ob = bl.make('tile', V, F, [P.m(mat)], outward=False)
        so = ob.modifiers.new('s', 'SOLIDIFY'); so.thickness = depth; so.offset = 1.0
        bv = ob.modifiers.new('b', 'BEVEL'); bv.width = depth * 0.4; bv.segments = 2
        P.add(ob)


def plate(P, poly, mat, depth=0.006, body='body', back=True, border='gold', wire=0.0045, n=40, phis=None):
    """a flat-faced plate on a part, its front-view outline poly [(x, h)], curved with the part
    (a banner, a shield), with a round wire border; front and back"""
    import numpy as np
    import cv2
    pa = np.array(poly, np.float32)
    xs = [p[0] for p in poly]; hs = [p[1] for p in poly]
    gx = np.linspace(min(xs), max(xs), n); gh = np.linspace(min(hs), max(hs), int(n * (max(hs) - min(hs)) / (max(xs) - min(xs))))
    for flip in (phis if phis is not None else ((0.0, math.pi) if back else (0.0,))):
        V, F, idx = [], [], {}
        def vid(i, j):
            if (i, j) not in idx:
                phi = P.on_front(gx[i], gh[j], body) + flip
                idx[(i, j)] = len(V)
                V.append(tuple(P.frame(gh[j], phi, body, out=0.0005)[0]))
            return idx[(i, j)]
        for i in range(len(gx) - 1):
            for j in range(len(gh) - 1):
                c = [(gx[i] + gx[i + 1]) / 2, (gh[j] + gh[j + 1]) / 2]
                if cv2.pointPolygonTest(pa, (float(c[0]), float(c[1])), False) > 0:
                    F.append((vid(i, j), vid(i + 1, j), vid(i + 1, j + 1), vid(i, j + 1)))
        ob = bl.make('plate', V, F, [P.m(mat)], outward=False)
        so = ob.modifiers.new('s', 'SOLIDIFY'); so.thickness = depth; so.offset = -1.0 if math.cos(flip) > 0 else 1.0
        P.add(ob)
        if border:
            pts = []
            for k in range(len(poly)):
                (x0, h0), (x1, h1) = poly[k], poly[(k + 1) % len(poly)]
                for u in np.linspace(0, 1, 12, endpoint=False):
                    x, h = x0 + (x1 - x0) * u, h0 + (h1 - h0) * u
                    pts.append(tuple(P.frame(h, P.on_front(x, h, body) + flip, body, out=depth)[0]))
            P.tube(pts, border, wire, closed=True)


_FLEUR = [(0.0, 1.32), (0.09, 1.2), (0.17, 1.02), (0.19, 0.86), (0.15, 0.72), (0.1, 0.62), (0.22, 0.6),
          (0.36, 0.7), (0.56, 0.84), (0.78, 0.9), (0.95, 0.82), (1.0, 0.66), (0.93, 0.52), (0.8, 0.47), (0.72, 0.54),
          (0.78, 0.62), (0.7, 0.66), (0.55, 0.6), (0.42, 0.5), (0.42, 0.45), (0.46, 0.45), (0.46, 0.35), (0.14, 0.35),
          (0.24, 0.22), (0.38, 0.1), (0.3, 0.0), (0.14, 0.05), (0.05, 0.16), (0.0, 0.2)]


def fleur(P, h0, h1, half_w, mat, body='body', depth=0.006, phis=None):
    """a fleur-de-lis drawn clean (the picture's is too few pixels to trace), from h0 to h1,
    half_w wide, front and back"""
    s = (h1 - h0) / 1.32
    right = [(x * half_w, h0 + y * s) for x, y in _FLEUR]
    left = [(-x, h) for x, h in right[::-1]][1:-1]
    plate(P, right + left, mat, depth=depth, body=body, border=None, n=110, phis=phis)


def emblem(P, box, mat, body='body', depth=0.006):
    """the picture's gold emblem (a fleur-de-lis) inside box (h0, h1, x0, x1): its outline traced
    from the gold pixels and laid on the part as a plate, front and back"""
    import numpy as np
    import cv2
    pic = P.pic
    h0, h1, x0, x1 = box
    r0, r1 = int(pic.row(h1)), int(pic.row(h0))
    c0, c1 = int(pic.col(x0)), int(pic.col(x1))
    hsv = cv2.cvtColor(pic.crop, cv2.COLOR_BGR2HSV)
    g = (((hsv[..., 0] < 60) | (hsv[..., 0] > 160)) & (hsv[..., 1] > 60) & (hsv[..., 2] > 70)).astype(np.uint8)
    win = np.zeros_like(g); win[r0:r1, c0:c1] = 1
    g = cv2.morphologyEx(g * win, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    cs, _ = cv2.findContours(g * 255, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    for c in cs:
        if cv2.contourArea(c) < 15:
            continue
        c = cv2.approxPolyDP(c.astype(np.float32), 0.6, True)[:, 0, :]
        poly = [pic.at(float(py), float(px)) for px, py in c]
        plate(P, poly, mat, depth=depth, body=body, border=None, n=70)


def pearl(P, loc, r, mat='gold'):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=20, ring_count=10)
    ob = bpy.context.active_object
    ob.data.materials.append(P.m(mat))
    ob.data.shade_smooth()
    return P.add(ob)


def foot(P, h_rim, h_band, h_ring):
    """the foot every piece shares: gold rim, enamel band set with gold tiles and small gold
    lilies between them, gold ring"""
    pal = PALETTE[P.side]
    tiles(P, h_rim + 0.004, h_band - 0.004, 9, 0.5)
    hm = (h_rim + h_band) / 2
    for k in range(9):
        phi = k * 2 * math.pi / 9
        P.gem(hm, phi, 0.012, 0.022, 'gold', cut='rhombus', bezel=None)


# heights and radii read off each side's cut-out (bl.py ruler / Pic.width); the blue army was
# drawn with a taller foot and a lower crown than the ivory
KQ = {
 'wq': dict(foot=(0.012, 0.085, 0.102), bell=(0.238, 0.262), col=0.645, collar=(0.642, 0.728, 0.664, 0.68),
            wall=(0.72, 0.825, 0.122, 0.152), pts=(0.815, 0.874, 0.15, 0.172), n=8, fin=(0.885, 0.905), dome=0.9),
 'bq': dict(foot=(0.012, 0.105, 0.122), bell=(0.21, 0.225), col=0.62, collar=(0.615, 0.705, 0.645, 0.66),
            wall=(0.70, 0.84, 0.104, 0.158), pts=(0.83, 0.888, 0.155, 0.172), n=8, fin=(0.885, 0.905), dome=0.9),
 'wk': dict(foot=(0.012, 0.085, 0.102), bell=(0.198, 0.218), col=0.558, collar=(0.555, 0.64, 0.575, 0.59),
            wall=(0.635, 0.80, 0.108, 0.164), pts=(0.79, 0.835, 0.16, 0.168), n=6, knop=(0.855, 0.885), dome=0.866),
 'bk': dict(foot=(0.012, 0.10, 0.12), bell=(0.205, 0.22), col=0.58, collar=(0.575, 0.66, 0.60, 0.615),
            wall=(0.655, 0.80, 0.108, 0.176), pts=(0.79, 0.83, 0.172, 0.18), n=6, knop=(0.845, 0.875), dome=0.858),
}


def crown_wall(P, H):
    h0, h1, r0, r1 = H['wall']
    wall = []
    for i in range(9):
        u = i / 8
        wall.append((h0 + (h1 - h0) * u, r0 + (r1 - r0) * u ** 1.4))
    wall = wall + [(h1, r1 - 0.018), (h0, r0 - 0.016), wall[0]]
    P.lathe(wall, [(1.0, 'panel')], name='wall', close=(False, False))
    p0, p1, q0, q1 = H['pts']
    n = H['n']
    return h0, h1, p0, p1, q0, q1, n


def queen(P):
    pal = PALETTE[P.side]
    H = KQ[P.side + 'q']
    f0, f1, f2 = H['foot']
    b0, b1 = H['bell']
    prof = bl.groove(P.fit(0.0, H['col']), f1 + 0.003, 0.006, 0.004)
    P.lathe(prof, [(f0, 'gold'), (f1, 'enamel'), (f2, 'gold'), (b0, 'body'), (b1, 'gold'), (1.0, 'body')])
    foot(P, f0, f1, f2)
    P.wire(P.lines(pal, 'gold', (f2 + 0.008, b0 - 0.003, -0.4, 0.4), min_px=3), 'gold', 0.004)
    c0, c1, c2, c3 = H['collar']
    P.lathe(P.fit(c0, c1), [(c2, 'gold'), (c3, 'enamel'), (1.0, 'gold')], name='collar')
    h0, h1, p0, p1, q0, q1, n = crown_wall(P, H)
    if P.side == 'b':
        fleur(P, h0 + 0.025, p0 - 0.01, 0.03, 'gold', body='wall', depth=0.004, phis=[(k + 0.5) * 2 * math.pi / n for k in range(n)])
    d = H['dome']
    rd = H['wall'][2] - 0.01
    dome = [(h0 + (d - h0) * u, rd * max(0.0, 1 - u ** 3) ** 0.5) for u in [i / 16 for i in range(17)]]
    P.lathe(dome, [(1.0, 'body')], name='dome')
    fin = [(H['fin'][0], 0.0), (H['fin'][0], 0.035)] + P.fit(H['fin'][1], 1.0, core=True)
    P.lathe(fin, [(1.0, 'gold')], name='finial')
    P.crown(p0, p1, q0, q1, n, 'panel', shape='flame', width=1.0, flare=1.2, curl=0.006)
    for k in range(n):
        P.meridian(k * 2 * math.pi / n, h0 + 0.008, p0 + 0.003, 'gold', 0.0032, body='wall')
        if P.side == 'w':
            P.gem((h0 + p0) / 2 + 0.01, (k + 0.5) * 2 * math.pi / n, 0.01, 0.018, 'gem', cut='kite', body='wall', bezel='gold')
        a = k * 2 * math.pi / n
        pearl(P, (q1 * math.sin(a), -q1 * math.cos(a), p1 + 0.004), 0.011)


def king(P):
    pal = PALETTE[P.side]
    H = KQ[P.side + 'k']
    f0, f1, f2 = H['foot']
    b0, b1 = H['bell']
    prof = bl.groove(P.fit(0.0, H['col']), f1 + 0.003, 0.006, 0.004)
    P.lathe(prof, [(f0, 'gold'), (f1, 'enamel'), (f2, 'gold'), (b0, 'body'), (b1, 'gold'), (1.0, 'body')])
    foot(P, f0, f1, f2)
    P.wire(P.lines(pal, 'gold', (f2 + 0.008, b0 - 0.003, -0.4, 0.4), min_px=3), 'gold', 0.004)
    c0, c1, c2, c3 = H['collar']
    P.lathe(P.fit(c0, c1), [(c2, 'gold'), (c3, 'enamel'), (1.0, 'gold')], name='collar')
    h0, h1, p0, p1, q0, q1, n = crown_wall(P, H)
    P.crown(p0, p1, q0, q1, n, 'panel', shape='flame', width=1.0, flare=1.0, curl=0.004)
    for k in range(n):
        a = (k + 0.5) * 2 * math.pi / n
        P.meridian(a, h0 + 0.005, p0 + 0.005, 'gold', 0.0034, body='wall')
        pearl(P, (q1 * math.sin(a), -q1 * math.cos(a), p0 + 0.015), 0.014)
        if P.side == 'w':
            P.gem((h0 + p0) / 2 - 0.01, a - 0.28, 0.008, 0.016, 'gem', cut='kite', body='wall', bezel=None)
    if P.side == 'b':
        fleur(P, h0 + 0.03, p0 - 0.01, 0.034, 'gold', body='wall', depth=0.004, phis=[k * 2 * math.pi / n for k in range(n)])
    d = H['dome']
    rd = H['wall'][2]
    dome = [(h0 + 0.005, rd - 0.008), ((h0 + p0) / 2, rd + 0.004), (p0 - 0.01, rd + 0.022), (p1 - 0.01, rd + 0.012),
            (d - 0.02, rd * 0.8), (d - 0.006, rd * 0.45), (d, 0.0)]
    P.lathe(dome, [(1.0, 'body')], name='dome')
    k0, k1 = H['knop']
    P.lathe([(k0, 0.0)] + P.fit(k0, k1, core=True) + [(k1, 0.0)], [(1.0, 'gold')], name='knop')
    cross(P, k1 - 0.005, 1.0)


def cross(P, h0, h1, depth=0.024):
    """the king's cross pattee, its front outline from the picture extruded and bevelled"""
    import numpy as np
    import cv2
    pic = P.pic
    m = pic.mask.copy() if hasattr(pic, 'mask') else None
    r0 = int(pic.row(h0))
    sub = (m > 0).astype(np.uint8)
    sub[r0:, :] = 0
    cs, _ = cv2.findContours(sub * 255, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = cv2.approxPolyDP(max(cs, key=cv2.contourArea).astype(np.float32), 0.8, True)[:, 0, :]
    pts = [pic.at(float(py), float(px)) for px, py in c]
    n = len(pts)
    V = [(x, -depth / 2, h) for x, h in pts] + [(x, depth / 2, h) for x, h in pts]
    F = [list(range(n))[::-1], list(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    ob = bl.make('cross', V, F, [P.m('cross')], smooth=False)
    bv = ob.modifiers.new('b', 'BEVEL'); bv.width = 0.006; bv.segments = 3
    P.add(ob)


BRP = {
 'wb': dict(foot=(0.012, 0.085, 0.102), bell=(0.268, 0.292), col=0.535, collar=(0.53, 0.625), mitre=(0.62, 0.925), gem=0.765, fin=0.918),
 'bb': dict(foot=(0.012, 0.10, 0.125), bell=(0.262, 0.28), col=0.525, collar=(0.52, 0.625), mitre=(0.62, 0.93), gem=0.775, fin=0.93),
 'wr': dict(foot=(0.012, 0.098, 0.12), base=(0.278, 0.305), tower=(0.30, 0.765), banner=(0.322, 0.43, 0.742, 0.112),
            head=(0.76, 0.785), cup=0.9, notch=0.935),
 'br': dict(foot=(0.012, 0.12, 0.145), base=(0.28, 0.30), tower=(0.295, 0.75), banner=(0.30, 0.40, 0.73, 0.13),
            head=(0.745, 0.77), cup=0.9, notch=0.945),
 'wp': dict(foot=(0.03, 0.105, 0.125), ring=(0.188, 0.215), col=0.575, collar=(0.57, 0.64), ball=0.635, wide=0.29, wide_h=0.13),
 'bp': dict(foot=(0.02, 0.15, 0.178), ring=(0.178, 0.178), col=0.565, collar=(0.56, 0.645), ball=0.64, wide=0.0, wide_h=0.0),
}


def bishop(P):
    pal = PALETTE[P.side]
    H = BRP[P.side + 'b']
    f0, f1, f2 = H['foot']
    b0, b1 = H['bell']
    prof = bl.groove(P.fit(0.0, H['col']), f1 + 0.003, 0.006, 0.004)
    P.lathe(prof, [(f0, 'gold'), (f1, 'enamel'), (f2, 'gold'), (b0, 'body'), (b1, 'gold'), (1.0, 'body')])
    foot(P, f0, f1, f2)
    P.wire(P.lines(pal, 'gold', (f2 + 0.008, b0 - 0.006, -0.4, 0.4), min_px=3), 'gold', 0.004)
    P.lathe(P.fit(*H['collar']), [(1.0, 'gold')], name='collar')
    m0, m1 = H['mitre']
    P.lathe(P.fit(m0, m1), [(1.0, 'body')], name='mitre')
    for k in range(4):
        P.meridian(k * math.pi / 2 + math.pi / 4, m0 + 0.01, m1 - 0.02, 'gold', 0.0035, body='mitre')
    for phi in (0.0, math.pi):
        P.gem(P.seen(H['gem'], body='mitre'), phi, 0.05, 0.078, 'gem', bezel='gold', body='mitre', upright=0.5)
    fin = [(H['fin'] - 0.003, 0.0)] + P.fit(H['fin'], 1.0, core=True)
    P.lathe(fin, [(1.0, 'gold')], name='finial')


def rook(P):
    pal = PALETTE[P.side]
    H = BRP[P.side + 'r']
    f0, f1, f2 = H['foot']
    b0, b1 = H['base']
    P.lathe(bl.groove(P.fit(0.0, b1), f1 + 0.003, 0.006, 0.004), [(f0, 'gold'), (f1, 'enamel'), (f2, 'gold'),
                                                                  (b0, 'body'), (1.0, 'gold')])
    foot(P, f0, f1, f2)
    t0, t1 = H['tower']
    P.lathe(P.fit(t0, t1), [(1.0, 'body')], name='tower')
    for sgn in (-1, 1):
        P.meridian(sgn * 0.78, t0 + 0.005, t1 - 0.005, 'gold', 0.005, body='tower')
    tip, shoulder, top, w = H['banner']
    banner = [(-w, top), (w, top), (w, shoulder), (0.0, tip), (-w, shoulder)]
    plate(P, banner, 'enamel', depth=0.007, body='tower', wire=0.006)
    fleur(P, shoulder + 0.015, top - 0.057, 0.075, 'gold', body='tower')
    h0, h1 = H['head']
    head = [p for p in P.fit(h0, 1.0) if p[0] <= 0.99]
    R = head[-1][1]
    head = head + [(1.0, R), (1.0, R - 0.05), (H['cup'], R - 0.05), (H['cup'], 0.0)]
    P.lathe(head, [(h1, 'gold'), (1.0, 'body')], name='head')
    P.notches('head', H['notch'], [math.pi / 8 + k * math.pi / 4 for k in range(8)], 0.1, inner=R - 0.05)


def pawn(P):
    pal = PALETTE[P.side]
    H = BRP[P.side + 'p']
    f0, f1, f2 = H['foot']
    r0, r1 = H['ring']
    prof = [(h, max(r, H['wide'])) if h < H['wide_h'] else (h, r) for h, r in P.fit(0.0, H['col'])]
    spans = [(f0, 'gold'), (f1, 'enamel'), (f2, 'gold')] + ([(r0, 'body'), (r1, 'gold')] if r1 > r0 else []) + [(1.0, 'body')]
    P.lathe(bl.groove(prof, f1 + 0.003, 0.006, 0.004), spans)
    foot(P, f0, f1, f2)
    P.lathe(P.fit(*H['collar']), [(1.0, 'gold')], name='collar')
    P.lathe([(H['ball'] - 0.005, 0.0)] + P.fit(H['ball'], 1.0) + [(1.0, 0.0)], [(1.0, 'body')], name='ball')


MODELS = {'k': king, 'q': queen, 'b': bishop, 'r': rook, 'p': pawn}
