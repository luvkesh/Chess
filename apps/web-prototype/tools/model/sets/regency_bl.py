"""Regency Gilt modelled in Blender (bl.py) to the owner's chosen design picture (picked 2026-11-26,
/mnt/project-files/set-remodel/designs/regency.jpg): glazed ivory porcelain and black lacquer,
polished gold, fluted columns, carved acanthus bands, open gold crowns. The cut-outs in
pics/regency-ref are cut from the 12 picked design pictures.
  /opt/bv/bin/python tools/model/bl.py regency_bl OUT.jpg q w"""
import math

import numpy as np

import bl

PICS = 'tools/model/pics/regency-ref'
TILT = 8.0
STRAIGHTEN = True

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


def _blob(P, c, frame, radii, mat, n=16):
    """an ellipsoid (a carved lobe, a pearl, a drop) at c; frame (T, N, U); radii along them"""
    T, N, U = frame
    a, b, h = radii
    V, F = [], []
    us, vs = n, n // 2
    for j in range(vs + 1):
        th = math.pi * j / vs - math.pi / 2
        for i in range(us):
            ph = 2 * math.pi * i / us
            x, y, z = math.cos(th) * math.cos(ph), math.cos(th) * math.sin(ph), math.sin(th)
            V.append(tuple(c + T * (a * x) + N * (b * y) + U * (h * z)))
    for j in range(vs):
        for i in range(us):
            i2 = (i + 1) % us
            F.append((j * us + i, j * us + i2, (j + 1) * us + i2, (j + 1) * us + i))
    return P.add(bl.make('blob', V, F, [P.m(mat)]))


def lobes(P, h, n, a, b, c, mat='body', body='body', phase=0.0, out=0.0, sink=0.78):
    """n carved lobes round a band at height h: each an ellipsoid half sunk into the surface"""
    for k in range(n):
        phi = phase + k * 2 * math.pi / n
        Pn, N, T, U = P.frame(h, phi, body)
        _blob(P, Pn + N * (b * (1 - 2 * sink) + out), (T, N, U), (a, b, c), mat)


def flutes(P, h0, h1, n, depth, body='body', mat='body', radius=None):
    """fluting: n rounded ridges up a column between h0 and h1 (between them the flutes read as
    channels)"""
    r = radius or depth
    for k in range(n):
        P.meridian(k * 2 * math.pi / n + math.pi / n, h0, h1, mat, r, body=body, proud=0.05)


def fluted(P, prof, h0, h1, n, depth, mat='body', end=0.012, segs=256):
    """a fluted column between h0 and h1: n concave channels round it (true geometry), each
    rounding off at its ends over `end`; the turned parts above and below meet its rims"""
    hs = [h for h, _ in prof if h0 < h < h1]
    hs = [h0] + hs + [h1]
    V, F = [], []
    for h in hs:
        R = bl.radius(prof, h)
        e = min(1.0, (h - h0) / end, (h1 - h) / end)
        e = e * e * (3 - 2 * e)
        for i in range(segs):
            phi = 2 * math.pi * i / segs
            u = (phi * n / (2 * math.pi)) % 1.0
            d = depth * e * max(0.0, math.sin(math.pi * min(1.0, max(0.0, (u - 0.08) / 0.84)))) ** 0.7
            r = R - d
            V.append((r * math.sin(phi), -r * math.cos(phi), h))
    for j in range(len(hs) - 1):
        for i in range(segs):
            i2 = (i + 1) % segs
            F.append((j * segs + i, j * segs + i2, (j + 1) * segs + i2, (j + 1) * segs + i))
    return P.add(bl.make('flutes', V, F, [P.m(mat)], smooth=True, sharp=60))


def body(P, prof, spans, cuts):
    """the turned body with fluted stretches: cuts [(h0, h1, n, depth)]"""
    edges = [0.0]
    for a, b, *_ in cuts:
        edges += [a, b]
    edges.append(prof[-1][0])
    parts = [(edges[i], edges[i + 1]) for i in range(0, len(edges), 2)]
    for i, (a, b) in enumerate(parts):
        seg = [(h, r) for h, r in prof if a <= h <= b]
        if seg[0][0] > a:
            seg.insert(0, (a, bl.radius(prof, a)))
        if seg[-1][0] < b:
            seg.append((b, bl.radius(prof, b)))
        P.lathe(seg, [(t, m) for t, m in spans if t > a] or [(1.0, spans[-1][1])], name='body' if i == 0 else f'body{i}',
                close=(i == 0, i == len(parts) - 1))
    P.bodies['body'] = {'prof': prof, 'sides': 0, 'phase': 0.0}
    for a, b, n, d in cuts:
        fluted(P, prof, a, b, n, d)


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


