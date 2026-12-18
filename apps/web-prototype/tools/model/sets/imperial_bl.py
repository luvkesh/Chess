"""Imperial Rome modelled in Blender (bl.py) to its design pictures (pics/imperial): white Carrara
marble and porphyry, gilded bronze; Trajan's spiral round the columns, a radiate crown, the
Colosseum's arches on the rook.
  /opt/bv/bin/python tools/model/bl.py imperial_bl OUT.jpg k w"""
import math
import os

import numpy as np

import bl

PICS = '/tmp/claude-0/ref/imperial'
TILT = 6.0
HEIGHTS = {'k': 1.69, 'q': 1.5, 'b': 1.49, 'n': 1.2, 'r': 1.0, 'p': 0.9}
DETAIL = os.path.expanduser('~/.cache/chackmate-world/imperial')
TRIPO = os.environ.get('IMP_TRELLIS', '/mnt/project-files/set-remodel/trellis/imperial')   # <piece>/model.glb (TRELLIS)

_WHITE = bl.mat((214, 226, 234), 0.25, coat=0.3,
                veins={'colour': (150, 180, 200), 'scale': 0.3, 'width': 0.01, 'amount': 0.4, 'warp': 0.35})
_PORPHYRY = bl.mat((30, 16, 72), 0.2, coat=0.6,
                   veins={'colour': (55, 40, 120), 'scale': 0.08, 'width': 0.004, 'amount': 0.4, 'warp': 0.6})
_GOLD = bl.mat((95, 205, 240), 0.25, 1.0)
_BRONZE = bl.mat((60, 160, 215), 0.35, 1.0)
_FACE = bl.mat((48, 92, 150), 0.3, 1.0)                           # the porphyry horse's dark bronze head
MATS = {'w': {'body': _WHITE, 'gold': _GOLD, 'gem': _GOLD, 'bronze': _BRONZE},
        'b': {'body': _PORPHYRY, 'gold': _GOLD, 'gem': _GOLD, 'bronze': _BRONZE, 'face': _FACE}}
PALETTE = {'w': {'gold': [(40, 150, 225), (25, 105, 190), (90, 200, 245), (60, 170, 220)],
                 'body': [(200, 212, 226), (170, 190, 215), (225, 232, 240)]},
           'b': {'gold': [(40, 150, 225), (25, 105, 190), (90, 200, 245), (30, 110, 170)],
                 'body': [(40, 25, 110), (60, 40, 140), (25, 15, 70)]}}


def block(P, phi, r0, r1, half_w, h0, h1, mat='body', bevel=0.004, name='block'):
    """a squared block at angle phi from radius r0 out to r1, half_w across"""
    n = bl.Vector((math.sin(phi), -math.cos(phi), 0.0))
    t = bl.Vector((math.cos(phi), math.sin(phi), 0.0))
    V = [tuple(t * u + n * v + bl.Vector((0, 0, z))) for u in (-half_w, half_w) for v in (r0, r1) for z in (h0, h1)]
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    ob = bl.make(name, V, F, [P.m(mat)], [0] * 6, smooth=False)
    if bevel:
        b = ob.modifiers.new('round', 'BEVEL')
        b.width = bevel
        b.segments = 2
        ob = bl.evaluated(ob)
    return P.add(ob)


def cross(P, h0, h1, arm0, arm1, half_arm, half_stem, depth=0.014):
    block(P, 0.0, -depth, depth, half_stem, h0, h1, mat='gold', name='cross')
    for sgn in (-1, 1):
        c = sgn * (half_stem + half_arm) / 2
        V = [(c + u * (half_arm - half_stem) / 2, v, z) for u in (-1, 1) for v in (-depth * 0.96, depth * 0.96)
             for z in (arm0, arm1)]
        F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        ob = bl.make('arm', V, F, [P.m('gold')], [0] * 6, smooth=False)
        b = ob.modifiers.new('round', 'BEVEL')
        b.width = 0.004
        b.segments = 2
        P.add(bl.evaluated(ob))


