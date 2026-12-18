"""Ocean modelled in Blender (bl.py) to the owner's lineup pictures (4de778ec, 6cbefc82, 23b75d01):
pearl-white enamel with gold and aqua stones, and black iridescent enamel with gold. The
cut-outs in pics/ocean-ref are cut from those pictures themselves; the pictures are nearly level.
  /opt/bv/bin/python tools/model/bl.py ocean_bl OUT.jpg p wb"""
import math
import os

import numpy as np
from mathutils import Vector

import bl
from sets.pagoda_bl import petal, wide, OCT

from sets.ocean import HEIGHTS as _H  # noqa: E402  game heights
HEIGHTS = {'w': _H, 'b': _H}   # per side, as blpack reads them
PICS = 'tools/model/pics/ocean-ref'
TILT = 3.0
TRIPO = os.environ.get('TRIPO_DIR', '/mnt/project-files/set-remodel/trellis/ocean-hero')   # hero-picture sculpts; LINEUP pieces use trellis/ocean   # TRELLIS's sculpts (trellis_cpu.py)
DETAIL = 'tools/model/pics/ocean'

_GOLD = bl.mat((50, 165, 228), 0.22, 1.0)
MATS = {'w': {'body': bl.mat((205, 222, 236), 0.2, coat=0.8), 'gold': _GOLD,
              'pearl': bl.mat((228, 236, 246), 0.12, coat=1.0, wear=0.0),
              'shell': bl.mat((178, 205, 230), 0.25, coat=0.6),
              'gem': bl.gem((170, 140, 30), 1.58), 'wave': bl.mat((225, 228, 232), 0.15, coat=1.0, wear=0.0),
              'coral': bl.mat((165, 205, 238), 0.5), 'lamp': bl.mat((90, 190, 245), 0.6, glow=0.35, wear=0.0),
              'glass': bl.mat((200, 210, 215), 0.05, glass=0.8, wear=0.0)},
        'b': {'body': bl.mat((28, 24, 26), 0.2, coat=0.8), 'gold': _GOLD,
              'pearl': bl.mat((52, 34, 40), 0.1, 0.4, coat=1.0, wear=0.0),
              'shell': bl.mat((170, 200, 225), 0.25, coat=0.6),
              'gem': bl.gem((170, 140, 30), 1.58), 'wave': bl.mat((60, 45, 50), 0.12, 0.3, coat=1.0, wear=0.0),
              'coral': bl.mat((175, 210, 238), 0.5), 'lamp': bl.mat((90, 190, 245), 0.6, glow=0.35, wear=0.0),
              'glass': bl.mat((120, 110, 110), 0.05, glass=0.7, wear=0.0)}}


def pawn(P):
    # the foot: gold-rimmed enamel drum, an aqua stone at the front
    P.lathe(P.fit(0.0, 0.205, iters=12, tol=0.8), [(0.018, 'gold'), (0.06, 'body'), (0.075, 'gold'), (0.17, 'body'), (1.0, 'gold')], name='drum')
    for k in range(4):
        P.gem(P.seen(0.11, body='drum'), k * math.pi / 2, 0.03, 0.05, 'gem', body='drum')
    # gold wave scrolls round the drum between the stones
    for k in range(12):
        phi = (k + 0.5) * math.pi / 6
        if k % 3 == 1:
            continue
        pts = []
        for t in np.linspace(0, 1.6 * math.pi, 14):
            p0, N, T, U = P.frame(0.115 + 0.02 * math.sin(t) * (1 - t / 6), phi + 0.07 * (t / (1.6 * math.pi) - 0.5) * 2 + 0.02 * math.cos(t), 'drum')
            pts.append(p0 + N * 0.002)
        P.tube(pts, 'gold', 0.0028)
    # the flared stem with its stone, gold scrolls up it
    P.lathe(P.fit(0.2, 0.4, iters=12, tol=1.0), [(1.0, 'body')], name='body')
    for k in range(4):
        P.gem(P.seen(0.3), k * math.pi / 2, 0.042, 0.065, 'gem')
        for sgn in (-1, 1):
            P.meridian(k * math.pi / 2 + sgn * 0.35, 0.21, 0.39, 'gold', 0.0035)
    # the cup of eight shell petals holding the pearl
    prof = [(0.36, 0.07), (0.4, 0.145), (0.45, 0.215), (0.5, 0.262), (0.545, 0.292), (0.575, 0.306), (0.595, 0.3)]
    for k in range(8):
        petal(P, k * math.pi / 4 + math.pi / 8, 0.36, 0.59, 0.42, 0.012, 'shell', name='leaf', tip=0.07, prof=prof)
    for k in range(8):
        petal(P, k * math.pi / 4, 0.38, 0.565, 0.36, 0.012, 'shell', name='leaf2', tip=0.06,
              prof=[(h, r - 0.012) for h, r in prof])
    # the pearl
    R = 0.268 if P.side == 'w' else 0.277
    c = 1.0 - R
    P.lathe([(c - R * math.cos(t), R * math.sin(t)) for t in np.linspace(0, math.pi, 48)], [(1.0, 'pearl')], name='pearl')
    # nacre: a thin film over the pearl gives its rainbow sheen
    b = P.m('pearl').node_tree.nodes['Principled BSDF']
    if 'Thin Film Thickness' in b.inputs:
        b.inputs['Thin Film Thickness'].default_value = 420.0
        b.inputs['Thin Film IOR'].default_value = 1.5


