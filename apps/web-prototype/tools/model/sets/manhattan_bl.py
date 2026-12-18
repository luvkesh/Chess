"""Manhattan Deco modelled in Blender (bl.py) to the owner's lineup pictures (f389be7d, c3f9a4cd):
cream enamel and black onyx with polished gold, emerald (and ruby) stones. The cut-outs in
pics/manhattan-ref are cut from those pictures themselves.
  /opt/bv/bin/python tools/model/bl.py manhattan_bl OUT.jpg p w"""
import math
import os

import numpy as np

import bl

from sets.manhattan import HEIGHTS as _H  # noqa: E402  game heights
HEIGHTS = {'w': _H, 'b': _H}   # per side, as blpack reads them
PICS = 'tools/model/pics/manhattan-ref'
TILT = 2.0
TRIPO = os.environ.get('TRIPO_DIR', '/mnt/project-files/set-remodel/trellis/manhattan-hero')   # hero-picture sculpts; LINEUP pieces use trellis/manhattan   # TRELLIS's sculpts (trellis_cpu.py)
DETAIL = 'tools/model/pics/manhattan'  # the hero pictures, sharper, laid onto the cut-outs for details

_CREAM = bl.mat((168, 196, 222), 0.18, coat=0.6,
                veins={'colour': (60, 140, 200), 'scale': 0.3, 'width': 0.006, 'amount': 0.2, 'warp': 0.4})
_ONYX = bl.mat((22, 22, 25), 0.12, coat=0.9,
               veins={'colour': (70, 72, 78), 'scale': 0.3, 'width': 0.004, 'amount': 0.25, 'warp': 0.4})
_GOLD = bl.mat((35, 185, 240), 0.2, 1.0)
_DARK = bl.mat((22, 20, 22), 0.3, coat=0.5)
MATS = {'w': {'body': _CREAM, 'gold': _GOLD, 'gem': bl.gem((80, 150, 30)), 'base': _DARK,
              'glass': bl.mat((150, 175, 160), 0.2, coat=0.6), 'fan': bl.mat((140, 168, 140), 0.12, coat=0.9)},
        'b': {'body': _ONYX, 'gold': _GOLD, 'gem': bl.gem((40, 30, 190)), 'base': _DARK,
              'glass': bl.mat((40, 40, 150), 0.2, coat=0.6), 'fan': bl.mat((20, 40, 150), 0.12, coat=0.9)}}
PALETTE = {'w': {'gold': [(40, 150, 225), (25, 105, 190), (90, 200, 245), (30, 80, 140), (60, 170, 235)],
                 'body': [(170, 195, 215), (200, 215, 228), (140, 165, 190)],
                 'gem': [(90, 140, 40), (120, 170, 80)], 'dark': [(20, 22, 26)]},
           'b': {'gold': [(40, 150, 225), (25, 105, 190), (90, 200, 245), (30, 80, 140), (60, 170, 235)],
                 'body': [(30, 30, 34), (55, 55, 60), (20, 20, 24)],
                 'gem': [(40, 40, 170), (60, 60, 200)], 'dark': [(15, 15, 18)]}}


def pawn(P):
    pal = PALETTE[P.side]
    # the drum: gold foot ring, the band with gold diamonds, gold top ring
    P.lathe(P.fit(0.0, 0.165, iters=14, tol=0.12), [(0.045, 'base'), (0.052, 'gold'), (0.135, 'body'), (1.0, 'gold')], name='drum')
    # the pyramid: eight flat faces, one to the front, gold edges up its corners
    P.lathe(wide(P.fit(0.16, 0.475, iters=14, tol=0.12), 1.05), [(1.0, 'body')], sides=8, phase=math.pi / 8)
    for k in range(8):
        P.meridian(math.pi / 8 + k * math.pi / 4, 0.165, 0.47, 'gold', 0.005, )
    # the neck, the gold collar disc and bead, the ball
    P.lathe(P.fit(0.47, 0.72, iters=14, tol=0.12), [(0.62, 'body'), (1.0, 'gold')], name='neck')
    P.lathe(P.fit(0.715, 1.0, iters=14, tol=0.12), [(1.0, 'body')], name='ball')
    # the sunburst fans: on each face a glass panel (a triangle from the face's foot to near the
    # neck) framed in gold, with gold rays fanning up from its foot to its apex
    fans(P, 8, math.pi / 8, 0.178, 0.455, 0.86, 9)
    # the drum's diamonds: the stone at the front, gold ones round
    for k in range(8):
        phi = k * math.pi / 4
        if k in (0, 4):
            P.gem(P.seen(0.09, body='drum'), phi, 0.018, 0.04, 'gem', bezel='gold', body='drum')
        else:
            P.gem(P.seen(0.09, body='drum'), phi, 0.014, 0.035, 'base', bezel='gold', body='drum')


