"""Crystal Palace modelled in Blender (bl.py) to the design pictures the owner approved 2026-12-10
(/mnt/project-files/set-remodel/designs/crystal.jpg): clear and black cut crystal, sapphires,
rubies, amethyst, topaz and aquamarine. Cut-outs in pics/crystal-ref.
  /opt/bv/bin/python tools/model/bl.py crystal_bl OUT.jpg kqbrp wb"""
import math

import numpy as np

import bl
from regency_bl import recentre, soft, horse, steed  # noqa: F401  (the Group 6 sets' shared helpers)

PICS = 'tools/model/pics/crystal-ref'
TILT = 8.0
STRAIGHTEN = True
TRIPO = '/mnt/project-files/set-remodel/trellis/crystal'
DETAIL = 'tools/model/pics/crystal-ref'       # the design pictures themselves (figure() needs them)

_CLEAR = bl.mat((250, 248, 246), 0.12, glass=0.75, ior=1.52, coat=0.6, wear=0.0)
_BLACK = bl.mat((8, 8, 9), 0.05, coat=1.0, wear=0.0)
_SILVER = bl.mat((215, 215, 218), 0.15, 1.0)
GEMS = {'sapphire': bl.gem((170, 40, 20)), 'ruby': bl.gem((40, 20, 200)), 'amethyst': bl.gem((160, 50, 120), ior=1.54),
        'topaz': bl.gem((30, 140, 230), ior=1.62), 'aqua': bl.gem((220, 170, 40), ior=1.58)}
_EMERALD = bl.mat((70, 150, 20), 0.06, glass=0.8, ior=1.57, coat=0.8, wear=0.0)   # the knights' green glass stems
_CHROME = bl.mat((255, 238, 222), 0.04, 1.0)   # BGR: a cool chrome, the room's light is warm
MATS = {'w': {'body': _CLEAR, 'metal': _SILVER, 'emerald': _EMERALD, 'chrome': _CHROME, **GEMS},
        'b': {'body': _BLACK, 'metal': _SILVER, 'emerald': _EMERALD, 'chrome': _CHROME, **GEMS}}


def fit(P, h0, h1, sigma=1.5, **kw):
    return soft(P.fit(h0, h1, tol=1.2, **kw), sigma)


def row(P, h, n, half, mat, cut='round', body='body', phase=0.0, k=1.2):
    for i in range(n):
        P.gem(h, phase + i * 2 * math.pi / n, half, half * k, mat, cut=cut, body=body, bezel='metal', rim=0.25)


def king(P):
    recentre(P)
    prof = fit(P, 0.0, 0.9)
    P.lathe(prof, [(1.0, 'body')], sides=16)
    row(P, 0.36, 8, 0.022, 'sapphire')
    row(P, 0.6, 8, 0.018, 'sapphire', phase=math.pi / 8)
    P.lathe([(0.89, 0.0)] + fit(P, 0.9, 1.0, core=True), [(1.0, 'body')], name='top', sides=8)
    P.gem(0.95, 0.0, 0.024, 0.03, 'sapphire', cut='oval', body='top', bezel='metal')
    P.gem(0.95, math.pi, 0.024, 0.03, 'sapphire', cut='oval', body='top', bezel='metal')


def queen(P):
    recentre(P)
    prof = fit(P, 0.0, 0.8)
    P.lathe(prof, [(1.0, 'body')], sides=12)
    row(P, 0.3, 8, 0.02, 'ruby', cut='rhombus', k=1.4)
    row(P, 0.66, 8, 0.02, 'ruby', cut='rhombus', k=1.4, phase=math.pi / 8)
    R = bl.radius(prof, 0.8)
    P.crown(0.79, 0.97, R - 0.01, R + 0.03, 6, 'body', shape='rhombus', width=0.5, rim='metal', gem='ruby', flare=1.0)


def bishop(P):
    recentre(P)
    prof = fit(P, 0.0, 1.0)
    P.lathe(prof, [(0.3, 'body'), (0.5, 'amethyst'), (1.0, 'body')], sides=8, phase=math.pi / 8)


def rook(P):
    recentre(P)
    prof = fit(P, 0.0, 1.0)
    P.lathe(prof, [(1.0, 'body')], sides=6, phase=math.pi / 6)
    for h in (0.32, 0.55, 0.86):
        for i in range(6):
            for dx in (-0.06, 0.06):
                ph = math.pi / 6 + i * math.pi / 3 + math.pi / 6 + dx * 2
                P.gem(h, ph, 0.026, 0.034, 'topaz', cut='rhombus', bezel='metal')


def pawn(P):
    recentre(P)
    tr = P.trace(0.62, 1.0)
    Rb = max(r for _, r in tr)
    c = 1.0 - Rb
    prof = fit(P, 0.0, c - Rb * 0.6)
    P.lathe(prof, [(1.0, 'body')], sides=16)
    ball = [(c - Rb, 0.0)] + [p for p in [(c - Rb * math.cos(a), Rb * math.sin(a)) for a in np.linspace(0, math.pi, 60)]][1:]
    P.lathe(ball, [(1.0, 'body')], name='ball')
    hb = c - Rb * 0.55
    row(P, hb, 8, 0.026, 'aqua', body='ball', cut='oval')


def knight(P):
    """the cut-glass horse on its turned stem (no gold: the trim is silver glass)"""
    # as drawn: the white horse polished chrome on a green glass stem; the black horse on a
    # black stem standing in a green glass foot
    cut = 0.3
    recentre(P)
    foot = fit(P, 0.0, cut + 0.015)
    P.lathe(foot, [(cut + 0.015, 'emerald')] if P.side == 'w' else [(0.15, 'emerald'), (cut + 0.015, 'body')])
    ob = P.tripo(cut=cut, turned=False, iters=2, soft=30)
    ob.data.materials.clear()
    ob.data.materials.append(P.m('chrome' if P.side == 'w' else 'body'))
    for f in ob.data.polygons:
        f.material_index = 0

MODELS = {'k': king, 'q': queen, 'n': knight, 'b': bishop, 'r': rook, 'p': pawn}
