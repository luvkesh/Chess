"""Norse by the free method (README section 8): carved birch on the light side and dark walnut on
the dark, every piece turned AND carved (flames, knotwork, Thor's hammer on the king), so all are
TRELLIS's models of their design pictures (pics/norse): a lathe would lose the carving. The pawns,
a toadstool, are turned in Blender.
  /opt/bv/bin/python tools/model/bl.py norse_bl OUT.jpg k w"""
import os

import bl
from sarsen_bl import vshade

PICS = os.environ.get('NOR_PICS', '/tmp/claude-0/ref/norse')
TRIPO = os.environ.get('NOR_TRELLIS', '/mnt/project-files/set-remodel/trellis/norse')   # <piece>/model.glb
TILT = 6.0
HEIGHTS = {'k': 1.6, 'q': 1.5, 'b': 1.4, 'n': 1.2, 'r': 1.0, 'p': 0.9}

_BIRCH = bl.mat((138, 188, 214), 0.55, coat=0.15)
_WALNUT = bl.mat((18, 30, 48), 0.5, coat=0.2)
MATS = {'w': {'body': _BIRCH, 'gold': _BIRCH, 'gill': bl.mat((40, 66, 104), 0.6), 'bead': bl.mat((150, 190, 205), 0.4, coat=0.3)},
        'b': {'body': _WALNUT, 'gold': _WALNUT, 'gill': bl.mat((12, 18, 28), 0.6), 'bead': bl.mat((40, 62, 90), 0.4, coat=0.3)}}
PALETTE = {}
SHAPE = {}                  # a piece made from another piece's model ('bp': 'w-p')


def carved(P):
    path = None
    if P.side + P.t in SHAPE:
        path = os.path.join(TRIPO, SHAPE[P.side + P.t], 'model.glb')
    yaw = os.environ.get('NOR_YAW', 'auto')
    yaw = None if yaw == 'auto' else float(yaw)
    ob = P.tripo(path=path, turned=P.t not in 'nk', yaw=yaw, iters=2, soft=30 if P.t in 'nk' else 2.0)
    vshade(P, ob, k=float(os.environ.get('NOR_K', '2.2')))


def pawn(P):
    """the toadstool pawn turned in Blender (TRELLIS's leaves the cap open underneath, and the
    game skin leaks through it): stepped foot, a fluted stem flaring into it, a cap with a beaded
    rim"""
    import math
    P.lathe(P.fit(0.0, 1.0, tol=2), [(0.645, 'body'), (0.70, 'gill'), (1.0, 'body')])
    for k in range(28):                                      # the stem's carved flutes
        P.meridian(k * 2 * math.pi / 28, 0.3, 0.645, 'body', 0.006, proud=0.35)
    P.ring(0.688, 0.024, mat='bead')                         # the beaded rim under the cap


MODELS = dict({t: carved for t in 'kqbnr'}, p=pawn)
