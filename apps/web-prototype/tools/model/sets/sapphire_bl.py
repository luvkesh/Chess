"""Royal Ivory & Sapphire modelled in Blender (bl.py) to the owner's lineup picture (b781657f):
ivory porcelain and lapis enamel, polished gold, sapphires. Cut-outs in pics/sapphire-ref are cut
from that picture itself.
  /opt/bv/bin/python tools/model/bl.py sapphire_bl OUT.jpg q w"""
import math

import bpy

import bl
import g1paint

PICS = 'tools/model/pics/sapphire-ref'
DETAIL = 'tools/model/pics/sapphire'          # the hero pictures (sharper), painted onto the knights
TRIPO = '/mnt/project-files/set-remodel/trellis/sapphire'   # TRELLIS's knights (README section 8)
HEIGHTS = {'k': 1.600, 'q': 1.350, 'b': 1.150, 'n': 1.155, 'r': 1.090, 'p': 0.760}   # game units (sets/sapphire.py)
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


def foot(P, h_rim, h_band, h_ring):
    """the foot every piece shares: gold rim, enamel band set with gold tiles and small gold
    lilies between them, gold ring"""
    pal = PALETTE[P.side]
    P.tiles(h_rim + 0.004, h_band - 0.004, 9, 0.5)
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
        P.fleur(h0 + 0.025, p0 - 0.01, 0.03, 'gold', body='wall', depth=0.004, phis=[(k + 0.5) * 2 * math.pi / n for k in range(n)])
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
        P.pearl((q1 * math.sin(a), -q1 * math.cos(a), p1 + 0.004), 0.011)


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
        P.pearl((q1 * math.sin(a), -q1 * math.cos(a), p0 + 0.015), 0.014)
        if P.side == 'w':
            P.gem((h0 + p0) / 2 - 0.01, a - 0.28, 0.008, 0.016, 'gem', cut='kite', body='wall', bezel=None)
    if P.side == 'b':
        P.fleur(h0 + 0.03, p0 - 0.01, 0.034, 'gold', body='wall', depth=0.004, phis=[k * 2 * math.pi / n for k in range(n)])
    d = H['dome']
    rd = H['wall'][2]
    dome = [(h0 + 0.005, rd - 0.008), ((h0 + p0) / 2, rd + 0.004), (p0 - 0.01, rd + 0.022), (p1 - 0.01, rd + 0.012),
            (d - 0.02, rd * 0.8), (d - 0.006, rd * 0.45), (d, 0.0)]
    P.lathe(dome, [(1.0, 'body')], name='dome')
    k0, k1 = H['knop']
    P.lathe([(k0, 0.0)] + P.fit(k0, k1, core=True) + [(k1, 0.0)], [(1.0, 'gold')], name='knop')
    P.cross(k1 - 0.005, 1.0)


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
    P.panel(banner, 'enamel', depth=0.007, body='tower', wire=0.006)
    P.fleur(shoulder + 0.015, top - 0.057, 0.075, 'gold', body='tower')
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


def knight(P):
    """turned foot and bell as every piece, a gold collar band, then TRELLIS's horse fitted to
    the cut-out, gold where the model and the picture's mane and trim are gold"""
    prof = P.fit(0.0, 0.35)
    P.lathe(bl.groove(prof, 0.088, 0.006, 0.004), [(0.012, 'gold'), (0.085, 'enamel'), (0.102, 'gold'),
                                                   (0.30, 'body'), (1.0, 'gold')])
    foot(P, 0.012, 0.085, 0.102)
    ob = P.tripo(cut=0.315, turned=False, iters=2, soft=30)
    g1paint.paint(P, ob, g1paint.gold_mask(P.pic, 35.0), P.mats['body'], P.mats['gold'])


MODELS = {'n': knight, 'k': king, 'q': queen, 'b': bishop, 'r': rook, 'p': pawn}
