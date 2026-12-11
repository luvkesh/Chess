"""Cocoa & Gilt, option C (Vienna 1900: gilt crowns over cocoa enamel on square plinths), modelled
(build as: build.py tst cocoa-gilt=cocoagilt_c; README section 6). The design the owner was shown
on 10 Dec 2026 is the dark army's hero pictures (pics/cocoa-gilt-c/b-<type>.jpg). Every piece is
modelled crisp from its picture's outline (turn.py): a square stepped plinth, a turned body, its
gilt crown, cross, mitre or battlements, painted in its materials. The knight's head is the free
model's (tsg.py) on a modelled pedestal, painted from its picture.

Labels: 0 cocoa enamel, 1 gilt, 2 emerald. The dark army is the drawing (cocoa bodies, gilt
crowns); the light army is its gilt twin (gilt bodies, cocoa trim), as the live set's armies are.
Both are shaped from the drawings (SHAPE_FROM); the light knight's head is painted from its
picture recoloured to cocoa (w-n.jpg, recolour.py), the other w- pictures are the drawings."""
import math

import numpy as np

import hero
import kit
import turn

SCULPT = True
SIDED = set('kqbnrp')
SHAPE_FROM = {'w': 'b'}
TURN = {}
COCOA, GILT, EMERALD = 0, 1, 2

# the knight's head is painted from its picture (sculpt.paint): glazed cocoa, its gilt toned to the gold leaf
LOOK = {
    'w': {'body': (0.16, 0.0), 'gold': (0.24, 1.0), 'gem': 'gem', 'gold_tone': (106, 196, 240), 'emit': 0.25,
          'classify': {'gold': (32, 62), 'gold_sat': 0.42, 'gold_val': 0.42, 'gem_sat': 1.01}},
    'b': {'body': (0.16, 0.0), 'gold': (0.24, 1.0), 'gem': 'gem', 'gold_tone': (106, 196, 240), 'emit': 0.25,
          'classify': {'gold': (32, 62), 'gold_sat': 0.42, 'gold_val': 0.42, 'gem_sat': 1.01}},
}
# BGR. Cocoa enamel as the drawing's (a deep red-brown, glazed); gilt as the game's gold leaf, metal
_COCOA = turn.mat((36, 44, 68), (0.14, 0.0))
_GILT = turn.mat((106, 196, 240), (0.24, 1.0))   # the game's gold leaf (#f0c46a), a shade more polished
_EMERALD = turn.mat((70, 150, 40), 'gem', glow=0.12)
MATERIALS = {'b': [_COCOA, _GILT, _EMERALD], 'w': [_GILT, _COCOA, _EMERALD]}


def refs():
    return hero.refs(hero.pics('cocoa-gilt-c'))


def plinth(S, r, slab, top, steps=()):
    """the square stepped plinth: a gilt slab, then cocoa blocks up to top, from the outline"""
    S.lathe(turn.trace(r, 0.0, slab + 0.004), sides=4, label=GILT)
    S.lathe(turn.trace(r, slab, top), sides=4, label=COCOA)
    for h0, h1 in steps:
        S.paint(S.band(h0, h1) & S.surface(), GILT)


def turned(S, r, h0, h1, label=COCOA):
    return S.lathe(turn.trace(r, h0, h1), label=label)


def lattice(S, h0, h1, n=10, rows=2, w=0.09):
    """gilt lattice (diagonal bands crossing) on a band of the surface"""
    u = (S.phi / (2 * np.pi)) * n
    v = (S.h - h0) / (h1 - h0) * rows
    a = np.abs(np.mod(u + v, 1.0) - 0.5) < w
    b = np.abs(np.mod(u - v, 1.0) - 0.5) < w
    return S.band(h0, h1) & (a | b)