def sweep(P, pts, radii, mat, sides=14, name='sweep'):
    """a tube through pts whose radius changes along it (a wave's curl, a branch narrowing)"""
    pts = [Vector(p) for p in pts]
    V, F = [], []
    n = len(pts)
    prev = None
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        a = prev if prev is not None else (Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0)))
        u = (a - t * a.dot(t)).normalized()
        prev = u
        v = t.cross(u)
        for k in range(sides):
            th = 2 * math.pi * k / sides
            V.append(tuple(p + (u * math.cos(th) + v * math.sin(th)) * radii[i]))
    for i in range(n - 1):
        for k in range(sides):
            a, b = i * sides + k, i * sides + (k + 1) % sides
            F.append([a, b, b + sides, a + sides])
    F.append(list(range(sides))[::-1])
    F.append([ (n - 1) * sides + k for k in range(sides)])
    return P.add(bl.make(name, V, F, [P.m(mat)], smooth=True))


def wave(P, phi, span, mat, n=17):
    """a breaking wave against the tower: a swell rising from the foot, curling over and in;
    made as a run of curls side by side across `span` radians, fullest in the middle"""
    path = [(0.16, 0.09), (0.19, 0.12), (0.215, 0.165), (0.226, 0.21), (0.218, 0.25), (0.198, 0.265), (0.184, 0.25), (0.19, 0.232)]
    rad = [0.036, 0.036, 0.03, 0.024, 0.017, 0.011, 0.007, 0.004]
    for a in np.linspace(-1, 1, n):
        env = math.cos(a * math.pi / 2) ** 0.7
        ang = phi + a * span / 2
        pts = []
        for r, h in path:
            rr = 0.16 + (r - 0.16) * env
            hh = 0.09 + (h - 0.09) * (0.55 + 0.45 * env)
            pts.append((rr * math.sin(ang), -rr * math.cos(ang), hh))
        sweep(P, pts, [x * (0.5 + 0.5 * env) for x in rad], mat, name='wave')


def coral(P, base, direction, length, radius, depth, mat, rng):
    """a branching coral: a narrowing branch that forks twice or three times"""
    d = Vector(direction).normalized()
    end = Vector(base) + d * length
    sweep(P, [Vector(base), Vector(base) + d * length * 0.5, end], [radius, radius * 0.85, radius * 0.7], mat, sides=8, name='coral')
    if depth > 0:
        for k in range(2):
            nd = (d + Vector((rng.uniform(-0.7, 0.7), rng.uniform(-0.7, 0.7), rng.uniform(0.0, 0.5)))).normalized()
            coral(P, end, nd, length * 0.72, radius * 0.72, depth - 1, mat, rng)