def _surf(P, body, h, phi, out):
    Pn, N, _, _ = P.frame(h, phi, body)
    return Pn + N * out


def leaf(P, h0, h1, phi, half_w, mat='gold', depth=0.006, body='body', lean=0.0, vein=True, shape=0.7, nv=24, nu=9):
    """an acanthus leaf raised on a turned part: from h0 up to its tip at h1 at angle phi,
    half_w its half width (heights, round the surface), a central vein; lean bends its tip
    sideways (radians)"""
    V, F = [], []
    R = max(P.r((h0 + h1) / 2, body), 0.02)
    for top in (0, 1):
        for i in range(nv):
            v = i / (nv - 1)
            w = half_w * math.sin(math.pi * min(v, 0.999)) ** shape * (1 - 0.3 * v)
            for j in range(nu):
                u = -1 + 2 * j / (nu - 1)
                h = h0 + v * (h1 - h0)
                ph = phi + (u * w) / R + lean * v ** 2
                bump = depth * (1 - u * u) ** 0.5 * math.sin(math.pi * min(v, 0.999)) ** 0.3
                V.append(tuple(_surf(P, body, h, ph, (bump if top else 0.0) - depth * 0.3)))
    off = nv * nu
    for i in range(nv - 1):
        for j in range(nu - 1):
            a = i * nu + j
            F.append((off + a, off + a + 1, off + a + nu + 1, off + a + nu))
            F.append((a, a + nu, a + nu + 1, a + 1))
    ob = P.add(bl.make('leaf', V, F, [P.m(mat)]))
    if vein:
        P.tube([_surf(P, body, h0 + v * (h1 - h0), phi + lean * v ** 2, depth * 0.9) for v in np.linspace(0.05, 0.9, 16)],
               mat, depth * 0.35)
    return ob


def scroll(P, h, phi, size, mat='gold', wire=0.0035, body='body', turns=1.4, flip=1):
    """a C-scroll of gold wire on a part: a spiral curling in, centred at height h, angle phi"""
    R = max(P.r(h, body), 0.02)
    pts = []
    for t in np.linspace(0, 1, 40):
        a = flip * (2 * math.pi * turns * t)
        rr = size * (1 - 0.75 * t)
        pts.append(_surf(P, body, h + rr * math.sin(a), phi + rr * math.cos(a) / R, wire * 0.4))
    return P.tube(pts, mat, wire)


def drops(P, h, n, size, mat, body='body', phase=0.0):
    """pearls hanging below a bead"""
    for k in range(n):
        phi = phase + k * 2 * math.pi / n
        Pn, N, T, U = P.frame(h, phi, body)
        _blob(P, Pn + N * size * 0.3, (T, N, U), (size * 0.8, size * 0.8, size), mat)


