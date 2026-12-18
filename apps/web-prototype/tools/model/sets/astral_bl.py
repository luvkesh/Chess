"""Astral Glass from TRELLIS's sculptures of the set's pictures, finished in Blender (bl.py,
sets/_vc.py): the White army pearl glass and silver lit from within, the Night army deep
navy lacquer with silver and gold rings and blue starlight; each on a crisp turned foot.
  /opt/bv/bin/python tools/model/bl.py astral_bl OUT.jpg k w"""
import os

import cv2
import numpy as np

import bl
import _vc

PICS = 'tools/model/pics/astral-ref'      # the hero pictures cut out (tripo-inputs/astral)
DETAIL = PICS
TRIPO = '/mnt/project-files/set-remodel/trellis/astral'
SET = 'astral'
HEIGHTS = {'k': 1.750, 'q': 1.539, 'b': 1.474, 'n': 1.441, 'r': 1.289, 'p': 0.880}   # game units (sets/astral.py)
EYE = (6.0, 0.6)
VIEW = {'view': 'Standard', 'look': 'None', 'exposure': -1.0}
env = lambda k, d: float(os.environ.get(k, d))

_SILVER = bl.mat((200, 200, 205), 0.18, 1.0)
_NIGHT = bl.mat((30, 12, 8), 0.12, 0.3, coat=1.0)
MATS = {'w': {'body': _SILVER}, 'b': {'body': _NIGHT}}
PALETTE = {'w': {}, 'b': {}}
YAW = {}


def _hsv(img):
    return cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32)


def _picw(img):
    """the White army's light: near white glowing cores"""
    h = _hsv(img)
    return ((h[..., 2] > env('PV', 248)) & (h[..., 1] < 60)).astype(np.float32)


def _picb(img):
    """the Night army's starlight: bright saturated blue"""
    h = _hsv(img)
    return ((h[..., 2] > env('PV', 200)) & (h[..., 1] > 90) & (h[..., 0] * 2 > 195) & (h[..., 0] * 2 < 265)).astype(np.float32)


_silver = lambda H, S, V: (1 - _vc.ss(S, 0.15, 0.3)) * _vc.ss(V, 0.35, 0.5) * (1 - _vc.ss(V, 0.82, 0.92))
_gold = lambda H, S, V: _vc.ss(S, 0.25, 0.4) * ((H > 20) & (H < 62)) * _vc.ss(V, 0.3, 0.45)
STYLE = {
    'w': {'sat': env('ESAT', 1.0), 'gam': env('EGAM', 1.1), 'rough': 0.12, 'coat': 0.9, 'glass': env('GLASS', 0.25),
          'gstr': env('GSTR', 2.5), 'metal': lambda H, S, V: np.maximum(_silver(H, S, V), _gold(H, S, V)),
          'glow': lambda H, S, V: _vc.ss(V, 0.93, 0.99) * (S < 0.2) * 0.6, 'picglow': _picw},
    'b': {'sat': env('ESAT', 1.6), 'gam': env('EGAM', 1.6), 'rough': 0.1, 'coat': 1.0, 'gstr': env('GSTR', 4.0),
          'metal': lambda H, S, V: np.maximum(_vc.ss(V, 0.6, 0.7) * (1 - _vc.ss(S, 0.2, 0.35)), _gold(H, S, V)),
          'body': (70, 22, 10),
          'glow': lambda H, S, V: _vc.ss(V, 0.6, 0.85) * _vc.ss(S, 0.4, 0.6) * ((H > 195) & (H < 265)),
          'picglow': _picb},
}


def figure(P):
    return _vc.figure(P, TRIPO, STYLE, YAW)


MODELS = {t: figure for t in 'kqbnrp'}