def wide(prof, f):
    return [(h, r * f) for h, r in prof]


def fans(P, sides, phase, h0, h1, spread, rays, body='body'):
    """on each flat face a glass fan following the face (a triangle from its foot to near the
    top), framed in gold, gold rays fanning up from the foot to the apex"""
    step = 2 * math.pi / sides
    rows, n = 14, 12
    for k in range(sides):
        fc = phase + step / 2 + k * step
        half = step / 2 * spread
        def pt(u, v, out=0.0016):
            # u 0 foot .. 1 apex, v -1 .. 1 across
            return P.frame(h0 + (h1 - h0) * u, fc + v * half * (1 - u), body, out=out)[0]
        V, F = [], []
        for i in range(rows + 1):
            for j in range(n + 1):
                V.append(tuple(pt(i / rows, -1 + 2 * j / n)))
        for i in range(rows):
            for j in range(n):
                a = i * (n + 1) + j
                F.append([a, a + 1, a + n + 2, a + n + 1])
        P.add(bl.make(f'fan{k}', V, F, [P.m('fan')], smooth=False))
        edge = lambda v: [pt(i / rows, v, 0.003) for i in range(rows + 1)]
        P.tube(edge(-1), 'gold', 0.0042)
        P.tube(edge(1), 'gold', 0.0042)
        P.tube([pt(0, -1 + 2 * j / n, 0.003) for j in range(n + 1)], 'gold', 0.0042)
        # the rays rise from the middle of the foot to points up the two sides
        for j in range(1, rays):
            a = j / rays                      # 0 left foot .. 1 right foot, round over the apex
            u_end, v_end = (2 * a, -1) if a < 0.5 else (2 * (1 - a), 1)
            u_end = min(u_end, 0.92)
            pts = [pt(u_end * t, v_end * t * (1 - u_end) / (1 - u_end * t), 0.0028)
                   for t in np.linspace(0.04, 1, 10)]
            P.tube(pts, 'gold', 0.0024)


_STEEL = bl.mat((60, 56, 56), 0.36, 0.9)
for _s, _glow in (('w', bl.mat((30, 110, 0), 0.1, coat=0.8, glow=0.12)), ('b', bl.mat((60, 110, 0), 0.1, coat=0.8, glow=0.12))):
    MATS[_s]['steel'] = _STEEL
    MATS[_s]['glow'] = _glow
    MATS[_s]['emerald'] = bl.gem((80, 150, 30), 1.58)
    MATS[_s]['lamp'] = bl.mat((90, 190, 245), 0.6, glow=0.35, wear=0.0)


