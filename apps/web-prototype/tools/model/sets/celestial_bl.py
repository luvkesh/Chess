"""Celestial Night modelled in Blender (bl.py) to the design pictures the owner approved
2026-12-10 (/mnt/project-files/set-remodel/designs/celestial.jpg): moon-white marble and night-blue
lacquer, gold stars, star finials, a starry glass orb. Cut-outs in pics/celestial-ref. The queen
(a figure) waits for the kit's figure fitting, like the knights.
  /opt/bv/bin/python tools/model/bl.py celestial_bl OUT.jpg kbrp wb"""
import math

import numpy as np

import bl
from regency_bl import recentre, soft, horse, steed  # noqa: F401  (the Group 6 sets' shared helpers)

PICS = 'tools/model/pics/celestial-ref'
TILT = 8.0
STRAIGHTEN = True
TRIPO = '/mnt/project-files/set-remodel/trellis/celestial'
DETAIL = 'tools/model/pics/celestial-ref'       # the design pictures themselves (figure() needs them)

_MOON = bl.mat((235, 238, 240), 0.15, coat=0.7,
               veins={'colour': (190, 200, 215), 'scale': 0.25, 'width': 0.01, 'amount': 0.4, 'warp': 0.5})
_NIGHT = bl.mat((90, 30, 18), 0.12, coat=0.9)
_GOLD = bl.mat((70, 180, 235), 0.2, 1.0)
_ORB = bl.mat((120, 70, 40), 0.02, glass=0.6, coat=1.0, ior=1.45, wear=0.0)
MATS = {'w': {'body': _MOON, 'gold': _GOLD, 'gem': bl.gem((150, 130, 20)), 'ruby': bl.gem((40, 30, 190)), 'orb': _ORB},
        'b': {'body': _NIGHT, 'gold': _GOLD, 'gem': bl.gem((150, 130, 20)), 'ruby': bl.gem((40, 30, 190)), 'orb': _ORB}}


def fit(P, h0, h1, sigma=2.0, **kw):
    return soft(P.fit(h0, h1, tol=1.5, **kw), sigma)


def star(P, h, phi, size, body='body', depth=0.006, mat='gold', points=5):
    """a raised five-point gold star on a part"""
    R = max(P.r(h, body), 0.02)
    out = []
    for i in range(points * 2):
        a = math.pi / 2 + i * math.pi / points
        r = size if i % 2 == 0 else size * 0.42
        out.append((h + r * math.sin(a), phi + r * math.cos(a) / R))
    n = len(out)
    V = [tuple(P.surf(hh, pp, -depth * 0.3, body=body)) for hh, pp in out] + [tuple(P.surf(h, phi, -depth * 0.3, body=body))]
    V += [tuple(P.surf(hh, pp, depth * 0.4, body=body)) for hh, pp in out] + [tuple(P.surf(h, phi, depth, body=body))]
    F = []
    c0, c1 = n, 2 * n + 1
    for i in range(n):
        j = (i + 1) % n
        F.append((c0, j, i))
        F.append((c1, n + 1 + i, n + 1 + j))
        F.append((i, j, n + 1 + j, n + 1 + i))
    return P.add(bl.make('star', V, F, [P.m(mat)], smooth=False))


def finial_star(P, h0, size):
    """the gold star on top: its outline cut from the picture above h0 (so it ends where the
    picture's does), a short post under it"""
    P.tube([(0, 0, h0 - 0.01), (0, 0, h0 + 0.03)], 'gold', 0.008)
    return P.plate(h0, 1.0, 0.022, 'gold')


def _old_finial_star(P, h0, size):
    P.tube([(0, 0, h0), (0, 0, h0 + size)], 'gold', 0.008)
    pts = []
    for i in range(8):
        a = math.pi / 2 + i * math.pi / 4
        r = size if i % 2 == 0 else size * 0.35
        pts.append((r * math.cos(a), r * math.sin(a)))
    zc = h0 + size * 1.6
    V = [(x, -0.006, zc + y) for x, y in pts] + [(0, -0.014, zc)] + [(x, 0.006, zc + y) for x, y in pts] + [(0, 0.014, zc)]
    n = len(pts)
    F = []
    for i in range(n):
        j = (i + 1) % n
        F.append((n, i, j))
        F.append((2 * n + 1, n + 1 + j, n + 1 + i))
        F.append((i, n + 1 + i, n + 1 + j, j))
    P.add(bl.make('fstar', V, F, [P.m('gold')], smooth=False))


