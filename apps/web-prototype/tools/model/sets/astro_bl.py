"""Space Explorers (owner's design C) in Blender from TRELLIS sculpts (free, on our CPU): each
piece is TRELLIS's whole model of the approved picture, sealed, its white or cobalt enamel and
red and blue stones glazed from the sculpt's own colours, gold bezels and rims as metal.
  /opt/bv/bin/python tools/model/bl.py astro_bl OUT.jpg k w"""
import bl
from sets._figset import make_models

PICS = 'tools/model/pics/astro-ref'
TRIPO = '/mnt/project-files/set-remodel/trellis/astro'
HEIGHTS = {'k': 1.7, 'q': 1.5, 'b': 1.32, 'n': 1.15, 'r': 1.0, 'p': 0.78}
TILT = 4.0
SQUARE = 0.95
_GOLD = bl.mat((70, 175, 228), 0.2, 1.0)
_CHROME = bl.mat((200, 200, 205), 0.12, 1.0)
MATS = {'w': {'gold': _GOLD, 'chrome': _CHROME}, 'b': {'gold': _GOLD, 'chrome': _CHROME}}
MODELS = make_models(sat={'w': 1.3, 'b': 1.5}, gamma={'w': 1.15, 'b': 1.0})
