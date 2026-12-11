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
DETAIL = 'tools/model/pics/jarl'          # the hero pictures (same pose, 4x finer) for lines and reliefs
TILT = 4.0

_GOLD = bl.mat((95, 185, 235), 0.25, 1.0)
_BRONZE = bl.mat((60, 85, 120), 0.42, 1.0)
_IRON = bl.mat((48, 50, 58), 0.45, 0.9)
MATS = {'w': {'gold': _GOLD, 'bronze': _BRONZE, 'navy': bl.mat((80, 40, 20), 0.55),
              'snow': bl.mat((215, 222, 228), 0.7), 'iron': bl.mat((40, 40, 46), 0.4, 0.9), 'steel': bl.mat((190, 195, 200), 0.2, 1.0),
              'wood': bl.mat((40, 70, 110), 0.6), 'proxy': bl.mat((128, 128, 128), 0.8),
              'crystal': bl.mat((255, 200, 140), 0.05, glass=0.9, glow=1.5)},
        'b': {'gold': _GOLD, 'bronze': _IRON, 'navy': bl.mat((60, 34, 20), 0.55),
              'snow': bl.mat((150, 150, 155), 0.7), 'iron': bl.mat((40, 40, 46), 0.4, 0.9), 'steel': bl.mat((150, 155, 160), 0.25, 1.0),
              'wood': bl.mat((30, 45, 70), 0.6), 'proxy': bl.mat((128, 128, 128), 0.8),
              'crystal': bl.mat((255, 190, 120), 0.05, glass=0.9, glow=2.0), 'red': bl.mat((40, 40, 150), 0.5)}}
# how the picture's colours show (BGR samples per class), for tracing the knot band
PALETTE = {'w': {'gold': [(194, 219, 237), (123, 156, 194), (150, 185, 215), (95, 130, 173), (162, 189, 221)],
                 'dark': [(49, 50, 64), (42, 37, 37), (26, 35, 53)],
                 'navy': [(110, 60, 30), (80, 45, 25), (140, 90, 50), (70, 40, 30)],
                 'grey': [(126, 126, 127), (122, 124, 128), (180, 180, 182)]},
           'b': {'gold': [(161, 191, 220), (103, 122, 150)],
                 'dark': [(65, 73, 91), (34, 33, 39)],
                 'navy': [(110, 60, 30), (80, 45, 25)], 'red': [(40, 40, 160), (30, 30, 110)],
                 'grey': [(126, 126, 127), (90, 92, 95)]}}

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
    P.lathe(P.fit(top, 1.0, core=True), [(1.0, 'proxy')], name='figure')


def front(P, row, col, out=0.03, row1=None):
    """the depth that puts a held thing in front of the stand-in figure at that pixel (or all
    along rows row..row1)"""
    d = 0.0
    for r in range(int(row), int(row1 if row1 is not None else row) + 1, 2):
        x, h = P.pic.at(r, col)
        try:
            R = P.r(min(max(h, 0.0), 1.0), 'figure')
        except Exception:
            R = 0.0
        d = min(d, -math.sqrt(max(R * R - x * x, 0.0)))
    return d - out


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
    board = obj(P, bpy.context.active_object, face)
    ring = [bl.Vector((c.x + R * math.cos(a), c.y - thick / 2, c.z + R * math.sin(a)))
            for a in [2 * math.pi * k / 96 for k in range(97)]]
    P.tube(ring, rim, thick * 0.45, closed=True)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=R * 0.16,
                                         location=(c.x, c.y - thick * 0.5, c.z))
    ob = bpy.context.active_object
    ob.scale = (1, 0.6, 1)
    obj(P, ob, boss)
    return c, R, board


def emblem(P, c, R, board, cls='gold', pal=None, depth=0.004):
    """the shield's painted or gilded pattern, from the detail picture, raised on its face"""
    P.relief(pal or PALETTE[P.side], cls, (c.z - R * 0.93, c.z + R * 0.93, c.x - R * 0.93, c.x + R * 0.93),
             cls if cls in P.mats else 'gold', depth=depth, onto=board, min_px=2, close=0, holes=2)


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


