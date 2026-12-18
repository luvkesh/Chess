"""Peacock Throne modelled in Blender (bl.py) to the design pictures the owner approved
2026-12-10 (/mnt/project-files/set-remodel/designs/peacock.jpg): ivory and peacock-teal enamel,
gold, sapphires and rubies. Cut-outs in pics/peacock-ref. The king and queen (crowned peacocks)
wait for the kit's figure fitting, like the knights.
  /opt/bv/bin/python tools/model/bl.py peacock_bl OUT.jpg brp wb"""
import math

import numpy as np

import bl
from regency_bl import recentre, soft, horse, steed, vpaint  # noqa: F401  (the Group 6 sets' shared helpers)

PICS = 'tools/model/pics/peacock-ref'
TILT = 8.0
STRAIGHTEN = True
TRIPO = '/mnt/project-files/set-remodel/trellis/peacock'
DETAIL = 'tools/model/pics/peacock-ref'       # the design pictures themselves (figure() needs them)

_IVORY = bl.mat((215, 232, 240), 0.15, coat=0.7)
_TEAL = bl.mat((80, 78, 6), 0.12, coat=0.9,
               veins={'colour': (70, 70, 10), 'scale': 0.15, 'width': 0.01, 'amount': 0.35, 'warp': 0.5})
_GOLD = bl.mat((70, 175, 230), 0.2, 1.0)
_ENAMEL = bl.mat((170, 55, 12), 0.08, coat=1.0)       # the sapphire-blue enamel and cabochons (opaque: small glass reads pale)
MATS = {'w': {'body': _IVORY, 'gold': _GOLD, 'sapphire': bl.gem((170, 50, 20)), 'ruby': bl.gem((40, 25, 170)), 'enamel': _ENAMEL},
        'b': {'body': _TEAL, 'gold': _GOLD, 'sapphire': bl.gem((170, 50, 20)), 'ruby': bl.gem((40, 25, 170)), 'enamel': _ENAMEL}}
PALETTE = {'w': {'gold': [(99, 132, 156), (24, 62, 115), (109, 166, 206), (50, 102, 147)],
                 'blue': [(191, 42, 7), (102, 50, 20), (171, 131, 70)],
                 'body': [(180, 205, 219), (12, 30, 68), (204, 220, 228), (87, 106, 121), (135, 155, 168), (226, 235, 239),
                          (56, 73, 87), (161, 182, 195), (25, 17, 18)]},
           'b': {'gold': [(17, 53, 113), (130, 191, 221), (36, 98, 155), (48, 145, 214)],
                 'blue': [(209, 72, 4)],
                 'body': [(110, 111, 81), (86, 77, 18), (50, 46, 17), (6, 6, 7), (195, 187, 124), (113, 102, 29),
                          (101, 128, 142), (164, 145, 50), (229, 233, 212), (18, 38, 55), (61, 82, 89)]}}   # BGR, from all six pictures


def fit(P, h0, h1, sigma=2.0, **kw):
    return soft(P.fit(h0, h1, tol=1.5, **kw), sigma)


def tops(P, lo=0.5, share=0.45):
    """the height where the body ends and a thin finial begins"""
    tr = P.trace(lo, 1.0)
    Rm = max(r for _, r in tr)
    return max(h for h, r in tr if r > share * Rm)


def bishop(P):
    recentre(P)
    top = tops(P, 0.6, 0.3)
    prof = fit(P, 0.0, top)
    P.lathe(prof, P.gold_rows(0.0, top))
    # peacock-eye feathers: gold leaves with a sapphire in each, round the bulb
    for k in range(4):
        phi = k * math.pi / 2
        P.leaf(0.5, 0.74, phi, 0.05, depth=0.006)
        P.gem(P.seen(0.6), phi, 0.018, 0.024, 'sapphire', cut='oval', bezel='gold')
    for k in range(8):
        P.gem(0.4, k * math.pi / 4 + math.pi / 8, 0.01, 0.012, 'ruby', cut='round', bezel='gold')
    P.lathe([(top - 0.01, 0.0)] + P.fit(top, 1.0, core=True), [(1.0, 'gold')], name='finial')
    P.gem(0.96, 0.0, 0.014, 0.016, 'sapphire', cut='round', body='finial', bezel=None)


