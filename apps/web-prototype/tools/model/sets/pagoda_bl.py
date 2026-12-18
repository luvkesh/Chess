"""Pagoda modelled in Blender (bl.py) to the owner's lineup pictures (db8bfd70, 48120445,
383455ca): ivory porcelain with red lacquer and gold, and slate-blue lacquer with gold and
blue-lit windows. The cut-outs in pics/pagoda-ref are cut from those pictures themselves.
The pictures look down about twelve degrees.
  /opt/bv/bin/python tools/model/bl.py pagoda_bl OUT.jpg r wb"""
import math
import os

import numpy as np
from mathutils import Vector

import bl

from sets.pagoda import HEIGHTS as _H  # noqa: E402  game heights (per side there; the pack takes one per type)
HEIGHTS = _H
PICS = 'tools/model/pics/pagoda-ref'
TILT = 12.0
TRIPO = os.environ.get('TRIPO_DIR', '/mnt/project-files/set-remodel/trellis/pagoda-hero')   # hero-picture sculpts; LINEUP pieces use trellis/pagoda   # TRELLIS's sculpts (trellis_cpu.py)
DETAIL = 'tools/model/pics/pagoda'          # the hero pictures, sharper, laid onto the cut-outs

_GOLD = bl.mat((45, 160, 230), 0.22, 1.0)
MATS = {'w': {'body': bl.mat((196, 222, 238), 0.2, coat=0.7), 'gold': _GOLD,
              'red': bl.mat((30, 30, 150), 0.25, coat=0.7), 'roof': _GOLD,
              'lamp': bl.mat((60, 170, 250), 0.6, glow=0.35, wear=0.0),
              'dark': bl.mat((25, 30, 40), 0.4), 'gem': bl.mat((20, 20, 160), 0.05, glass=0.3, glow=0.25, wear=0.0),
              'warm': bl.mat((80, 170, 240), 0.3, coat=0.5, glow=0.3, wear=0.0)},
        'b': {'body': bl.mat((52, 36, 24), 0.3, coat=0.3, wear=0.15), 'gold': _GOLD,
              'red': bl.mat((110, 70, 40), 0.25, coat=0.7), 'roof': bl.mat((150, 92, 45), 0.35, coat=0.3, wear=0.15),
              'lamp': bl.mat((230, 130, 20), 0.6, glow=0.6, wear=0.0),
              'dark': bl.mat((40, 28, 20), 0.4), 'gem': bl.mat((170, 90, 10), 0.05, glass=0.3, glow=0.25, wear=0.0),
              'warm': bl.mat((52, 36, 24), 0.3, coat=0.3, wear=0.15)}}

OCT = 1.06
EXP = 1.6


def wide(prof, f):
    return [(h, r * f) for h, r in prof]


def octa(P, h0, h1, spans, name, f=OCT, **kw):
    """an eight-sided part, a face to the front, fitted to the outline"""
    return P.lathe(wide(P.fit(h0, h1, iters=12, tol=0.15, **kw), f), spans, name=name, sides=8, phase=math.pi / 8)


