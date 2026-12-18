"""Clockwork Brass from TRELLIS's sculptures of the set's pictures, finished in Blender (bl.py,
sets/_vc.py): the White army ivory enamel with polished brass and warm lamps, the Dark army
dark bronze with brass gears; each on a crisp turned brass foot.
  /opt/bv/bin/python tools/model/bl.py clockwork_bl OUT.jpg k w"""
import os

import numpy as np

import bl
import _vc

PICS = 'tools/model/pics/clockwork-ref'      # the hero pictures cut out (tripo-inputs/clockwork)
DETAIL = PICS
TRIPO = '/mnt/project-files/set-remodel/trellis/clockwork'
SET = 'clockwork'
HEIGHTS = {'k': 1.750, 'q': 1.542, 'b': 1.361, 'n': 1.298, 'r': 1.492, 'p': 0.791}   # game units (sets/clockwork.py)
EYE = (6.0, 0.6)
VIEW = {'view': 'Standard', 'look': 'None', 'exposure': -1.0}
env = lambda k, d: float(os.environ.get(k, d))

_BRASS = bl.mat((60, 150, 215), 0.22, 1.0)
_BRONZE = bl.mat((30, 50, 75), 0.3, 1.0)
MATS = {'w': {'body': _BRASS, 'gold': _BRASS}, 'b': {'body': _BRONZE, 'gold': _BRASS}}
PALETTE = {'w': {}, 'b': {}}
YAW = {}
GLB = {'br': 'model-2.glb', 'bp': 'model-2.glb'}     # seed 1's rook was open (the game skin leaked)

_gold = lambda H, S, V: _vc.ss(S, env('MS0', 0.3), env('MS1', 0.45)) * ((H > 20) & (H < 62)) * _vc.ss(V, 0.25, 0.4)
_lamp = lambda H, S, V: _vc.ss(V, env('GLO', 0.9), env('GHI', 0.99)) * ((H > 25) & (H < 65)) * _vc.ss(S, 0.25, 0.45)


def _picl(img):
    """the picture's lit lamps: near white-hot and warm"""
    import cv2
    h = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32)
    return ((h[..., 2] > env('PV', 240)) & (h[..., 1] > 50) & (h[..., 0] * 2 > 20) & (h[..., 0] * 2 < 60)).astype(np.float32)


STYLE = {
    'w': {'sat': env('ESAT', 1.4), 'gam': env('EGAM', 1.3), 'rough': 0.18, 'coat': 0.8, 'gstr': env('GSTR', 3.0),
          'metal': _gold, 'glow': _lamp, 'picglow': _picl, 'warm': (25, 70, env('WARM', -7))},
    'b': {'sat': env('ESAT', 1.4), 'gam': env('EGAM', 2.0), 'picglow': _picl, 'warm': (20, 75, env('WARM', -10)), 'rough': 0.25, 'coat': 0.5, 'gstr': env('GSTR', 3.0),
          'metal': lambda H, S, V: np.maximum(env('BMET', 0.7), _gold(H, S, V)), 'glow': _lamp},
}


def figure(P):
    return _vc.figure(P, TRIPO, STYLE, YAW, glb=GLB)


MODELS = {t: figure for t in 'kqbnrp'}