def spiral(P, h0, h1, turns, width, proud, body='shaft', phase=0.0, gold_edge=False):
    """Trajan's band: a flat marble ribbon `width` tall winding up the column, standing `proud`
    out with a rounded face and a crisp lower ledge; gilt along its lower edge on the porphyry side"""
    n = int(120 * abs(turns))
    vs = np.linspace(-1.0, 1.0, 9)
    V, F = [], []
    for i in range(n + 1):
        t = i / n
        hc = h0 + width / 2 + t * (h1 - h0 - width)
        ph = phase + 2 * math.pi * turns * t
        for top in (0, 1):
            for v in vs:
                out = proud * (0.55 + 0.45 * math.sqrt(max(0.0, 1 - ((v + 0.3) / 1.3) ** 2))) if top else -0.002
                V.append(tuple(P.surf(hc + v * width / 2, ph, out, body=body)))
    m = len(vs)
    row = 2 * m
    for i in range(n):
        a0, a1 = i * row, (i + 1) * row
        for j in range(m - 1):
            F.append((a0 + m + j, a0 + m + j + 1, a1 + m + j + 1, a1 + m + j))      # face
            F.append((a0 + j, a1 + j, a1 + j + 1, a0 + j + 1))                       # back
        F.append((a0, a0 + m, a1 + m, a1))                                            # lower edge
        F.append((a0 + m - 1, a1 + m - 1, a1 + 2 * m - 1, a0 + 2 * m - 1))            # upper edge
    F.append(tuple([j for j in range(m)] + [m + j for j in range(m - 1, -1, -1)])[::-1])
    e = n * row
    F.append(tuple([e + j for j in range(m)] + [e + m + j for j in range(m - 1, -1, -1)]))
    if turns < 0:
        F = [f[::-1] for f in F]
    P.add(bl.make('ribbon', V, F, [P.m('body')], [0] * len(F), smooth=True))
    if gold_edge:
        P.meridian(lambda h: phase + 2 * math.pi * turns * (h - h0) / (h1 - h0 - width), h0, h1 - width, 'gold',
                   0.003, body=body, n=n, proud=0.5)


def column(P, h0, h1, turns, radius, name='shaft'):
    # the core is a plain tapered drum (the traced outline carries the ribbon's bumps): a straight
    # line through the outline, brought in so the ribbon stands out to it
    prof = P.fit(h0, h1)
    hs = np.array([h for h, _ in prof])
    rs = np.array([r for _, r in prof])
    k, c = np.polyfit(hs, rs, 1)
    core = [(h, k * h + c - 0.2 * radius) for h in hs]
    P.lathe([prof[0], (prof[0][0] + 0.004, core[0][1])] + core[2:-2] + [(prof[-1][0] - 0.004, core[-1][1]), prof[-1]],
            [(1.0, 'body')], name=name)
    spiral(P, h0 + 0.01, h1 - 0.01, -turns, 0.04, radius, body=name, gold_edge=P.side == 'b')


def beads(P, h, n, r, mat='body'):
    for k in range(n):
        P.gem(h, k * 2 * math.pi / n, r, r * 0.8, mat, cut='round', bezel=None, rise=0.7)


def king(P):
    P.lathe(P.fit(0.0, 0.14), [(0.03, 'body'), (0.045, 'gold'), (0.075, 'body'), (0.09, 'gold'), (1.0, 'body')])
    beads(P, 0.103, 36, 0.009)
    column(P, 0.135, 0.5, 3.5, 0.012)
    P.lathe(P.fit(0.495, 0.66), [(0.51, 'body'), (0.53, 'gold'), (0.572, 'body'), (0.59, 'gold'), (1.0, 'body')],
            name='collar')
    drum = [(h, r - (0.008 if 0.662 <= h <= 0.728 else 0.0)) for h, r in P.fit(0.655, 0.8)]
    P.lathe(drum, [(0.661, 'body'), (0.73, 'gold'), (0.775, 'body'), (1.0, 'gold')], name='drum')
    # the laurel crown: leaves round the drum, rosettes front and back
    for k in range(20):
        P.leaf(0.668, 0.725, k * 2 * math.pi / 20, 0.022, mat='gold', depth=0.01, body='drum', lean=0.3)
    for a in (0.0, math.pi):
        P.gem(0.696, a, 0.016, 0.016, 'gold', cut='round', body='drum', bezel=None, rise=0.6)
    cross(P, 0.79, 1.0, 0.91, 0.952, 0.072, 0.019)