def roof(P, h0, h1, spans, name, lift=0.006, f=OCT, thick=0.014):
    """a pagoda roof: eight sloping sides whose eaves sweep up to their corners, a gold ridge down
    each corner ending in a curled tip"""
    # the outline gives the eave's reach and height and the roof's top; the roof itself is drawn:
    # a concave sweep from the top out to the eave, a thin edge, a flat soffit back in
    fit = wide(P.fit(h0, h1, iters=12, tol=0.15), f)
    i = int(np.argmax([r for _, r in fit]))
    rmax = fit[i][1]
    # the eave's height: where the outline first comes near its full reach (the widest rows are
    # the corner tips, which sweep up above the eave)
    i = next(j for j, (h, r) in enumerate(fit) if r >= 0.9 * rmax)
    he = fit[i][0]
    rin = min(r for h, r in fit if h > he) if i < len(fit) - 1 else rmax * 0.3
    rbot = min(r for h, r in fit if h < he) if i > 0 else rmax * 0.6
    ht = fit[-1][0]
    th = thick
    below = [(h, r) for h, r in fit if h < he - th - 0.004]
    prof = below + [(he - th, below[-1][1] if below else rbot), (he - th, rmax - 0.004), (he - th * 0.4, rmax), (he + th * 0.3, rmax - 0.002)]
    for t in np.linspace(0.04, 1, 14):
        prof.append((he + th * 0.3 + (ht - he - th * 0.3) * t ** EXP, rmax + (rin - rmax) * t))
    ob = P.lathe(prof, spans, name=name, segs=96)
    step = math.pi / 4

    def where(phi, h, r):
        fc = round(phi / step) * step
        d = phi - fc
        ro = r * math.cos(math.pi / 8) / math.cos(d)
        w = (abs(d) / (math.pi / 8)) ** 3
        s = max(0.0, (r - rin) / max(rmax - rin, 1e-6)) ** 2
        return ro, h + lift * w * s

    for v in ob.data.vertices:
        x, y, z = v.co
        r = math.hypot(x, y)
        if r < 1e-6:
            continue
        phi = math.atan2(x, -y)
        ro, z2 = where(phi, z, r)
        v.co = (ro * math.sin(phi), -ro * math.cos(phi), z2)
    ob.data.update()
    # a gold edge along the eave
    ring = []
    for phi in np.linspace(0, 2 * math.pi, 97)[:-1]:
        ro, z = where(phi, he - th * 0.35, rmax + 0.001)
        ring.append(Vector((ro * math.sin(phi), -ro * math.cos(phi), z)))
    P.tube(ring, 'gold', 0.004, closed=True)
    # the ridges: down each corner over the top surface, then a curl at the tip
    top = prof[len(below) + 3:]
    for k in range(8):
        phi = math.pi / 8 + k * step
        pts = []
        for h, r in top[::-1]:
            ro, z = where(phi, h, r)
            pts.append(Vector(((ro + 0.004) * math.sin(phi), -(ro + 0.004) * math.cos(phi), z + 0.004)))
        tip = pts[-1]
        out = Vector((math.sin(phi), -math.cos(phi), 0))
        pts += [tip + out * 0.008 + Vector((0, 0, 0.005)), tip + out * 0.011 + Vector((0, 0, 0.014))]
        P.tube(pts, 'gold', 0.0032)
    return ob


def windows(P, body, h0, h1, mat, faces, width=0.55, arch=True, frame='gold', bars=1):
    """an arched window on each of the given faces (0 the front, counting round) of an
    eight-sided part: glass a little proud of the face, a gold frame, a bar up the middle"""
    for k in faces:
        fc = k * math.pi / 4
        def pt(u, h, out):
            p0, N, T, U = P.frame(h, fc, body)
            half = P.frame(h, fc + math.pi / 8 * 0.999, body)[0]
            hw = (half - p0).length
            return p0 + T * (u * hw * width) + N * out
        n = 12
        hs = np.linspace(h0, h1, n)
        poly = [(-1, h) for h in hs] + ([(math.cos(t), h1 + (h1 - h0) * 0.18 * math.sin(t)) for t in np.linspace(math.pi, 0, 9)][1:-1] if arch else []) + [(1, h) for h in hs[::-1]]
        V = [tuple(pt(u, h, 0.0025)) for u, h in poly] + [tuple(pt(u, h, -0.004)) for u, h in poly]
        m = len(poly)
        F = [list(range(m)), list(range(2 * m - 1, m - 1, -1))] + [[i, (i + 1) % m, m + (i + 1) % m, m + i] for i in range(m)]
        P.add(bl.make('window', V, F, [P.m(mat)], smooth=False))
        P.tube([pt(u, h, 0.004) for u, h in poly], frame, 0.0035, closed=True)
        for j in range(bars):
            u = -1 + 2 * (j + 1) / (bars + 1)
            P.tube([pt(u, h0, 0.0035), pt(u, h1 + (h1 - h0) * 0.18 * math.sqrt(max(0, 1 - u * u)), 0.0035)], frame, 0.0025)


def quatrefoils(P, body, h, n, size, mat='gold', phase=0.0):
    """small gold four-lobed flowers round a turned part"""
    for k in range(n):
        phi = phase + k * 2 * math.pi / n
        p0, N, T, U = P.frame(h, phi, body)
        for du, dv in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            c = p0 + (T * du + U * dv) * size * 0.9 + N * 0.002
            P.tube([c - U * size * 0.35, c + U * size * 0.35], mat, size * 0.55)
        P.tube([p0 + N * 0.003 - U * size * 0.3, p0 + N * 0.003 + U * size * 0.3], mat, size * 0.5)


