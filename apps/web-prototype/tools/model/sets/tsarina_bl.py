"""Tsarina's Treasure modelled in Blender (bl.py) to the design pictures the owner approved
2026-12-10 (/mnt/project-files/set-remodel/designs/tsarina.jpg): jewelled-egg pieces in white
enamel and green malachite, rose gold, rubies, pearls and diamonds. Cut-outs in pics/tsarina-ref.
  /opt/bv/bin/python tools/model/bl.py tsarina_bl OUT.jpg kqbrp wb"""
import math
import os

import numpy as np

import bl
from regency_bl import recentre, soft, horse, steed  # noqa: F401  (the Group 6 sets' shared helpers)

PICS = 'tools/model/pics/tsarina-ref'
TILT = 8.0
STRAIGHTEN = True
HEIGHTS = {'k': 1.70, 'q': 1.50, 'b': 1.32, 'n': 1.15, 'r': 1.00, 'p': 0.78}   # game units (live Regency's heights)
TRIPO = '/mnt/project-files/set-remodel/trellis/tsarina'
DETAIL = 'tools/model/pics/tsarina-ref'       # the design pictures themselves (figure() needs them)

_ENAMEL = bl.mat((236, 240, 242), 0.12, coat=0.8)
_MALACHITE = bl.mat((78, 112, 12), 0.12, coat=0.85,
                    veins={'colour': (40, 70, 8), 'scale': 0.08, 'width': 0.01, 'amount': 0.7, 'warp': 0.6})
_ROSE = bl.mat((105, 150, 215), 0.2, 1.0)
_PEARL = bl.mat((222, 230, 236), 0.25, coat=1.0)
MATS = {'w': {'body': _ENAMEL, 'gold': _ROSE, 'pearl': _PEARL, 'gem': bl.gem((40, 20, 200)),
              'stone': bl.gem((240, 225, 215), ior=2.42)},
        'b': {'body': _MALACHITE, 'gold': _ROSE, 'pearl': _PEARL, 'gem': bl.gem((40, 20, 200)),
              'stone': bl.gem((200, 200, 60), ior=1.62)}}
PALETTE = {'w': {'gold': [(47, 82, 136), (97, 131, 179), (67, 106, 160), (160, 189, 224), (126, 158, 200), (31, 56, 104)],
                 'body': [(228, 227, 228), (167, 170, 173), (12, 25, 60), (190, 191, 193), (138, 145, 152), (109, 119, 133),
                          (209, 209, 210), (77, 89, 109)]},
           'b': {'gold': [(130, 160, 181), (24, 53, 79), (93, 128, 157), (47, 78, 104), (65, 102, 134)],
                 'body': [(74, 100, 27), (81, 101, 105), (55, 74, 26), (75, 93, 54), (28, 41, 28), (177, 200, 213),
                          (51, 66, 53), (120, 135, 122), (96, 115, 72)]}}   # rose gold vs enamel, from the knights (BGR)


def fit(P, h0, h1, sigma=2.0, **kw):
    return soft(P.fit(h0, h1, tol=1.5, **kw), sigma)


def pearls(P, h, n, size, body='body', mat='pearl', phase=0.0):
    """a row of pearls round a part at height h"""
    for k in range(n):
        Pn, N, T, U = P.frame(h, phase + k * 2 * math.pi / n, body)
        P.blob(Pn + N * size * 0.55, (T, N, U), (size, size, size), mat, n=12)


def gems(P, h, n, half, mat='gem', body='body', phase=0.0, cut='oval', bezel='gold'):
    for k in range(n):
        P.gem(h, phase + k * 2 * math.pi / n, half, half * 1.2, mat, cut=cut, body=body, bezel=bezel, rim=0.3)


def ribs(P, h0, h1, n, radius=0.004, body='body', phase=0.0):
    for k in range(n):
        P.meridian(phase + k * 2 * math.pi / n, h0, h1, 'gold', radius, body=body)


def cross(P, h0, h1, arm, thick=0.022):
    """a gold cross on a short post, a ruby at its crossing"""
    hc = h0 + 0.62 * (h1 - h0)
    P.tube([(0, 0, h0), (0, 0, h1)], 'gold', thick / 2)
    P.tube([(-arm, 0, hc), (arm, 0, hc)], 'gold', thick / 2)
    for x, z in ((0, h1), (0, h0 + 0.2 * (h1 - h0)), (-arm, hc), (arm, hc)):
        if z > h0 + 0.1 * (h1 - h0):
            P.blob(bl.Vector((x, 0, z)), (bl.Vector((1, 0, 0)), bl.Vector((0, -1, 0)), bl.Vector((0, 0, 1))), (thick * 0.75,) * 3, 'gold', n=12)
    P.gem_at(bl.Vector((0, -thick / 2, hc)), 0.0, thick * 0.7, thick * 0.7, 'gem', cut='round')