def king(r):
    S = turn.Shape.like(r)
    # the plinth, measured on the drawing's front faces (its top face recedes in the picture)
    S.square(0.0, 0.036, 0.2046, GILT)
    S.square(0.034, 0.080, 0.2026, COCOA)
    # the gilt saucer the column stands in, on a short cocoa riser, and the column's flared skirt
    S.lathe([(0.078, 0.128), (0.102, 0.128)], label=COCOA)
    S.lathe([(0.097, 0.140), (0.099, 0.153), (0.103, 0.160), (0.110, 0.161), (0.115, 0.157),
             (0.118, 0.148), (0.119, 0.135)], label=GILT)
    S.lathe([(0.112, 0.140), (0.118, 0.128), (0.128, 0.1195), (0.142, 0.1150)] + turn.trace(r, 0.157, 0.34), label=COCOA)
    S.lathe([(0.336, 0.0935), (0.339, 0.0955), (0.350, 0.0955), (0.353, 0.0925)], label=GILT)
    turned(S, r, 0.35, 0.486)                     # the slim upper column
    # gilt from here up: a ring, a cup, the lattice band, then the bust
    top = turn.trace(r, 0.484, 0.634)
    S.lathe(top, label=GILT)
    hs, ws = np.array(top, np.float32).T
    Rb = np.interp(S.h, hs, ws)
    # the lattice's gaps sunk into the band, dark between the gilt
    gap = -S.lattice(0.576, 0.622, 8, 1, 0.13)
    span = np.minimum(S.h - 0.576, 0.622 - S.h) * S.n
    S.cut(None, field=np.minimum(np.minimum(gap, span), (S.rho - (Rb - 0.0045)) * S.n))
    S.paint((gap > 0) & (span > 0) & (S.rho > Rb - 0.009), COCOA)
    # the bust: a gilt bulb on lobed shoulders that flare to points at the sides, a crease down
    # its front and back (the drawing's), then the neck, a small collar and the enamelled cross
    q = np.interp(S.h, [0.628, 0.70, 0.72, 0.74, 0.755, 0.762, 0.767, 1.0], [1, 1, 0.92, 0.83, 0.73, 0.67, 1, 1])
    g = np.interp(S.h, [0.628, 0.70, 0.76, 0.78, 0.83, 0.86, 0.88, 1.0], [0.03, 0.05, 0.06, 0.10, 0.14, 0.12, 0, 0])

    def shape(phi, h):
        d = np.abs(np.mod(phi + np.pi / 2, np.pi) - np.pi / 2)        # from the front or back
        return (q + (1 - q) * np.abs(np.sin(phi)) ** 4) * (1 - g * np.exp(-(d / 0.2) ** 2))
    S.lathe(turn.trace(r, 0.628, 0.918), label=GILT, scale=shape)
    cross = turn.trace(r, 0.915, 1.0)
    t = 0.0135
    S.plate(cross, t, GILT)
    # its enamel: the cross's face inside a gilt border, sunk a little, front and back
    hs, ws = np.array(cross, np.float32).T
    W = np.interp(S.h, hs, ws, left=-1, right=-1)
    m = 0.0055
    inlay = (np.abs(S.A) <= W - m) & S.band(0.94, 1.0 - m) & (np.abs(S.D) > t - 0.0028)
    inlay &= ~(S.band(0.94 + 0.0, 0.94 + m) | (S.band(0.94, 0.969 - 0.0) & (np.abs(S.A) > 0.0432 - m)))
    S.cut(inlay & (np.abs(S.D) > t - 0.0014))
    S.paint(inlay, COCOA)
    return S


def queen(r):
    S = turn.Shape.like(r)
    plinth(S, r, 0.04, 0.11)
    turned(S, r, 0.108, 0.545)
    S.paint(S.band(0.108, 0.125) | S.band(0.228, 0.252), GILT)   # the foot's rim and the gilt ring
    turned(S, r, 0.54, 0.69)
    S.paint(lattice(S, 0.545, 0.672, 12, 2, 0.1) | S.band(0.668, 0.69), GILT)
    # the crown: petals rising from a cup, a pointed gilt finial in the middle
    prof = turn.trace(r, 0.685, 0.912)
    S.lathe([(h, w * 0.86) for h, w in prof if h < 0.8], label=GILT)
    S.crown(0.685, 0.912, prof, points=8, thick=0.024, base=0.42, tip=0.06, sharp=1.2, label=GILT)
    S.lathe(turn.trace(r, 0.8, 1.0), label=GILT)
    return S