def rook(P):
    w = P.side == 'w'
    # the drum: gold, gold flowers round it
    P.lathe(P.fit(0.0, 0.135, iters=12, tol=0.15), [(1.0, 'gold')] if w else [(0.022, 'gold'), (0.112, 'body'), (1.0, 'gold')], name='drum')
    quatrefoils(P, 'drum', 0.06, 10, 0.022)
    # the bell over it, its lacquer band between gold rims, the broad ledge
    P.lathe(P.fit(0.13, 0.215, iters=12, tol=0.15), [(0.163, 'body'), (0.17, 'gold'), (0.198, 'red'), (1.0, 'gold')], name='bell')
    octa(P, 0.205, 0.26, [(0.235, 'body'), (1.0, 'gold')], 'ledge')
    # the tower: eight faces, gold up the corners and round it
    if w:
        octa(P, 0.255, 0.585, [(0.292, 'body'), (0.302, 'gold'), (1.0, 'warm')], 'body')
        windows(P, 'body', 0.33, 0.5, 'lamp', (0, 1, 7), bars=1)
    else:
        octa(P, 0.255, 0.505, [(0.292, 'body'), (0.302, 'gold'), (1.0, 'body')], 'body')
        for k, h in ((0, 0.36), (0, 0.43)):
            quatrefoils(P, 'body', h, 8, 0.01)
        roof(P, 0.5, 0.56, [(1.0, 'body')], 'eave0', lift=0.012)
        octa(P, 0.555, 0.64, [(1.0, 'body')], 'storey0')
        windows(P, 'storey0', 0.565, 0.615, 'lamp', (0, 1, 7), bars=1)
    for k in range(8):
        P.meridian(math.pi / 8 + k * math.pi / 4, 0.265, 0.5 if not w else 0.58, 'gold', 0.004)
    # the lower roof with its lacquer band, the little storey, the great roof, the finial
    roof(P, 0.58 if w else 0.635, 0.705, [(0.62 if w else 0.65, 'red'), (1.0, 'roof')], 'eave1', lift=0.006)
    octa(P, 0.7, 0.785, [(0.715, 'red'), (1.0, 'body')], 'storey')
    windows(P, 'storey', 0.71, 0.765, 'dark' if w else 'lamp', (0, 1, 7), bars=1)
    roof(P, 0.78, 0.915, [(0.8, 'red' if w else 'roof'), (1.0, 'roof')], 'eave2', lift=0.008)
    P.lathe(P.fit(0.905, 1.0, iters=10, tol=0.15), [(1.0, 'gold')], name='finial')


def petal(P, phi, h0, h1, half, thick, mat, name='petal', tip=0.1, edge='gold', prof=None, round_=0.0):
    """a leaf of a tulip (or a lobe of a cape): part of a turned outline (the picture's own reach
    at each height, or prof) spanning `half` radians either side of phi, `thick` deep, closing to
    a point over its top `tip` of height, its foot rounded up by round_ at the sides; a gold
    wire round its edge"""
    prof = prof or P.fit(h0, h1, iters=10, tol=0.2)
    hs = np.array([h for h, _ in prof])
    rs = np.array([r for _, r in prof])
    nH, nA = 40, 17

    def ang(h):
        return half * min(1.0, max(0.0, (h1 - h) / tip)) ** 0.7

    def at(i, j, dr=0.0, out=0.0):
        u = -1 + 2 * j / (nA - 1)
        hb = h0 + round_ * u * u
        h = hb + (h1 - hb) * i / (nH - 1)
        r = max(float(np.interp(h, hs, rs)) + dr + out, 0.004)
        t = phi + u * ang(h)
        return (r * math.sin(t), -r * math.cos(t), h)

    V, F = [], []
    for dr in (0.0, -thick):
        for i in range(nH):
            for j in range(nA):
                V.append(at(i, j, dr))
    n = nH * nA
    idx = lambda s_, i, j: s_ * n + i * nA + j
    for i in range(nH - 1):
        for j in range(nA - 1):
            F.append([idx(0, i, j), idx(0, i, j + 1), idx(0, i + 1, j + 1), idx(0, i + 1, j)])
            F.append([idx(1, i, j), idx(1, i + 1, j), idx(1, i + 1, j + 1), idx(1, i, j + 1)])
        for j in (0, nA - 1):
            F.append([idx(0, i, j), idx(0, i + 1, j), idx(1, i + 1, j), idx(1, i, j)])
    for j in range(nA - 1):
        F.append([idx(0, 0, j), idx(1, 0, j), idx(1, 0, j + 1), idx(0, 0, j + 1)])
        F.append([idx(0, nH - 1, j), idx(0, nH - 1, j + 1), idx(1, nH - 1, j + 1), idx(1, nH - 1, j)])
    ob = P.add(bl.make(name, V, F, [P.m(mat)], smooth=True, sharp=60))
    if edge:
        rim = [at(i, 0, out=0.001) for i in range(nH - 1, -1, -1)] + [at(0, j, out=0.001) for j in range(1, nA - 1)] + [at(i, nA - 1, out=0.001) for i in range(nH)]
        P.tube([Vector(p) for p in rim], edge, 0.0035)
    return ob