# ------------------------------------------------------------------ pieces
def queen(P):
    recentre(P)
    # the turned body up to the collar under the crown
    prof = fit(P, 0.0, 0.76)
    body(P, prof, [(0.016, 'gold'), (0.098, 'body'), (0.112, 'gold'), (0.172, 'body'), (0.19, 'gold'),
                   (0.452, 'body'), (0.462, 'gold'), (0.52, 'body'), (0.585, 'gold'), (0.70, 'body'), (1.0, 'gold')],
         [(0.198, 0.445, 20, 0.012), (0.592, 0.695, 14, 0.008)])
    # carving: acanthus lobes on the lower band and the capital, scrolls on the gold collar
    lobes(P, 0.142, 10, 0.036, 0.016, 0.026)
    lobes(P, 0.142, 10, 0.012, 0.014, 0.012, out=0.012)
    lobes(P, 0.494, 10, 0.034, 0.014, 0.022)
    lobes(P, 0.494, 10, 0.011, 0.012, 0.011, out=0.011)
    lobes(P, 0.57, 10, 0.022, 0.012, 0.014, mat='gold', phase=math.pi / 10)
    drops(P, 0.088, 16, 0.012, 'pearl')
    P.ring(0.106, 0.01, mat='gold', out=0.004)
    # fluting on the column and the neck
    # the collar's rings
    P.ring(0.712, 0.012, mat='gold', out=0.003)
    P.ring(0.745, 0.01, mat='gold', out=0.003)
    # the crown: an ivory bud inside, open gold leaf points round it, arches to the finial
    bud = [(0.755, 0.0), (0.755, 0.06), (0.78, 0.075), (0.82, 0.07), (0.855, 0.05), (0.88, 0.022), (0.892, 0.0)]
    P.lathe(bud, [(1.0, 'body')], name='bud')
    fret(P, 0.758, 0.9, 0.08, 0.094, 8, 0.2, curl=0.014)
    P.ring(0.762, 0.012, body='bud', mat='gold', out=0.0, r=0.082)
    for k in range(4):
        phi = k * math.pi / 2 + math.pi / 4
        pts = []
        for t in np.linspace(0, 1, 30):
            R = 0.07 * math.sin(math.pi * (1 - t) / 2) ** 0.8
            h = 0.775 + 0.135 * math.sin(math.pi * t / 2)
            pts.append((R * math.sin(phi), -R * math.cos(phi), h))
        P.tube(pts, 'gold', 0.007)
    fin = [(0.89, 0.0), (0.89, 0.022)] + P.fit(0.905, 1.0, core=True)
    P.lathe(fin, [(1.0, 'gold')], name='finial')



def king(P):
    recentre(P)
    pal = PALETTE[P.side]
    prof = fit(P, 0.0, 0.765)
    body(P, prof, [(0.012, 'gold'), (0.08, 'body'), (0.172, 'body'), (0.19, 'gold'), (0.47, 'body'), (0.53, 'body'),
                   (0.548, 'gold'), (0.59, 'gold'), (0.72, 'body'), (1.0, 'gold')],
         [(0.195, 0.465, 20, 0.012)])
    # carving: scrolls and rosettes on the lower band, the capital's frieze, gold leaves at the neck
    lobes(P, 0.13, 8, 0.04, 0.016, 0.034)
    lobes(P, 0.13, 8, 0.013, 0.014, 0.013, out=0.012, phase=0.0)
    lobes(P, 0.5, 12, 0.03, 0.012, 0.016)
    lobes(P, 0.57, 6, 0.02, 0.014, 0.02, mat='gold', phase=math.pi / 6)
    P.ring(0.185, 0.012, mat='gold', out=0.003)
    P.relief(pal, 'gold', (0.6, 0.7, -0.06, 0.06), 'gold', depth=0.006, repeat=2)
    # the crown band with its pearls
    for k in range(24):
        Pn, N, T, U = P.frame(0.74, k * math.pi / 12)
        _blob(P, Pn + N * 0.004, (T, N, U), (0.007, 0.007, 0.007), 'gold')
    # the crown: a flared gold cup, eight open points standing round its rim, four arches
    # rising inside them to the orb
    R0 = bl.radius(prof, 0.758)
    cup = [(0.752, 0.0), (0.752, R0 - 0.004), (0.775, R0 + 0.012), (0.795, R0 + 0.026), (0.8, R0 + 0.026),
           (0.8, R0 + 0.012), (0.78, R0 - 0.01), (0.78, 0.0)]
    P.lathe(bl.fillet(cup, 0.003), [(1.0, 'gold')], name='cup')
    P.ring(0.797, 0.008, body='cup', mat='gold', out=0.0, r=R0 + 0.026)
    fret(P, 0.798, 0.885, R0 + 0.022, R0 + 0.03, 8, 0.17, curl=0.012, wire=0.0065)
    for k in range(4):
        phi = k * math.pi / 2 + math.pi / 4
        pts = []
        for t in np.linspace(0, 1, 30):
            R = (R0 + 0.012) * math.cos(math.pi * t / 2) ** 0.8 + 0.008
            h = 0.8 + 0.1 * math.sin(math.pi * t / 2) ** 1.3
            pts.append((R * math.sin(phi), -R * math.cos(phi), h))
        P.tube(pts, 'gold', 0.008)
    cap = [(0.78, 0.0), (0.78, R0 - 0.02), (0.82, R0 - 0.035), (0.86, R0 - 0.07), (0.885, 0.025), (0.895, 0.0)]
    P.lathe(cap, [(1.0, 'gold')], name='cap')
    # the orb and the cross
    P.lathe([(0.895, 0.0), (0.895, 0.02), (0.905, 0.028), (0.918, 0.022), (0.925, 0.0)], [(1.0, 'gold')], name='orb')
    P.tube([(0, 0, 0.92), (0, 0, 1.0)], 'gold', 0.011)
    P.tube([(-0.035, 0, 0.965), (0.035, 0, 0.965)], 'gold', 0.011)