# ------------------------------------------------------------------ pieces
def king(P):
    recentre(P)
    prof = fit(P, 0.0, 0.86)
    P.lathe(prof, [(0.02, 'gold'), (0.07, 'body'), (0.085, 'gold'), (0.28, 'body'), (0.33, 'gold'), (0.79, 'body'),
                   (1.0, 'gem')])
    pearls(P, 0.05, 30, 0.007)
    pearls(P, 0.31, 26, 0.007)
    # the egg: two rows of rubies in gold settings, a gold lattice, a jewelled belt
    gems(P, 0.44, 8, 0.022)
    gems(P, 0.62, 8, 0.02, phase=math.pi / 8)
    ribs(P, 0.34, 0.78, 8, 0.0035, phase=math.pi / 8)
    P.ring(0.53, 0.016, mat='gold', out=0.004)
    gems(P, 0.53, 16, 0.008, mat='stone', cut='round')
    P.tube([(0, 0, 0.84), (0, 0, 0.88)], 'gold', 0.01)
    P.plate(0.865, 1.0, 0.026, 'gold')
    hc = 0.865 + 0.6 * (1.0 - 0.865)
    P.gem_at(bl.Vector((0, -0.014, hc)), 0.0, 0.014, 0.014, 'gem', cut='round')


def queen(P):
    recentre(P)
    prof = fit(P, 0.0, 0.7)
    P.lathe(prof, P.gold_rows(0.0, 0.7, hue=(0, 30), sat=60))
    pearls(P, 0.08, 28, 0.006)
    # pearl-studded oval frames on the vase, front and back and the sides
    for k in range(4):
        phi = k * math.pi / 2
        pts = [(0.31 + 0.15 * math.sin(t), phi + 0.2 * math.cos(t)) for t in np.linspace(0, 2 * math.pi, 50)]
        P.tube([P.surf(h, a, 0.001, body='body') for h, a in pts], 'gold', 0.005)
        for t in np.linspace(0, 2 * math.pi, 18, endpoint=False):
            Pn, N, T, U = P.frame(0.31 + 0.15 * math.sin(t), phi + 0.2 * math.cos(t))
            P.blob(Pn + N * 0.007, (T, N, U), (0.0055,) * 3, 'pearl', n=10)
    # the jewelled collar, the fluted dome, the pearl finial
    gems(P, 0.58, 6, 0.02, mat='stone')
    dome = soft(P.fit(0.69, 0.95, tol=2.0), 6)
    P.lathe(dome, [(1.0, 'gold' if P.side == 'w' else 'body')], name='dome')
    ribs(P, 0.7, 0.94, 20, 0.006, body='dome')
    pearls(P, 0.705, 22, 0.006, body='dome')
    fin = [(0.94, 0.0)] + P.fit(0.95, 1.0, core=True)
    P.lathe(fin, [(1.0, 'pearl')], name='finial')


def bishop(P):
    recentre(P)
    prof = fit(P, 0.0, 0.66)
    P.lathe(prof, P.gold_rows(0.0, 0.66, hue=(0, 30), sat=60))
    pearls(P, 0.06, 28, 0.006)
    for k in range(4):
        phi = k * math.pi / 2
        for sgn in (-1, 1):
            P.scroll(0.4, phi + sgn * 0.12, 0.03, flip=sgn)
            P.scroll(0.22, phi + sgn * 0.12, 0.025, flip=-sgn)
        P.tube([P.surf(h, phi, 0.002, body='body') for h in np.linspace(0.12, 0.5, 20)], 'gold', 0.004)
    pearls(P, 0.555, 20, 0.007)
    for k in range(8):
        P.leaf(0.6, 0.69, k * math.pi / 4, 0.035, depth=0.006)
    egg = soft(P.fit(0.66, 0.93, tol=2.0), 8)
    P.lathe(egg, [(1.0, 'body')], name='egg')
    ribs(P, 0.68, 0.92, 8, 0.004, body='egg')
    for k in range(8):
        Pn, N, T, U = P.frame(0.8, k * math.pi / 4 + math.pi / 8, 'egg')
        P.blob(Pn + N * 0.004, (T, N, U), (0.006,) * 3, 'pearl', n=10)
    fin = [(0.92, 0.0)] + P.fit(0.93, 1.0, core=True)
    P.lathe(fin, [(0.96, 'gold'), (1.0, 'pearl')], name='finial')