def bishop(P):
    w = P.side == 'w'
    # the drum, the bell with its lacquer band, the scalloped gold rim
    P.lathe(P.fit(0.0, 0.11, iters=12, tol=0.15), [(1.0, 'gold')] if w else [(0.02, 'gold'), (0.09, 'body'), (1.0, 'gold')], name='drum')
    quatrefoils(P, 'drum', 0.05, 10, 0.02)
    P.lathe(P.fit(0.105, 0.225, iters=12, tol=0.15), [(0.185, 'body'), (0.19, 'gold'), (0.212, 'red' if w else 'body'), (1.0, 'gold')], name='bell')
    rim = P.lathe(P.fit(0.215, 0.275, iters=12, tol=0.15), [(0.24, 'body'), (1.0, 'gold')], name='rim')
    for k in range(8):
        phi = k * math.pi / 4
        p0, N, T, U = P.frame(0.262, phi, 'rim')
        P.tube([p0 - T * 0.025, p0 + U * 0.02 + N * 0.004, p0 + T * 0.025], 'gold', 0.004)
    quatrefoils(P, 'bell', 0.15, 8, 0.012, phase=math.pi / 8)
    # the flared stem with gold flutes, the collar disc, the little cup
    P.lathe(P.fit(0.265, 0.47, iters=12, tol=0.8), [(1.0, 'body')], name='body')
    for k in range(8):
        P.meridian(k * math.pi / 4, 0.28, 0.45, 'gold', 0.003)
    P.lathe(P.fit(0.455, 0.505, iters=12, tol=0.15), [(1.0, 'gold')], name='collar')
    P.lathe(P.fit(0.5, 0.575, iters=12, tol=0.15), [(0.555, 'body'), (1.0, 'gold')], name='cup')
    # the tulip: two great leaves either side, the stone glowing in an inner flame between them
    for phi in (math.pi / 2, -math.pi / 2):
        petal(P, phi, 0.56, 0.935, 1.0, 0.05, 'body', tip=0.24)
        petal(P, phi, 0.6, 0.795, 0.9, 0.012, 'body', name='flame', tip=0.08,
              prof=[(0.6, 0.05), (0.64, 0.07), (0.68, 0.072), (0.72, 0.06), (0.76, 0.038), (0.785, 0.016), (0.795, 0.004)])
    prof = [(0.625, 0.0), (0.632, 0.02), (0.65, 0.038), (0.68, 0.045), (0.71, 0.04), (0.74, 0.026), (0.765, 0.008), (0.775, 0.0)]
    P.lathe(prof, [(1.0, 'gem')], name='stone')
    P.lathe([(0.77, 0.0), (0.772, 0.007), (0.8, 0.0)], [(1.0, 'gold')], name='stonetip')
    # the spire where the leaves meet
    for sgn in (-1, 1):
        P.tube([Vector((sgn * 0.072, 0, 0.92)), Vector((sgn * 0.03, 0, 0.95)), Vector((0, 0, 0.99))], 'gold' if not w else 'body', 0.008)
    P.lathe([(0.97, 0.0), (0.975, 0.01), (1.0, 0.0)], [(1.0, 'gold')], name='spire')


def pleat(ob, h0, h1, n, amp, phase=0.0):
    """folds pressed into a turned part between h0 and h1: n pleats, amp of its radius"""
    for v in ob.data.vertices:
        x, y, z = v.co
        if h0 <= z <= h1:
            r = math.hypot(x, y)
            if r < 1e-6:
                continue
            phi = math.atan2(x, -y)
            fade = math.sin(math.pi * (z - h0) / (h1 - h0)) ** 0.3
            k = 1 + amp * fade * math.cos(n * phi + phase)
            v.co = (x * k, y * k, z)
    ob.data.update()