def bishop(P):
    recentre(P)
    pal = PALETTE[P.side]
    prof = fit(P, 0.0, 0.88)
    prof = [(h, r) for h, r in prof if h < 0.55] + soft([(h, r) for h, r in prof if h >= 0.55], 6)
    body(P, prof, [(0.03, 'gold'), (0.175, 'body'), (0.19, 'gold'), (0.45, 'body'), (0.53, 'body'), (0.545, 'gold'),
                   (0.85, 'body'), (1.0, 'gold')], [])
    for k in range(8):
        phi = k * math.pi / 4
        leaf(P, 0.2, 0.42, phi, 0.035, depth=0.007)
        leaf(P, 0.2, 0.33, phi + math.pi / 8, 0.022, depth=0.005)
    for k in range(4):
        phi = k * math.pi / 2
        leaf(P, 0.6, 0.8, phi, 0.022, depth=0.006)
        leaf(P, 0.56, 0.66, phi, 0.03, depth=0.005)
        for sgn in (-1, 1):
            scroll(P, 0.72, phi + sgn * 0.17, 0.018, flip=sgn)
    # swags round the mitre's foot
    for k in range(8):
        a = k * math.pi / 4
        P.tube([_surf(P, 'body', 0.6 - 0.025 * math.sin(math.pi * t), a + t * math.pi / 4, 0.002) for t in np.linspace(0, 1, 20)],
               'gold', 0.004)
    lobes(P, 0.49, 10, 0.03, 0.014, 0.03)
    # gores down the mitre
    for k in range(12):
        P.meridian(k * math.pi / 6 + math.pi / 12, 0.56, 0.84, 'body', 0.005)
    P.lathe([(0.875, 0.0)] + P.fit(0.88, 1.0, core=True), [(0.9, 'gold'), (1.0, 'gold')], name='finial')


def pawn(P):
    recentre(P)
    pal = PALETTE[P.side]
    prof = fit(P, 0.0, 0.70)
    body(P, prof, [(0.03, 'gold'), (0.505, 'body'), (0.52, 'gold'), (0.575, 'body'), (0.59, 'gold'), (0.68, 'body'),
                   (1.0, 'gold')], [(0.595, 0.675, 16, 0.009)])
    # gores at the foot of the bulb, gold scrolls round its shoulder
    for k in range(14):
        P.meridian(k * math.pi / 7, 0.2, 0.36, 'body', 0.006)
    for k in range(8):
        phi = k * math.pi / 4
        scroll(P, 0.44, phi - 0.12, 0.028, wire=0.005, flip=1)
        scroll(P, 0.44, phi + 0.12, 0.028, wire=0.005, flip=-1)
        leaf(P, 0.4, 0.49, phi + math.pi / 8, 0.02, depth=0.006)
    lobes(P, 0.145, 16, 0.012, 0.006, 0.008)
    tr = P.trace(0.70, 1.0)
    R = max(r for _, r in tr)
    c = 1.0 - R
    ball = [(c - R * math.cos(a), R * math.sin(a)) for a in np.linspace(0, math.pi, 60)]
    ball = [(max(h, 0.685), r) for h, r in ball if h >= 0.685 or r < 0.06]
    ball = [(0.685, 0.0)] + [p for p in ball if p[0] > 0.685] if ball[0][0] > 0.685 else ball
    P.lathe(ball, [(1.0, 'body')], name='ball')
    for phi in (0.0, math.pi):
        P.gem(0.85, phi, 0.045, 0.075, 'body', body='ball', bezel='gold', rise=0.12, rim=0.25)
        leaf(P, 0.815, 0.885, phi, 0.014, body='ball', depth=0.005)


