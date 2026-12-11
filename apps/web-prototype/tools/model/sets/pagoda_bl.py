"""Pagoda modelled in Blender (bl.py) to the owner's lineup pictures (db8bfd70, 48120445,
383455ca): ivory porcelain with red lacquer and gold, and slate-blue lacquer with gold and
blue-lit windows. The cut-outs in pics/pagoda-ref are cut from those pictures themselves.
The pictures look down about twelve degrees.
  /opt/bv/bin/python tools/model/bl.py pagoda_bl OUT.jpg r wb"""
import math

import numpy as np
from mathutils import Vector

import bl

PICS = 'tools/model/pics/pagoda-ref'
TILT = 12.0
DETAIL = 'tools/model/pics/pagoda'          # the hero pictures, sharper, laid onto the cut-outs

_GOLD = bl.mat((45, 160, 230), 0.22, 1.0)
MATS = {'w': {'body': bl.mat((196, 222, 238), 0.2, coat=0.7), 'gold': _GOLD,
              'red': bl.mat((30, 30, 150), 0.25, coat=0.7), 'roof': _GOLD,
              'lamp': bl.mat((60, 170, 250), 0.6, glow=0.35, wear=0.0),
              'dark': bl.mat((25, 30, 40), 0.4), 'gem': bl.gem((40, 30, 200)),
              'warm': bl.mat((80, 170, 240), 0.3, coat=0.5, glow=0.3, wear=0.0)},
        'b': {'body': bl.mat((52, 36, 24), 0.3, coat=0.3, wear=0.15), 'gold': _GOLD,
              'red': bl.mat((110, 70, 40), 0.25, coat=0.7), 'roof': bl.mat((150, 92, 45), 0.35, coat=0.3, wear=0.15),
              'lamp': bl.mat((230, 130, 20), 0.6, glow=0.6, wear=0.0),
              'dark': bl.mat((40, 28, 20), 0.4), 'gem': bl.gem((240, 160, 40)),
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


MODELS = {'r': rook}