def pawn(P):
    w = P.side == 'w'
    # the drum and its cap
    P.lathe(P.fit(0.0, 0.205, iters=12, tol=0.8),
            [(0.13, 'gold'), (0.19, 'body'), (1.0, 'gold')] if w else [(0.02, 'gold'), (0.12, 'body'), (0.135, 'gold'), (0.19, 'body'), (1.0, 'gold')], name='drum')
    quatrefoils(P, 'drum', 0.065, 10, 0.02)
    # the robe: a pleated skirt flaring over the drum, a smooth gown rising to the neck, and over
    # it a cape of four hanging lobes, open at the front
    skirt = P.fit(0.2, 0.345, iters=10, tol=1.5) + [(0.35, 0.2)]
    sk = P.lathe([(h, r * (0.98 if w else 1.02)) for h, r in skirt], [(0.3, 'red' if w else 'body'), (1.0, 'red' if w else 'body')], name='skirt')
    pleat(sk, 0.2, 0.345, 16, 0.035)
    P.tube([Vector((0.29 * math.sin(t), -0.29 * math.cos(t), 0.205)) for t in np.linspace(0, 2 * math.pi, 65)[:-1]], 'gold', 0.004, closed=True)
    gown = [(h, r * 0.82) for h, r in P.fit(0.2, 0.62, iters=10, tol=2.0)] + [(0.66, 0.11)]
    P.lathe(gown, [(0.36, 'red' if w else 'lamp'), (1.0, 'red' if w else 'body')], name='body')
    lo = 0.355 if w else 0.33
    lobe = [(h, r + 0.002) for h, r in P.fit(lo, 0.62, iters=10, tol=1.5)]
    for phi in (0.96, -0.96, math.pi - 0.96, -math.pi + 0.96):
        petal(P, phi, lobe[0][0], lobe[-1][0], 0.55, 0.012, 'body', name='lobe', tip=0.02, prof=lobe, round_=0.04)
    # the ruff at the neck, the gold dish, the ball
    P.lathe(P.fit(0.6, 0.7, iters=12, tol=1.0), [(0.62, 'gold'), (1.0, 'body')], name='ruff')
    P.lathe(P.fit(0.68, 0.815, iters=12, tol=0.8), [(1.0, 'gold')], name='dish')
    R, c = 0.156, 0.843
    P.lathe([(c - R * math.cos(t), R * math.sin(t)) for t in np.linspace(0.25, math.pi, 30)], [(1.0, 'body')], name='ball')
    P.lathe([(0.99, 0.0), (0.992, 0.012), (1.0, 0.0)], [(1.0, 'gold')], name='knob')
    if not w:
        P.gem(P.seen(0.79, body='dish'), 0.0, 0.035, 0.05, 'gold', cut='kite', bezel=None, body='dish', upright=1.0)


MODELS = {'r': rook, 'b': bishop, 'p': pawn}

# the carved pieces: plinth lathed, figure from the free model warped onto the cut-out
import bl as _bl  # noqa: E402
from sets.carve_bl import carved  # noqa: E402
for _s in MATS.values():
    _s.setdefault('enamel', _bl.mat((150, 70, 20), 0.3, coat=0.6))
    _s.setdefault('cloth', _bl.mat((35, 30, 160), 0.55))
    _s.setdefault('black', _bl.mat((18, 18, 22), 0.35, coat=0.4, wear=0.2))
    _s.setdefault('jade', _bl.mat((80, 140, 25), 0.3, coat=0.6))
YAW = {}   # side+type: the sculpt's turn in degrees where the best outline match faces it backwards
LINEUP = {'wn'}   # side+type whose sculpt from the lineup picture fits better
SEEDS = {'wk': 7}   # side+type -> another start for the free model where its first shape came out poor
PAINT = {'gold': 'gold', 'blue': 'enamel', 'red': 'cloth', 'dark': 'black', 'green': 'jade'}
for _t in ['k', 'q', 'n']:
    MODELS.setdefault(_t, lambda P: carved(P, [(0.2, 'gold'), (0.8, 'body'), (1.0, 'gold')], PAINT, seed=SEEDS.get(P.side + P.t), lineup=(P.side + P.t) in LINEUP, yaw=YAW.get(P.side + P.t)))