def sword(P, tip, guard, pommel, col, blade_px, guard_px, depth=-0.2, blade='steel', hilt='gold'):
    """a long sword standing point down: a flat blade with a ridge, a crossguard, a grip, a
    round pommel"""
    k = P.pic.px()
    t, g, p = at(P, tip, col, depth), at(P, guard, col, depth), at(P, pommel, col, depth)
    w, th = blade_px / k, 0.006
    V = [(t.x, t.y, t.z)]
    for z, ww in ((t.z + w * 2.2, w), (g.z - 0.004, w)):
        V += [(t.x - ww, t.y, z), (t.x, t.y - th, z), (t.x + ww, t.y, z), (t.x, t.y + th, z)]
    F = [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 1)]
    for a in range(4):
        b = (a + 1) % 4
        F.append((1 + a, 1 + b, 5 + b, 5 + a))
    F.append((5, 6, 7, 8))
    P.add(bl.make('blade', V, F, [P.m(blade)], sharp=40))
    gw = guard_px / k
    P.tube([bl.Vector((g.x - gw, g.y, g.z + 0.006)), bl.Vector((g.x, g.y, g.z)),
            bl.Vector((g.x + gw, g.y, g.z + 0.006))], hilt, 0.007)
    P.tube([g, p], 'wood', 0.008)
    bl.bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=0.014, location=p)
    obj(P, bl.bpy.context.active_object, hilt)


def staff(P, top, bot, col_top, col_bot, depth=-0.12, mat='gold', r=0.008):
    P.tube([at(P, bot, col_bot, depth), at(P, top, col_top, depth)], mat, r)


def crystal(P, row, col, half_w_px, half_h_px, depth=-0.12, mat='crystal', claws='gold'):
    """a pointed crystal (eight faces, long above, short below) held in gold claws"""
    k = P.pic.px()
    c = at(P, row, col, depth)
    w, h = half_w_px / k, half_h_px / k
    V = [(c.x, c.y, c.z + h)]
    for i in range(6):
        a = 2 * math.pi * i / 6
        V.append((c.x + w * math.cos(a), c.y + w * math.sin(a), c.z - h * 0.1))
    V.append((c.x, c.y, c.z - h * 0.75))
    F = [(0, 1 + i, 1 + (i + 1) % 6) for i in range(6)] + [(7, 1 + (i + 1) % 6, 1 + i) for i in range(6)]
    P.add(bl.make('crystal', V, F, [P.m(mat)], smooth=False))
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        P.tube([bl.Vector((c.x, c.y, c.z - h * 1.15)),
                bl.Vector((c.x + w * 1.05 * math.cos(a), c.y + w * 1.05 * math.sin(a), c.z - h * 0.2)),
                bl.Vector((c.x + w * 0.7 * math.cos(a), c.y + w * 0.7 * math.sin(a), c.z + h * 0.15))], claws, 0.004)


def banner(P, pole_col, pole_top, pole_bot, box, depth=0.0, cloth='navy', pole='gold', wave=0.01):
    """a banner on a pole: the pole, a gold knob, the cloth hanging from a crossbar with a
    gentle wave (box: cloth rows and cols in the picture)"""
    a, b = at(P, pole_bot, pole_col, depth), at(P, pole_top, pole_col, depth)
    P.tube([a, b], pole, 0.0055)
    bl.bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.011, location=b)
    obj(P, bl.bpy.context.active_object, pole)
    r0, r1, c0, c1 = box
    V, F, nu, nv = [], [], 12, 8
    for i in range(nv + 1):
        for j in range(nu + 1):
            q = at(P, r0 + (r1 - r0) * i / nv, c0 + (c1 - c0) * j / nu, depth)
            V.append((q.x, q.y + wave * math.sin(j / nu * 2 * math.pi), q.z))
    for i in range(nv):
        for j in range(nu):
            F.append((i * (nu + 1) + j, i * (nu + 1) + j + 1, (i + 1) * (nu + 1) + j + 1, (i + 1) * (nu + 1) + j))
    ob = bl.make('cloth', V, F, [P.m(cloth)], outward=False)
    m = ob.modifiers.new('thick', 'SOLIDIFY')
    m.thickness = 0.004
    P.add(bl.evaluated(ob))
    top = at(P, r0, c0, depth), at(P, r0, c1, depth)
    P.tube(list(top), pole, 0.004)


