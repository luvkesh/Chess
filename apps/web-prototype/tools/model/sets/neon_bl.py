"""Neon City from TRELLIS's sculptures of the set's pictures, finished in Blender (bl.py,
sets/_vc.py): the Cyan army clear glass and chrome with cyan light, the Magenta army black
chrome with magenta light; each on a crisp turned foot.
  /opt/bv/bin/python tools/model/bl.py neon_bl OUT.jpg k w"""
import os

import cv2
import numpy as np

import bl
import _vc

PICS = 'tools/model/pics/neon-ref'      # the hero pictures cut out (tripo-inputs/neon)
DETAIL = PICS
TRIPO = '/mnt/project-files/set-remodel/trellis/neon'
SET = 'neon'
HEIGHTS = {'k': 1.750, 'q': 1.650, 'b': 1.434, 'n': 1.373, 'r': 1.528, 'p': 0.900}   # game units (sets/neon.py)
EYE = (6.0, 0.6)
VIEW = {'view': 'Standard', 'look': 'None', 'exposure': -1.0}
env = lambda k, d: float(os.environ.get(k, d))

_CHROME = bl.mat((200, 200, 200), 0.15, 1.0)
_BLACK = bl.mat((30, 28, 30), 0.2, 1.0)
MATS = {'w': {'body': _CHROME}, 'b': {'body': _BLACK}}
PALETTE = {'w': {}, 'b': {}}
YAW = {}
HUE = {'w': (165, 215), 'b': (275, 345)}      # cyan, magenta (degrees)


def _pic(side):
    lo, hi = HUE[side]

    def f(img):
        h = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32)
        return ((h[..., 2] > env('PV', 170)) & (h[..., 1] > 100) & (h[..., 0] * 2 > lo) & (h[..., 0] * 2 < hi)).astype(np.float32)
    return f


def _glow(side):
    lo, hi = HUE[side]
    return lambda H, S, V: _vc.ss(V, env('GLO', 0.55), env('GHI', 0.8)) * _vc.ss(S, 0.35, 0.55) * ((H > lo) & (H < hi))


_chrome = lambda H, S, V: (1 - _vc.ss(S, 0.2, 0.35)) * _vc.ss(V, env('MV0', 0.75), env('MV1', 0.85))
STYLE = {
    'w': {'sat': env('ESAT', 1.3), 'gam': env('EGAM', 1.2), 'rough': 0.1, 'coat': 0.9, 'glass': env('GLASS', 0.5), 'body': (225, 200, 170),
          'gstr': env('GSTR', 6.0), 'metal': _chrome, 'glow': _glow('w'), 'picglow': _pic('w')},
    'b': {'sat': env('ESAT', 1.4), 'gam': env('EGAM', 1.6), 'rough': 0.15, 'coat': 0.8, 'body': (28, 22, 30),
          'gstr': env('GSTR', 6.0), 'metal': _chrome, 'glow': _glow('b'), 'picglow': _pic('b')},
}


def figure(P):
    return _vc.figure(P, TRIPO, STYLE, YAW)


MODELS = {t: figure for t in 'kqbnrp'}
