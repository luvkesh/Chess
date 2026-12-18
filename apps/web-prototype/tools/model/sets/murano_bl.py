"""Murano Glass (owner's refined design A3) in Blender from TRELLIS sculpts (free, on our CPU):
each piece is TRELLIS's whole model of the approved picture, sealed, its clear or cobalt glass and
coloured canes glazed from the sculpt's own colours under a high gloss, gold rims and crowns as metal.
  /opt/bv/bin/python tools/model/bl.py murano_bl OUT.jpg k w"""
import bl
from sets._figset import make_models

PICS = 'tools/model/pics/murano-ref'
TRIPO = '/mnt/project-files/set-remodel/trellis/murano'
HEIGHTS = {'k': 1.78, 'q': 1.5, 'b': 1.32, 'n': 1.15, 'r': 1.0, 'p': 0.78}   # king 1.12x (owner)
TILT = 4.0
SQUARE = 0.95
GLASS = True      # the body is packed as the game's see-through 'glass' slot
_GOLD = bl.mat((70, 175, 228), 0.18, 1.0)
_CHROME = bl.mat((200, 200, 205), 0.12, 1.0)
MATS = {'w': {'gold': _GOLD, 'chrome': _CHROME}, 'b': {'gold': _GOLD, 'chrome': _CHROME}}
# the knights are side views: the outline search finds their profile
MODELS = make_models(yaw={'w': {'n': None}, 'b': {'n': None}}, sat={'w': 1.3, 'b': 1.1}, gamma={'w': 1.1, 'b': 1.0},
                     glass={'w': 0.9, 'b': 0.9})