def rook(P):
    recentre(P)
    top = tops(P, 0.6, 0.6)
    prof = fit(P, 0.0, top)
    R = bl.radius(prof, top - 0.02)
    head = [(h, r) for h, r in prof if h <= top - 0.01] + [(top, R), (top, R - 0.05), (top - 0.1, R - 0.05), (top - 0.1, 0.0)]
    P.lathe(head, [(t, m) for t, m in P.gold_rows(0.0, 0.25)] + [(1.0, 'body')])
    P.notches('body', top - 0.08, [k * math.pi / 4 + math.pi / 8 for k in range(8)], 0.08, inner=R - 0.05, round_=0.01)
    # arched windows: a ruby pane, a sapphire top, a gold frame
    for k in range(6):
        phi = k * math.pi / 3
        w, h0, h1 = 0.045, 0.3, 0.6
        Rb = max(P.r((h0 + h1) / 2), 0.02)
        pts = [(h, phi - w / Rb) for h in np.linspace(h0, h1, 10)] + \
              [(h1 + w * math.sin(t), phi - w / Rb * math.cos(t)) for t in np.linspace(0, math.pi, 14)] + \
              [(h, phi + w / Rb) for h in np.linspace(h1, h0, 10)] + [(h0, phi - w / Rb)]
        P.tube([P.surf(h, a, 0.002, body='body') for h, a in pts], 'gold', 0.005)
        P.gem((h0 + h1) / 2 - 0.03, phi, w * 0.8, (h1 - h0) * 0.38, 'ruby', cut='oval', bezel=None, rise=0.15)
        P.gem(h1 + 0.01, phi, w * 0.7, w * 0.7, 'sapphire', cut='round', bezel=None, rise=0.2)
    if top < 0.97:
        P.lathe([(top - 0.1, 0.0)] + P.fit(top - 0.08, 1.0, core=True), [(1.0, 'gold')], name='knob')


def pawn(P):
    recentre(P)
    top = tops(P, 0.55, 0.3)
    prof = fit(P, 0.0, top)
    P.lathe(prof, P.gold_rows(0.0, top))
    for k in range(8):
        P.gem(0.33, k * math.pi / 4, 0.01, 0.014, 'sapphire', cut='oval', bezel='gold')
    P.tube([(0, 0, top - 0.02), (0, 0, top + 0.03)], 'gold', 0.008)
    P.plate(top + 0.01, 1.0, 0.02, 'gold')


def _paint(P, ob, body_below=None):
    """the figure's gold, blue enamel and stone as the picture shows them (kit P.paint); the
    smooth body's painted feathers (blue drops, gold lines) projected from the picture below
    `body_below`, where TRELLIS carved none"""
    pal = PALETTE[P.side]
    P.paint(ob, {'gold': pal['gold'], 'enamel': pal['blue'], 'body': pal['body']})
    if body_below:
        vpaint(P, ob, pal, 'gold', 'gold', zmax=body_below)
        vpaint(P, ob, pal, 'blue', 'enamel', zmax=body_below)


def king(P):
    """the crowned peacock on its turned foot, carved as a figure from the design picture"""
    _paint(P, steed(P, 0.2, PALETTE[P.side]), 0.55)


def queen(P):
    """the crowned peahen, a figure from the design picture over a low plinth"""
    _paint(P, steed(P, 0.04 if P.side == 'w' else 0.08, PALETTE[P.side]), 0.5)

def knight(P):
    """the plumed horse: TRELLIS's sculpt of the picture on a lathed plinth"""
    _paint(P, steed(P, 0.08, PALETTE[P.side]))


MODELS = {'k': king, 'q': queen, 'n': knight, 'b': bishop, 'r': rook, 'p': pawn}