def queen(P):
    P.lathe(P.fit(0.0, 0.165), [(0.09, 'body'), (0.11, 'gold'), (1.0, 'body')])
    beads(P, 0.13, 40, 0.011)
    column(P, 0.16, 0.565, 3.0, 0.016)
    P.lathe(P.fit(0.56, 0.66), [(0.588, 'body'), (0.632, 'gold'), (1.0, 'body')], name='collar')
    cup = P.fit(0.655, 0.785)
    R = cup[-1][1]
    P.lathe(cup + [(0.79, R - 0.012), (0.79, 0.0)], [(1.0, 'body')], name='cup')
    # the radiate crown: a gold band and twelve sun rays round a small dome and cross
    P.lathe([(0.775, 0.0), (0.775, R - 0.004)] + [(h, R + 0.004 + (h - 0.775) * 0.25) for h in (0.78, 0.82)] +
            [(0.82, R - 0.016), (0.79, 0.0)], [(1.0, 'gold')], name='band')
    P.crown(0.815, 0.985, R + 0.01, 0.172, 10, 'gold', rim=None, shape='flame', width=0.2, thick=0.01, flare=1.2,
            phase=math.pi / 10)
    P.lathe([(0.79, 0.0), (0.79, 0.12), (0.86, 0.11), (0.9, 0.08), (0.93, 0.04), (0.94, 0.0)], [(1.0, 'body')],
            name='dome')
    cross(P, 0.93, 1.0, 0.96, 0.975, 0.02, 0.006, depth=0.006)


def bishop(P):
    P.lathe(P.fit(0.0, 0.16), [(0.09, 'body'), (0.11, 'gold'), (1.0, 'body')])
    column(P, 0.155, 0.47, 2.5, 0.014)
    P.lathe(P.fit(0.465, 0.575), [(0.468, 'body'), (0.5, 'gold'), (1.0, 'body')], name='collar')
    P.lathe([(h, r - (0.008 if h > 0.6 else 0.0)) for h, r in P.fit(0.57, 0.935)], [(0.575, 'body'), (0.605, 'gold'), (1.0, 'body')],
            name='mitre')
    # carved flames up the mitre, a beaded gold garland at its foot and its waist
    for row, (h0, h1) in enumerate([(0.6, 0.72), (0.68, 0.8), (0.76, 0.88)]):
        for k in range(10):
            P.leaf(h0, h1, (k + 0.5 * row) * math.pi / 5, 0.03, mat='body', depth=0.008, body='mitre', lean=0.2)
    for hb in (0.59, 0.69):
        for k in range(30):
            a = k * 2 * math.pi / 30
            P.gem(hb, a, 0.007, 0.007, 'gold', cut='round', body='mitre', bezel=None, rise=0.8)
    P.lathe([(0.925, 0.0), (0.925, 0.016)] + P.fit(0.935, 1.0, core=True), [(1.0, 'gold')], name='finial')


def rook(P):
    P.lathe(P.fit(0.0, 0.225), [(0.03, 'body'), (0.05, 'gold'), (0.135, 'body'), (0.16, 'gold'), (1.0, 'body')])
    tower = P.fit(0.22, 0.915)
    P.lathe(tower, [(0.572, 'body'), (0.61, 'gold'), (1.0, 'body')], name='tower')
    # two storeys of arcades: pilasters between arched niches (sunk dark panels with round heads)
    rt = P.r(0.4, 'tower')
    for storey, (h0, h1) in enumerate([(0.25, 0.56), (0.63, 0.88)]):
        for k in range(10):
            a = (k + 0.5 * storey) * math.pi / 5
            block(P, a, rt - 0.01, rt + 0.014, 0.018, h0, h1, name='pilaster')
            block(P, a, rt - 0.01, rt + 0.02, 0.026, h1 - 0.02, h1, name='capital')
    head = P.fit(0.91, 1.0)
    R = head[-1][1]
    head = head + [(1.0, R - 0.04), (0.955, R - 0.04), (0.955, 0.0)]
    P.lathe(head, [(1.0, 'body')], name='head')
    P.notches('head', 0.945, [sg * a for a in (0.38, 1.1, 2.04, 2.76) for sg in (-1, 1)], 0.07, inner=R - 0.04)