def wk(P):
    top = plinth(P)
    proxy(P, top)
    sword(P, 258, 150, 108, 107, 6, 18, depth=front(P, 108, 107, row1=258))


def wb(P):
    top = plinth(P)
    proxy(P, top)
    d = front(P, 40, 32, row1=268)
    staff(P, 40, 268, 28, 37, depth=d)
    crystal(P, 14, 25, 12, 16, depth=d)


def wr(P):
    top = plinth(P)
    proxy(P, top)
    banner(P, 28, 10, 95, (20, 52, 32, 70), depth=0.05)
    banner(P, 80, 2, 62, (12, 62, 87, 127), depth=0.05)
    emblem(P, *shield(P, 215, 72, 31, front(P, 215, 72, 0.01), face='iron'))


def orb(P, row, col, r_px, depth, mat='crystal', frame='gold'):
    """a glowing orb in a gold ring frame on the staff's head"""
    c = at(P, row, col, depth)
    R = r_px / P.pic.px()
    bl.bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=R * 0.72, location=c)
    obj(P, bl.bpy.context.active_object, mat)
    P.tube([bl.Vector((c.x + R * math.cos(a), c.y, c.z + R * math.sin(a))) for a in
            [2 * math.pi * k / 96 for k in range(97)]], frame, 0.006, closed=True)


def axe(P, top, bot, col, head_box, depth, haft='wood', head='steel'):
    """a bearded axe: the haft and a flat crescent head (head_box: rows and cols of the blade)"""
    P.tube([at(P, bot, col, depth), at(P, top, col, depth)], haft, 0.007)
    r0, r1, c0, c1 = head_box
    a, b = at(P, r0, c0, depth), at(P, r1, c0, depth)
    e = at(P, (r0 + r1) / 2, c1, depth)
    m = at(P, (r0 + r1) / 2, col, depth)
    pts = [a, e, b, m]
    V = [(p.x, p.y + dy, p.z) for p in pts for dy in (-0.004, 0.004)]
    F = [(0, 2, 4, 6), (1, 7, 5, 3), (0, 1, 3, 2), (2, 3, 5, 4), (4, 5, 7, 6), (6, 7, 1, 0)]
    P.add(bl.make('axehead', V, F, [P.m(head)], sharp=30))


def bk(P):
    top = plinth(P)
    proxy(P, top)
    sword(P, 272, 163, 118, 110, 8, 25, depth=front(P, 118, 110, row1=272))


def bb(P):
    top = plinth(P)
    proxy(P, top)
    d = front(P, 40, 36, row1=268)
    staff(P, 48, 268, 31, 41, depth=d)
    orb(P, 30, 26, 21, d)


def bp(P):
    top = plinth(P)
    proxy(P, top)
    axe(P, 45, 145, 38, (45, 75, 38, 25), front(P, 45, 38, row1=145))
    emblem(P, *shield(P, 80, 75, 24, front(P, 80, 75, 0.02), face='iron'), cls='red')


def br(P):
    top = plinth(P)
    proxy(P, top)
    banner(P, 9, 30, 120, (38, 110, 10, 45), depth=0.05, cloth='red')
    banner(P, 124, 0, 80, (5, 75, 124, 152), depth=0.05, cloth='red')


def wp(P):
    top = plinth(P)
    P.figure(cut=top - 0.01, mat='bronze')
    spear(P, 5, 150, 15, 30, depth=front(P, 5, 15, row1=150))
    emblem(P, *shield(P, 78, 67, 26, front(P, 78, 67, 0.02)))


def figure(P):
    top = plinth(P)
    proxy(P, top)


MODELS = {t: figure for t in 'kqbnrp'}
MODELS.update({'wp': wp, 'wk': wk, 'wb': wb, 'wr': wr, 'bk': bk, 'bb': bb, 'bp': bp, 'br': br})