def rook(P):
    recentre(P)
    pal = PALETTE[P.side]
    prof = fit(P, 0.0, 0.86)
    body(P, prof, [(0.02, 'gold'), (0.7, 'body'), (1.0, 'body')], [])
    # acanthus leaves round the column's foot, curling out
    for k in range(10):
        phi = k * math.pi / 5
        leaf(P, 0.2, 0.37, phi, 0.06, mat='body', depth=0.03, vein=False, shape=0.5)
        leaf(P, 0.21, 0.31, phi + math.pi / 10, 0.04, mat='body', depth=0.022, vein=False, shape=0.5)
    # arched panels up the column: raised frames, a gold scroll pair and a pearl in each
    for k in range(10):
        a = k * math.pi / 5 + math.pi / 10
        w = 0.135
        side = [(h, a - w) for h in np.linspace(0.37, 0.63, 12)]
        arch = [(0.63 + 0.035 * math.sin(math.pi * t), a - w + 2 * w * t) for t in np.linspace(0, 1, 14)]
        side2 = [(h, a + w) for h in np.linspace(0.63, 0.37, 12)]
        P.tube([_surf(P, 'body', h, ph, 0.002) for h, ph in side + arch + side2], 'body', 0.0055)
        for hh in (0.43, 0.53):
            scroll(P, hh, a - 0.05, 0.024, wire=0.0042, flip=1)
            scroll(P, hh, a + 0.05, 0.024, wire=0.0042, flip=-1)
        P.tube([_surf(P, 'body', h, a + 0.02 * math.sin(h * 60), 0.002) for h in np.linspace(0.39, 0.6, 20)], 'gold', 0.0042)
        Pn, N, T, U = P.frame(0.6, a)
        _blob(P, Pn + N * 0.004, (T, N, U), (0.008, 0.008, 0.008), 'pearl')
    # the bead ring and the battlements
    for k in range(24):
        Pn, N, T, U = P.frame(0.735, k * math.pi / 12)
        _blob(P, Pn - N * 0.008, (T, N, U), (0.018, 0.02, 0.03), 'body')
    R = bl.radius(prof, 0.85)
    top = [(0.855, 0.0), (0.855, R), (1.0, R), (1.0, R - 0.05), (0.92, R - 0.05), (0.92, 0.0)]
    P.lathe(top, [(1.0, 'body')], name='top')
    P.notches('top', 0.925, [k * math.pi / 6 + math.pi / 12 for k in range(12)], 0.05, inner=R - 0.05, round_=0.008)


MODELS = {'k': king, 'q': queen, 'b': bishop, 'r': rook, 'p': pawn}


def gold_rows(P, h0, h1, share=0.45, band=0.3, step=0.004, min_len=0.008, sat=90, hue=(8, 34), body='body'):
    """spans for P.lathe read from the picture: each height's middle strip (band x the outline's
    half width either side of the axis) is gold where more than `share` of it is saturated
    yellow-orange; runs shorter than min_len are merged into their neighbours"""
    import cv2
    pic = P.pic
    hsv = cv2.cvtColor(pic.crop, cv2.COLOR_BGR2HSV)
    hs = np.arange(h0, h1 + 1e-9, step)
    lab = []
    for h in hs:
        r = int(round(float(pic.row(h))))
        w = max(2, int(pic.width(h) * pic.px() * band))
        a = int(pic.axis)
        px = hsv[max(r - 1, 0):r + 2, max(a - w, 0):a + w + 1].reshape(-1, 3)
        mk = pic.mask[max(r - 1, 0):r + 2, max(a - w, 0):a + w + 1].reshape(-1) > 0
        px = px[mk]
        g = ((px[:, 0] >= hue[0]) & (px[:, 0] <= hue[1]) & (px[:, 1] >= sat) & (px[:, 2] > 50)).mean() if len(px) else 0
        lab.append('gold' if g > share else body)
    runs = []
    for h, l in zip(hs, lab):
        if runs and runs[-1][1] == l:
            runs[-1][0] = h
        else:
            runs.append([h, l])
    changed = True
    while changed and len(runs) > 1:
        changed = False
        prev = h0
        for i, (top, l) in enumerate(runs):
            if top - prev < min_len:
                if i + 1 < len(runs):
                    runs.pop(i)
                else:
                    runs[i - 1][0] = top
                    runs.pop(i)
                changed = True
                break
            prev = top
    runs[-1][0] = 1.0
    return [(t, l) for t, l in runs]