def bishop(r):
    S = turn.Shape.like(r)
    plinth(S, r, 0.04, 0.11)
    turned(S, r, 0.108, 0.635)
    S.paint(S.band(0.108, 0.122) | S.band(0.232, 0.25) | S.band(0.575, 0.63), GILT)
    S.lathe(turn.trace(r, 0.628, 0.925), sides=8, phase=math.pi / 8, label=GILT)    # the faceted mitre
    S.lathe(turn.trace(r, 0.915, 1.0), label=GILT)                                     # its star
    return S


def rook(r):
    S = turn.Shape.like(r)
    plinth(S, r, 0.066, 0.138)
    turned(S, r, 0.136, 0.765)
    S.paint(S.band(0.35, 0.382) | S.band(0.598, 0.632), GILT)
    # the gilt crown: a square platform, and eight merlons round its rim (three to a side), each
    # a block with a broader cap that overhangs the platform (measured off the picture's outline)
    a = turn.width(r, 0.82)                       # the platform's half width
    S.box(-a, a, -a, a, 0.762, 0.868, GILT)
    i0, o = 0.17 / 0.258 * a, 0.296 / 0.258 * a   # a corner merlon's inner face, a cap's outer face
    mid, mcap = 0.035 / 0.258 * a, 0.05 / 0.258 * a
    for sx in (-1, 1):
        for sy in (-1, 1):
            S.box(*sorted((sx * i0, sx * a)), *sorted((sy * i0, sy * a)), 0.86, 0.93, GILT)
            S.box(*sorted((sx * (i0 + 0.003), sx * o)), *sorted((sy * (i0 + 0.003), sy * o)), 0.92, 1.0, GILT)
    for s in (-1, 1):
        S.box(-mid, mid, *sorted((s * i0, s * a)), 0.86, 0.93, GILT)
        S.box(-mcap, mcap, *sorted((s * (i0 + 0.003), s * o)), 0.92, 1.0, GILT)
        S.box(*sorted((s * i0, s * a)), -mid, mid, 0.86, 0.93, GILT)
        S.box(*sorted((s * (i0 + 0.003), s * o)), -mcap, mcap, 0.92, 1.0, GILT)
    return S


def knight(r):
    S = turn.Shape.like(r)
    # the pedestal, measured on the drawing's front faces: a gilt slab, a cocoa step with
    # bevelled top edges, a thin gilt plate, a gilt cove, the cocoa block and its gilt lid
    S.square(0.0, 0.047, 0.2615, GILT)
    S.square(0.045, 0.106, 0.25, COCOA, chamfer=0.012)
    S.square(0.104, 0.127, 0.2375, GILT)
    S.lathe([(0.125, 0.208), (0.132, 0.2055), (0.145, 0.2015), (0.207, 0.2005)], sides=4, label=GILT)
    S.square(0.205, 0.347, 0.1995, COCOA)
    S.square(0.345, 0.357, 0.2015, GILT)
    # the horse's bust: the free model's, painted from its picture
    S.free(r, 0.356)
    return S


def pawn(r):
    S = turn.Shape.like(r)
    # the plinth, measured on the drawing's front faces: a gilt slab, a cocoa block with bevelled
    # top edges, a thin gilt plate
    S.square(0.0, 0.062, 0.3947, GILT)
    S.square(0.06, 0.157, 0.364, COCOA, chamfer=0.02)
    S.square(0.155, 0.176, 0.3388, GILT)
    turned(S, r, 0.176, 0.572)                    # the trumpet
    # its beaded gilt band
    rb = turn.width(r, 0.377)
    S.beads(0.377, rb + 0.001, 84, 0.0055, GILT)
    S.lathe([(0.565, 0.127), (0.59, 0.127)], label=COCOA)        # the dark ring under the collar
    S.lathe([(0.584, 0.135), (0.59, 0.172), (0.597, 0.181)] + turn.trace(r, 0.605, 0.962), label=GILT)
    S.ball(0.966, 0.034, EMERALD)                 # the emerald on top
    return S


MODELS = {'k': king, 'q': queen, 'b': bishop, 'n': knight, 'r': rook, 'p': pawn}

# what each piece is, for the pictures of the knight's back and sides (see sculpt.view)
WORDS = {s: {'n': 'Vienna 1900 chess knight, %s horse head with a carved mane on a square stepped plinth, studio photo' % m}
         for s, m in (('w', 'polished gilt gold'), ('b', 'polished gilt gold'))}
