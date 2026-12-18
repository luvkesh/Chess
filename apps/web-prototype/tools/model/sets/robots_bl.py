"""Robot Squad (owner's design B2) in Blender from TRELLIS sculpts (free, on our CPU): each robot
is TRELLIS's whole model of the approved picture, sealed, its own colours glazed as enamel,
golden trim as metal and plain grey joints as polished steel.
  /opt/bv/bin/python tools/model/bl.py robots_bl OUT.jpg k w"""
import bl
from sets._figset import make_models

PICS = 'tools/model/pics/robots-ref'
TRIPO = '/mnt/project-files/set-remodel/trellis/robots'
HEIGHTS = {'k': 1.7, 'q': 1.5, 'b': 1.32, 'n': 1.15, 'r': 1.0, 'p': 0.78}
TILT = 4.0
SQUARE = 0.95
_GOLD = bl.mat((70, 175, 228), 0.2, 1.0)
_CHROME = bl.mat((200, 200, 205), 0.12, 1.0)
_DCHROME = bl.mat((90, 90, 95), 0.15, 1.0)
MATS = {'w': {'gold': _GOLD, 'chrome': _CHROME}, 'b': {'gold': _GOLD, 'chrome': _DCHROME}}
MODELS = make_models(yaw={'w': {'n': None}, 'b': {'n': None}}, sat={'w': 1.4, 'b': 0.4}, gamma={'w': 1.15, 'b': 1.8}, chrome={'w': True, 'b': True})
