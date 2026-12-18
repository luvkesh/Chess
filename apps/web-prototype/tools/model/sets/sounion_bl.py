"""Gods of Sounion by the free method (README section 8): little statues for Poseidon's temple,
white Parian marble against green-patina bronze, gilded trident, helmet and wave crests.
The statues (Poseidon, the goddess, the wave, the rearing horse, the hoplite) are TRELLIS's
models of their design pictures (pics/sounion), in the set's own marble or bronze and gold;
the rook, a Doric column, is turned and fluted in Blender.
  /opt/bv/bin/python tools/model/bl.py sounion_bl OUT.jpg k w"""
import math
import os

import bl

PICS = os.environ.get('SOU_PICS', '/tmp/claude-0/ref/sounion')
TRIPO = os.environ.get('SOU_TRELLIS', '/mnt/project-files/set-remodel/trellis/sounion')   # <piece>/model.glb
TILT = 6.0
HEIGHTS = {'k': 1.68, 'q': 1.56, 'b': 1.3, 'n': 1.2, 'r': 1.0, 'p': 0.95}

_WHITE = bl.mat((214, 226, 234), 0.25, coat=0.3,
                veins={'colour': (170, 185, 200), 'scale': 0.3, 'width': 0.01, 'amount': 0.35, 'warp': 0.35})
# verdigris: a weathered bronze, its green worn to metal on the high spots (a little metal, rough)
_PATINA = bl.mat((80, 108, 70), 0.4, 0.35, coat=0.3)
_GOLD = bl.mat((95, 205, 240), 0.25, 1.0)
MATS = {'w': {'body': _WHITE, 'gold': _GOLD, 'gem': _GOLD},
        'b': {'body': _PATINA, 'gold': _GOLD, 'gem': _GOLD}}
PALETTE = {'w': {'gold': [(40, 150, 225), (25, 105, 190), (60, 130, 170), (80, 120, 150)],
                 'body': [(200, 212, 226), (150, 160, 168), (225, 232, 240), (110, 120, 128)]},
           'b': {'gold': [(40, 150, 225), (25, 105, 190), (80, 125, 142), (60, 110, 150)],
                 'body': [(85, 106, 85), (110, 140, 105), (60, 80, 62), (130, 160, 130)]}}

# the yaw of each TRELLIS statue (degrees; 'auto': the best outline): the gods' fronts face
# glTF -Z, so 180 turns them to the picture's camera
YAW = {'k': 180, 'q': 180, 'b': 'auto', 'n': 'auto', 'p': 'auto'}
ITERS = {'p': 0}            # the outline warp bends the hoplite's spear


def statue(P):
    """TRELLIS's statue, plinth and all, stood up, turned to the camera, gently warped to the
    picture's outline and given the set's stone (or bronze) and gold"""
    yaw = os.environ.get('SOU_YAW', YAW[P.t])
    yaw = None if yaw in (None, 'auto') else float(yaw)
    ob = P.tripo(turned=False, yaw=yaw, iters=int(os.environ.get('SOU_ITERS', ITERS.get(P.t, 2))), soft=30)
    P.vgild(ob, palette=PALETTE[P.side] if os.environ.get('SOU_PAL', '0') == '1' else None, sat=float(os.environ.get('SOU_SAT', '0.25' if P.side == 'w' else '0.2')))


def slab(P, half, h0, h1, mat='body', bevel=0.008, name='slab'):
    """a square slab (a plinth, an abacus), its faces to the front, half wide, from h0 to h1"""
    V = [(x, y, z) for x in (-half, half) for y in (-half, half) for z in (h0, h1)]
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    ob = bl.make(name, V, F, [P.m(mat)], [0] * 6, smooth=False)
    if bevel:
        m = ob.modifiers.new('round', 'BEVEL')
        m.width = bevel
        m.segments = 3
        ob = bl.evaluated(ob)
    return P.add(ob)


def rook(P):
    """a Doric column (the picture's heights): square plinth, a torus, the fluted shaft, the gilded
    necking band and echinus, the square abacus"""
    slab(P, 0.236, 0.0, 0.088, name='plinth')
    P.lathe(P.fit(0.085, 0.185), [(1.0, 'body')], name='torus')
    P.lathe(P.fit(0.18, 0.78), [(1.0, 'body')], name='shaft')
    for k in range(20):                                      # the arrises between the Doric shaft's 20 flutes
        P.meridian(k * 2 * math.pi / 20, 0.195, 0.77, 'body', 0.006, body='shaft', proud=0.3)
    P.lathe(P.fit(0.772, 0.968), [(0.905, 'gold'), (0.92, 'body'), (1.0, 'gold')], name='capital')
    for h in (0.785, 0.895):                                 # the gold band's rims
        P.ring(h, 0.01, body='capital', mat='gold')
    slab(P, 0.213, 0.962, 1.0, name='abacus')


MODELS = {'k': statue, 'q': statue, 'b': statue, 'n': statue, 'r': rook, 'p': statue}