def pawn(P):
    P.lathe(P.fit(0.0, 0.24), [(0.03, 'body'), (0.05, 'gold'), (0.148, 'body'), (0.17, 'gold'), (1.0, 'body')])
    if P.side == 'w':
        for k in range(28):
            P.gem(0.205, k * 2 * math.pi / 28, 0.01, 0.01, 'gold', cut='round', bezel=None, rise=0.9)
    P.lathe([(h, r - 0.01) for h, r in P.fit(0.235, 0.5)], [(1.0, 'body')], name='shaft')
    for k in range(18):
        P.meridian(k * math.pi / 9, 0.3, 0.49, 'body', 0.012, body='shaft', proud=0.5)
    P.lathe(P.fit(0.495, 0.61), [(0.5, 'body'), (0.565, 'gold'), (1.0, 'body')], name='collar')
    P.lathe(P.fit(0.6, 0.955), [(0.62, 'body'), (0.69, 'gold' if P.side == 'b' else 'body'), (1.0, 'body')],
            name='ball')
    P.lathe([(0.94, 0.0), (0.94, 0.03)] + P.fit(0.955, 1.0, core=True), [(1.0, 'gold')], name='finial')


def _bronze(P, ob, hue=(16, 62), sat=0.22, val=0.3):
    """porphyry knight: TRELLIS paints the horse's bronze face tan, which vgild's saturation test
    (set by the red body's) misses: those faces become bronze, gold stays gold"""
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
    idx = np.empty(nf, np.int32)
    me.polygons.foreach_get('material_index', idx)
    br = (hh >= hue[0]) & (hh <= hue[1]) & (ss >= sat) & (vv >= val) & (idx == 0)
    me.materials.append(P.m('face'))
    idx[br] = 2
    me.polygons.foreach_set('material_index', idx)
    me.update()
    print(f'    bronze {P.side}{P.t}: {br.mean():.0%} of the faces', flush=True)


def knight(P):
    # turned plinth; TRELLIS's horse (README section 8) stands on it, sunk 15 mm in. The horse
    # faces the picture's camera as TRELLIS made it (KN_YAW): the outline search picks a 3/4 view.
    prof = P.fit(0.0, 0.2, tol=float(os.environ.get('KN_TOL', '3')))
    if P.side == 'w':
        # the white plinth drawn by hand from the fit's mean radii (the tilted camera's correction
        # rippled the discs): a bevelled foot disc, a groove, a second disc tapering to a cushion
        prof = [(0.0, 0.300), (0.006, 0.314), (0.052, 0.316), (0.058, 0.300), (0.062, 0.300),
                (0.066, 0.312), (0.072, 0.311), (0.09, 0.279), (0.11, 0.259), (0.125, 0.259),
                (0.138, 0.267), (0.146, 0.275), (0.152, 0.268), (0.158, 0.254), (0.168, 0.25), (0.172, 0.2)]
    if P.side == 'w':
        P.lathe(prof, [(0.099, 'body'), (0.107, 'gold'), (1.0, 'body')])     # the gold line round the cushion
    else:
        P.lathe(prof, [(0.13, 'face'), (1.0, 'body')])
    yaw = float(os.environ.get('KN_YAW', '0' if P.side == 'w' else '40'))
    ob = P.tripo(cut=0.185, turned=False, yaw=yaw, iters=2, soft=30)
    # white: gold only where TRELLIS painted it (mane, bridle, collar), the picture's gold misplaces
    # it on the face; porphyry: TRELLIS's gold plus the picture's, and its bronze face
    pal = PALETTE[P.side] if P.side == 'b' else None
    P.vgild(ob, palette=pal, sat=float(os.environ.get('KN_SAT', '0.2')))
    if P.side == 'b':
        _bronze(P, ob)


MODELS = {'k': king, 'q': queen, 'b': bishop, 'n': knight, 'r': rook, 'p': pawn}