def rook(P, sq=1.38):
    """a stepped Deco tower on a turned steel drum: square tiers (a face to the front) that
    step in as they rise; on each face piers, pointed windows framed in gold (lit amber, green
    glass), corner pinnacles, a spire on top"""
    P.lathe(P.fit(0.0, 0.125, iters=14, tol=0.12), [(0.016, 'gold'), (0.105, 'steel'), (1.0, 'gold')], name='drum')
    # the faces' proud parts (the middle bay, piers) make the outline: the tiers sit back by them
    prof = wide(P.fit(0.118, 1.0, iters=14, tol=0.08), sq)
    out = ROOK_OUT[P.side]
    prof = [(h, r - sq * max([d for a, b, d in out if a <= h <= b] + [0.0])) for h, r in prof]
    P.lathe(prof, [(0.93, 'body'), (1.0, 'glow')] if P.side == 'w' else [(0.87, 'body'), (1.0, 'gold')],
            sides=4, phase=math.pi / 4)
    F = Facade(P)
    (rook_w if P.side == 'w' else rook_b)(P, F)
    # the drum: gold shields round it, the stone at the front and back
    n = 12
    for k in range(n):
        phi = (k + 0.5) * 2 * math.pi / n
        P.gem(P.seen(0.06, body='drum'), phi, 0.016, 0.03, 'gold', cut='kite', bezel=None, body='drum')
    for phi in (0.0, math.pi):
        P.gem(P.seen(0.06, body='drum'), phi, 0.022, 0.05, 'emerald', bezel='gold', body='drum')


ROOK_OUT = {'w': [(0.13, 0.298, 0.008), (0.3, 0.81, 0.016)], 'b': [(0.35, 0.62, 0.009)]}


class Facade:
    """parts laid on the four faces of the square tower: x across a face, h up, out from it"""

    def __init__(self, P):
        self.P = P

    def a(self, h):
        # the face's distance from the axis; by a step the narrower tier's
        return min(self.P.r(h - 0.004), self.P.r(h + 0.004)) * math.cos(math.pi / 4)

    def pt(self, k, x, h, d):
        """face k (0 the front, turning round), x across, h up, d out from the axis"""
        c, s_ = math.cos(k * math.pi / 2), math.sin(k * math.pi / 2)
        X, Y = x, -d
        return (c * X - s_ * Y, s_ * X + c * Y, h)

    def slab(self, poly, d0, d1, mat, faces=range(4), mirror=False):
        """a flat prism: the outline poly [(x, h)] (convex), from d0 to d1 out from the axis
        (None: the face's own surface at the outline's foot)"""
        for xs in ([1, -1] if mirror else [1]):
            pts = [(x * xs, h) for x, h in poly]
            a0 = [self.a(h) - 0.002 if d0 is None else d0 for _, h in pts]
            front = self.a((min(h for _, h in pts) + max(h for _, h in pts)) / 2) + d1
            a1 = [front if d0 is None else d1 for _ in pts]
            a0 = [min(a, b - 0.001) for a, b in zip(a0, a1)]
            for k in faces:
                V = [self.pt(k, x, h, a) for (x, h), a in zip(pts, a0)] + [self.pt(k, x, h, a) for (x, h), a in zip(pts, a1)]
                n = len(pts)
                Fs = [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
                self.P.add(bl.make('facade', V, Fs, [self.P.m(mat)], smooth=False))

    def line(self, pts, d, mat, r, faces=range(4), mirror=False, closed=False, flat=False):
        """a round wire through [(x, h)] standing d out from the face (d out from its surface)"""
        for xs in ([1, -1] if mirror else [1]):
            for k in faces:
                A = self.a((min(h for _, h in pts) + max(h for _, h in pts)) / 2)
                self.P.tube([self.P_vec(self.pt(k, x * xs, h, (A if flat else self.a(h)) + d)) for x, h in pts], mat, r, closed=closed)

    @staticmethod
    def P_vec(t):
        from mathutils import Vector
        return Vector(t)

    def window(self, x0, x1, h0, h1, apex, mat, frame='gold', bars=(), rails=(), mirror=False, proud=0.0, surround=None):
        """a pointed window: glass from h0 to h1 then up to a point at apex, a gold frame round it,
        gold bars (x) and rails (h) across"""
        poly = [(x0, h0), (x1, h0), (x1, h1), ((x0 + x1) / 2, apex), (x0, h1)]
        e = 0.009
        if surround:
            # the dark gold-edged recess the glass sits in
            self.slab([(x0 - e, h0 - e), (x1 + e, h0 - e), (x1 + e, h1), ((x0 + x1) / 2, apex + e * 1.6), (x0 - e, h1)],
                      None, 0.001 + proud, surround, mirror=mirror)
        self.slab(poly, None, 0.002 + proud, mat, mirror=mirror)
        self.line(poly, 0.004 + proud, frame, 0.0042, mirror=mirror, closed=True, flat=True)
        for x in bars:
            top = h1 + (apex - h1) * (1 - abs(x - (x0 + x1) / 2) / ((x1 - x0) / 2))
            self.line([(x, h0), (x, top)], 0.003 + proud, frame, 0.0022, mirror=mirror, flat=True)
        for h in rails:
            self.line([(x0, h0), (x0, h), (x1, h)], 0.003 + proud, frame, 0.0022, mirror=mirror, flat=True)

    def spike(self, x, y, h0, h1, w, mat):
        """a little four-sided pinnacle at (x, y) on a tier's top, all four corners"""
        for k in range(4):
            c, s_ = math.cos(k * math.pi / 2), math.sin(k * math.pi / 2)
            X, Y = c * x - s_ * y, s_ * x + c * y
            V = [(X - w, Y - w, h0), (X + w, Y - w, h0), (X + w, Y + w, h0), (X - w, Y + w, h0), (X, Y, h1)]
            Fs = [[0, 3, 2, 1], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]]
            self.P.add(bl.make('spike', V, Fs, [self.P.m(mat)], smooth=False))