def rook(P):
    recentre(P)
    prof = fit(P, 0.0, 0.95)
    if P.side == 'w' and os.path.exists(os.path.join(TRIPO, 'w-r', 'model.glb')):
        # as drawn: a gold pearl-set foot band, white pearl row, gold rim, fluted waist, a broad
        # gold collar of big pearls, then TRELLIS's jagged ivory crown
        prof = [(h, r) for h, r in prof if h <= 0.765]
        P.lathe(prof, [(0.06, 'gold'), (0.18, 'body'), (0.222, 'gold'), (0.66, 'body'), (0.675, 'gold'),
                       (0.73, 'body'), (0.745, 'gold'), (1.0, 'body')])
        pearls(P, 0.03, 44, 0.008)
        pearls(P, 0.115, 30, 0.011)
        pearls(P, 0.2, 44, 0.008)
        pearls(P, 0.702, 40, 0.010)
        for k in range(24):
            P.meridian(k * math.pi / 12, 0.215, 0.655, 'body', 0.008, proud=0.1)
    else:
        P.lathe(prof, [(0.02, 'gold'), (0.14, 'body'), (0.155, 'gold'), (0.735, 'body'), (0.75, 'gold'), (0.79, 'body'),
                       (0.805, 'gold'), (1.0, 'body')])
        pearls(P, 0.03, 40, 0.007)
        pearls(P, 0.09, 36, 0.007)
        pearls(P, 0.16, 40, 0.006)
        pearls(P, 0.73, 40, 0.0065)
        pearls(P, 0.81, 40, 0.0065)
        for k in range(24):
            P.meridian(k * math.pi / 12, 0.17, 0.72, 'body', 0.008, proud=0.1)
    if P.side == 'w' and os.path.exists(os.path.join(TRIPO, 'w-r', 'model.glb')):
        # the white rook's jagged ivory crown is TRELLIS's sculpt above the gold collar
        ob = P.tripo(cut=0.755, turned=True, iters=2, soft=30, name='crown')
        ob.data.materials.clear()
        ob.data.materials.append(P.m('body'))
        gems(P, 0.86, 6, 0.014, mat='stone', cut='rhombus')
        ob.data.materials.append(P.m('gold'))      # its finial knob in gold, as drawn
        mw = ob.matrix_world
        for f in ob.data.polygons:
            c = mw @ f.center
            if c.z > 0.93 and math.hypot(c.x, c.y) < 0.06:
                f.material_index = 1
        return
    gems(P, 0.88, 6, 0.014, mat='stone', cut='rhombus')
    R = bl.radius(prof, 0.94)
    P.lathe([(0.95, 0.0), (0.95, 0.03), (0.965, 0.03)] + [(0.965 + 0.035 * math.sin(a), 0.03 * math.cos(a)) for a in np.linspace(0, math.pi / 2, 10)],
            [(1.0, 'gold')], name='knob')
    P.lathe([(0.9, R - 0.02), (0.955, R - 0.01), (0.955, R - 0.04), (0.9, R - 0.04)], [(1.0, 'body')], name='lip')


def pawn(P):
    recentre(P)
    prof = fit(P, 0.0, 0.68)
    P.fluted_body(prof, P.gold_rows(0.0, 0.68, hue=(0, 30), sat=60), [(0.2, 0.46, 18, 0.014), (0.53, 0.65, 18, 0.009)])
    pearls(P, 0.025, 34, 0.006)
    for k in range(8):
        phi = k * math.pi / 4
        P.scroll(0.14, phi - 0.1, 0.026, flip=1)
        P.scroll(0.14, phi + 0.1, 0.026, flip=-1)
    pearls(P, 0.485, 24, 0.0065)
    egg = soft(P.fit(0.67, 0.92, tol=2.0), 8)
    P.lathe(egg, [(1.0, 'body')], name='egg')
    ribs(P, 0.69, 0.9, 8, 0.004, body='egg')
    fin = [(0.91, 0.0)] + P.fit(0.92, 1.0, core=True)
    P.lathe(fin, [(1.0, 'gold')], name='finial')
    P.gem(0.925, 0.0, 0.01, 0.012, 'stone', cut='round', body='finial')


def knight(P):
    steed(P, 0.1, PALETTE['w'] if P.side == 'w' else None, sat=0.25, hue=(5, 55))   # rose gold sits redder than yellow gold; harness from the picture


MODELS = {'k': king, 'q': queen, 'n': knight, 'b': bishop, 'r': rook, 'p': pawn}