def rook(P):
    """the lighthouse: a stone drum, waves breaking and coral growing round a tapered tower, a
    lit window, the gallery and its rail, the lantern, a ribbed dome, a pearl on top"""
    P.lathe(P.fit(0.0, 0.095, iters=12, tol=0.8), [(0.012, 'gold'), (0.075, 'body'), (1.0, 'gold')], name='drum')
    for k in range(4):
        P.gem(P.seen(0.05, body='drum'), k * math.pi / 2, 0.028, 0.045, 'gem', body='drum')
    tower = [(0.09, 0.176), (0.3, 0.163), (0.45, 0.152), (0.56, 0.146), (0.565, 0.0)]
    P.lathe(wide(tower, OCT), [(1.0, 'body')], name='body', sides=8, phase=math.pi / 8)
    for k in range(8):
        P.meridian(math.pi / 8 + k * math.pi / 4, 0.1, 0.555, 'gold', 0.003)
    # the lit window (front and back) and the gold scrolls beside it
    for phi in (0.0, math.pi):
        p0, N, T, U = P.frame(0.42, phi)
        win = [p0 + T * x + U * y for x, y in [(-0.04, -0.06), (0.04, -0.06), (0.04, 0.03), (0.0, 0.065), (-0.04, 0.03)]]
        V = [tuple(v + N * 0.003) for v in win] + [tuple(v - N * 0.004) for v in win]
        F = [[0, 1, 2, 3, 4], [9, 8, 7, 6, 5]] + [[i, (i + 1) % 5, 5 + (i + 1) % 5, 5 + i] for i in range(5)]
        P.add(bl.make('window', V, F, [P.m('lamp')], smooth=False))
        P.tube([v + N * 0.005 for v in win], 'gold', 0.004, closed=True)
    # waves round the foot, coral up the sides
    for k in range(5):
        wave(P, k * 2 * math.pi / 5 + 0.35, 1.25, 'wave')
    rng = np.random.default_rng(7 if P.side == 'w' else 11)
    for phi in (1.35, -1.35, 2.3, -2.3):
        b = Vector((0.19 * math.sin(phi), -0.19 * math.cos(phi), 0.2))
        out = Vector((math.sin(phi), -math.cos(phi), 0.0))
        coral(P, b, out * 0.35 + Vector((0, 0, 1)), 0.075, 0.016, 3, 'coral', rng)
    # the gallery, its rail, the lantern of glass in gold frames, the cornice, the dome, the pearl
    P.lathe(P.fit(0.55, 0.6, iters=10, tol=0.8), [(1.0, 'body')], name='gallery')
    rr = P.r(0.59, 'gallery') - 0.006
    for k in range(32):
        t = k * 2 * math.pi / 32
        P.tube([Vector((rr * math.sin(t), -rr * math.cos(t), 0.595)), Vector((rr * math.sin(t), -rr * math.cos(t), 0.625))], 'gold', 0.0022)
    P.tube([Vector((rr * math.sin(t), -rr * math.cos(t), 0.626)) for t in np.linspace(0, 2 * math.pi, 65)[:-1]], 'gold', 0.003, closed=True)
    P.lathe([(0.62 + 0.04 - 0.04 * math.cos(t), 0.04 * math.sin(t) * (1.0 - 0.5 * t / math.pi)) for t in np.linspace(0, math.pi, 16)], [(1.0, 'lamp')], name='flame')
    P.lathe([(0.598, 0.0), (0.598, 0.07), (0.625, 0.05), (0.625, 0.0)], [(1.0, 'gold')], name='lampfoot')
    P.lathe(wide([(0.595, 0.0), (0.595, 0.134), (0.755, 0.134), (0.755, 0.0)], OCT), [(1.0, 'glass')], name='lantern', sides=8, phase=math.pi / 8)
    for k in range(8):
        t = math.pi / 8 + k * math.pi / 4
        r = 0.134 * OCT
        P.tube([Vector((r * math.sin(t), -r * math.cos(t), 0.6)), Vector((r * math.sin(t), -r * math.cos(t), 0.755))], 'gold', 0.005)
        # an arch over each pane
        fc = t + math.pi / 8
        a = 0.134 * math.cos(math.pi / 8) * OCT + 0.004
        hw = 0.134 * math.sin(math.pi / 8) * OCT * 0.85
        T = Vector((math.cos(fc), math.sin(fc), 0)); C = Vector((a * math.sin(fc), -a * math.cos(fc), 0.715))
        P.tube([C + T * hw * math.cos(u) + Vector((0, 0, 0.03 * math.sin(u))) for u in np.linspace(0, math.pi, 12)], 'gold', 0.003)
    P.lathe(P.fit(0.745, 0.8, iters=10, tol=0.8), [(0.77, 'body'), (1.0, 'gold')], name='cornice')
    rc = P.r(0.785, 'cornice')
    for k in range(12):
        t = k * math.pi / 6
        P.lathe([(0.0, 0.0)], [(1.0, 'pearl')], name='nop') if False else None
        c = Vector((rc * math.sin(t), -rc * math.cos(t), 0.8))
        sweep(P, [c, c + Vector((0, 0, 0.018))], [0.009, 0.004], 'gold', sides=8, name='crest')
    P.lathe(P.fit(0.795, 0.915, iters=10, tol=1.0), [(1.0, 'pearl')], name='dome')
    for k in range(8):
        P.meridian(k * math.pi / 4, 0.8, 0.9, 'gold', 0.0035, body='dome')
    P.lathe(P.fit(0.905, 1.0, iters=10, tol=0.8), [(0.93, 'gold'), (0.975, 'pearl'), (1.0, 'gold')], name='finial')


MODELS = {'p': pawn, 'r': rook}

# the carved pieces: plinth lathed, figure from the free model warped onto the cut-out
import bl as _bl  # noqa: E402
from sets.carve_bl import carved  # noqa: E402
for _s in MATS.values():
    _s.setdefault('enamel', _bl.mat((150, 70, 20), 0.3, coat=0.6))
    _s.setdefault('cloth', _bl.mat((35, 30, 160), 0.55))
    _s.setdefault('black', _bl.mat((18, 18, 22), 0.35, coat=0.4, wear=0.2))
    _s.setdefault('jade', _bl.mat((80, 140, 25), 0.3, coat=0.6))
YAW = {}   # side+type: the sculpt's turn in degrees where the best outline match faces it backwards
LINEUP = {'bb'}   # side+type whose sculpt from the lineup picture fits better
SEEDS = {'wk': 7, 'bk': 7}   # side+type -> another start for the free model where its first shape came out poor
PAINT = {'gold': 'gold', 'blue': 'enamel', 'red': 'cloth', 'dark': 'black', 'green': 'jade'}
RODS = {'k': [(0.3, 0.77)]}
for _t in ['k', 'q', 'b', 'n']:
    MODELS.setdefault(_t, lambda P: carved(P, [(0.15, 'gold'), (0.85, 'body'), (1.0, 'gold')], PAINT, hi=0.16, rod=RODS.get(P.t), seed=SEEDS.get(P.side + P.t), lineup=(P.side + P.t) in LINEUP, yaw=YAW.get(P.side + P.t)))