def rook_w(P, F):
    # the plinth tier: a pointed green window in the middle, piers, gold lamps and studs
    F.window(-0.035, 0.035, 0.135, 0.27, 0.315, 'glow', bars=(0.0,), surround='base')
    F.slab([(0.088, 0.13), (0.108, 0.13), (0.108, 0.298), (0.088, 0.298)], None, 0.008, 'body', mirror=True)
    F.slab([(0.145, 0.17), (0.152, 0.17), (0.152, 0.215), (0.145, 0.215)], None, 0.004, 'lamp', mirror=True)
    for x, h in ((0.06, 0.27), (0.15, 0.27), (0.19, 0.27), (0.06, 0.16), (0.19, 0.16)):
        F.slab([(x - 0.006, h - 0.006), (x + 0.006, h - 0.006), (x + 0.006, h + 0.006), (x - 0.006, h + 0.006)], None, 0.004, 'gold', mirror=True)
    # the middle bay: a tall frame standing out, lit amber below, green glass above, gold bars
    F.slab([(-0.075, 0.3), (0.075, 0.3), (0.075, 0.65), (-0.075, 0.65)], None, 0.012, 'body')
    F.slab([(-0.075, 0.65), (0.075, 0.65), (0.075, 0.78), (0.0, 0.81), (-0.075, 0.78)], None, 0.012, 'body')
    F.window(-0.05, 0.05, 0.31, 0.64, 0.64, 'glow', bars=(-0.025, 0.0, 0.025), rails=(0.45, 0.55), proud=0.012, surround='base')
    F.window(-0.05, 0.05, 0.66, 0.74, 0.79, 'glow', bars=(-0.025, 0.0, 0.025), proud=0.012, surround='base')
    F.slab([(-0.049, 0.312), (0.049, 0.312), (0.049, 0.45), (-0.049, 0.45)], None, 0.0155, 'lamp')
    # the wings: piers each side of the bay, a green slit window in each, pinnacles on top
    F.slab([(0.082, 0.3), (0.1, 0.3), (0.1, 0.645), (0.082, 0.645)], None, 0.008, 'body', mirror=True)
    F.window(0.125, 0.155, 0.335, 0.59, 0.625, 'glow', bars=(0.14,), mirror=True, surround='base')
    F.spike(0.165, -0.165, 0.645, 0.70, 0.012, 'body')
    F.spike(0.14, -0.14, 0.8, 0.845, 0.01, 'body')
    # the upper tier: piers, small windows; the top tier: a green slit; spikes round the spire
    F.window(0.105, 0.13, 0.67, 0.78, 0.8, 'glow', mirror=True, surround='base')
    F.window(-0.018, 0.018, 0.84, 0.905, 0.93, 'glow', bars=(0.0,), surround='base')
    F.spike(0.08, -0.08, 0.92, 0.955, 0.008, 'body')