def king(P):
    recentre(P)
    prof = fit(P, 0.0, 0.84)
    tr = P.trace(0.45, 0.84)
    Ro = max(r for _, r in tr)
    hc = [h for h, r in tr if r == Ro][0]
    lo, hi = hc - Ro * 0.8, hc + Ro * 0.8
    spans = [(t, m) for t, m in P.gold_rows(0.0, lo) if t < lo] + [(lo, 'gold'), (hi, 'orb'), (1.0, 'gold')]
    P.lathe(prof, spans)
    # the orb's gold frame: a ring round its middle and four hoops over it, gold stars in the glass
    P.ring(hc, 0.012, mat='gold', out=0.003)
    for k in range(2):
        pts = []
        for t in np.linspace(-math.pi / 2, math.pi / 2 + math.pi, 80):
            h = hc + Ro * 0.98 * math.sin(t)
            x = Ro * 1.0 * math.cos(t)
            phi = k * math.pi / 2 + math.pi / 4
            pts.append((x * math.cos(phi), x * math.sin(phi), h))
        P.tube(pts, 'gold', 0.004)
    finial_star(P, 0.84, 0.045)


def bishop(P):
    recentre(P)
    prof = fit(P, 0.0, 0.88)
    P.lathe(prof, P.gold_rows(0.0, 0.88))
    P.gem(P.seen(0.62), 0.0, 0.03, 0.04, 'gem', cut='round', bezel='gold')
    P.gem(P.seen(0.62), math.pi, 0.03, 0.04, 'gem', cut='round', bezel='gold')
    for i in range(10):
        P.gem(0.4, i * math.pi / 5, 0.012, 0.012, 'ruby', cut='round', bezel='gold')
    finial_star(P, 0.88, 0.045)


def rook(P):
    recentre(P)
    tr = P.trace(0.5, 1.0)
    Rm = max(r for _, r in tr)
    top = max(h for h, r in tr if r > 0.6 * Rm)
    prof = fit(P, 0.0, top)
    R = bl.radius(prof, top - 0.02)
    head = [(h, r) for h, r in prof if h <= top - 0.01] + [(top, R), (top, R - 0.05), (top - 0.1, R - 0.05), (top - 0.1, 0.0)]
    P.lathe(head, [(t, m) for t, m in P.gold_rows(0.0, 0.2)] + [(1.0, 'body')])
    P.notches('body', top - 0.08, [k * math.pi / 3 + math.pi / 6 for k in range(6)], 0.12, inner=R - 0.05, round_=0.01)
    for h, n, ph in ((0.36, 10, 0.0), (0.5, 10, math.pi / 10), (0.64, 10, 0.0)):
        for i in range(n):
            star(P, h, ph + i * 2 * math.pi / n, 0.05)
    finial_star(P, top - 0.02, 0.045)


def pawn(P):
    recentre(P)
    tr = P.trace(0.5, 0.95)
    Rb = max(r for _, r in tr)
    hc = [h for h, r in tr if r == Rb][0]
    prof = fit(P, 0.0, hc - Rb * 0.7)
    P.lathe(prof, P.gold_rows(0.0, hc - Rb * 0.7))
    ball = [(hc - Rb * math.cos(a), Rb * math.sin(a)) for a in np.linspace(0, math.pi, 64)]
    P.lathe(ball, [(1.0, 'body')], name='ball')
    # the gold chain slung round the ball, rubies on it
    pts = []
    for t in np.linspace(0, 2 * math.pi, 120):
        h = hc + 0.35 * Rb * math.sin(t + 0.6)
        pts.append(P.surf(h, t, 0.003, body='ball'))
    P.tube(pts, 'gold', 0.005)
    hn = hc - Rb * 1.05
    for i in range(20):
        Pn, N, T, U = P.frame(hn, i * math.pi / 10)
        P.blob(Pn + N * 0.006, (T, N, U), (0.008,) * 3, 'ruby' if i % 2 else 'gold', n=10)
    finial_star(P, hc + Rb, 0.04)


def queen(P):
    """the robed star queen: a figure from the design picture over its turned plinth"""
    steed(P, 0.12 if P.side == 'w' else 0.05)

def knight(P):
    """the star-maned horse: TRELLIS's sculpt of the picture on a lathed plinth"""
    steed(P, 0.1)


MODELS = {'k': king, 'q': queen, 'n': knight, 'b': bishop, 'r': rook, 'p': pawn}