def rook_b(P, F):
    # the plinth tiers: the great gold arch sweeping up the front, gold deco marks
    for off in (0.0, 0.018, 0.034):
        pts = [((0.2 - off) * (1 - t) ** 1.6, 0.13 + (0.37 - 0.13 - off * 0.6) * t) for t in np.linspace(0, 1, 16)]
        F.line(pts, 0.004, 'gold', 0.0045 if off == 0 else 0.0032, mirror=True)
    # deco sunbursts either side of the arch, gold edges along every step
    for x, h in ((0.135, 0.27), (0.17, 0.175)):
        for t in np.linspace(-1, 1, 5):
            F.line([(x, h), (x + 0.03 * math.sin(t * 1.1), h + 0.04 * math.cos(t * 1.1))], 0.003, 'gold', 0.0022, mirror=True)
        F.line([(x - 0.032, h), (x + 0.032, h)], 0.003, 'gold', 0.0025, mirror=True)
    for h in (0.148, 0.248, 0.347, 0.617, 0.697, 0.827):
        a = F.a(h - 0.006)
        F.line([(-a, h - 0.004), (a, h - 0.004)], 0.002, 'gold', 0.003)
    # three lit bays with gold window bars, piers between them
    F.window(-0.07, 0.07, 0.36, 0.612, 0.612, 'lamp', bars=(-0.047, -0.023, 0.0, 0.023, 0.047), rails=(0.42, 0.48, 0.54))
    F.window(-0.055, 0.055, 0.63, 0.66, 0.70, 'lamp', bars=(-0.027, 0.0, 0.027))
    F.window(0.1, 0.165, 0.37, 0.58, 0.61, 'lamp', bars=(0.122, 0.143), rails=(0.43, 0.5), mirror=True)
    F.slab([(0.075, 0.35), (0.095, 0.35), (0.095, 0.62), (0.075, 0.62)], None, 0.009, 'body', mirror=True)
    # pinnacles with steel balls, the upper tier's green slit, tall gold spikes round the spire
    F.spike(0.14, -0.14, 0.62, 0.7, 0.012, 'body')
    F.spike(0.112, -0.112, 0.83, 0.88, 0.008, 'gold')
    F.window(-0.02, 0.02, 0.72, 0.8, 0.83, 'glow', bars=(0.0,))
    for k in range(4):
        P.meridian(math.pi / 4 + k * math.pi / 2, 0.36, 0.82, 'gold', 0.0035)


MODELS = {'p': pawn, 'r': rook}

# the carved pieces: plinth lathed, figure from the free model warped onto the cut-out
import bl as _bl  # noqa: E402
from sets.carve_bl import carved  # noqa: E402
for _s in MATS.values():
    _s.setdefault('enamel', _bl.mat((150, 70, 20), 0.3, coat=0.6))
    _s.setdefault('cloth', _bl.mat((35, 30, 160), 0.55))
    _s.setdefault('black', _bl.mat((18, 18, 22), 0.35, coat=0.4, wear=0.2))
    _s.setdefault('jade', _bl.mat((80, 140, 25), 0.3, coat=0.6))
YAW = {'wk': 201, 'bk': 207}   # side+type: the sculpt's turn in degrees where the best outline match faces it backwards
LINEUP = {'bk', 'bq'}   # side+type whose sculpt from the lineup picture fits better
SEEDS = {'wb': 7}   # side+type -> another start for the free model where its first shape came out poor
PAINT = {'gold': 'gold', 'blue': 'enamel', 'red': 'cloth', 'dark': 'black', 'green': 'jade'}
RODS = {'b': [(0.12, 0.76, -1)]}
for _t in ['k', 'q', 'b', 'n']:
    MODELS.setdefault(_t, lambda P: carved(P, [(0.2, 'gold'), (0.8, 'base'), (1.0, 'gold')], PAINT, rod=RODS.get(P.t), seed=SEEDS.get(P.side + P.t), palette=PALETTE[P.side], lineup=(P.side + P.t) in LINEUP, yaw=YAW.get(P.side + P.t)))
