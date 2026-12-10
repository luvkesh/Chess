"""Regency Gilt: ivory-white and jet-black lacquer with gold leaf. A closed gold crown of eight
points with a cross on the king, a gold coronet of six points on the queen, a pointed mitre dome
on the bishop, a horse with a flowing gold mane, a tower of five battlements, a ball-headed pawn.
No reference picture: the hero pictures are the live pieces redrawn richer (tools/model/pics/
regency, the design the owner picked), the black army recast from the white one so both share
one carving."""
import math

import hero
from sets import _royal

# near the live set's sizes (the game's own table is k 1.62, q 1.43, b 1.24, n 1.06, r 0.97, p 0.72), so
# the board keeps its room between pieces; a little taller where the new design has a finial
HEIGHTS = {'k': 1.7, 'q': 1.5, 'b': 1.32, 'n': 1.15, 'r': 1.0, 'p': 0.78}
HALF = {t: 'full' for t in 'kqbnrp'}
CLS = {'gold_sat': 0.42, 'gold_val': 0.3}
LOOK = {
    'w': {'body': 'lacquer', 'gold': (0.28, 1.0), 'gem': 'gem', 'gold_tone': None, 'gold_glow': 0.45, 'classify': CLS},
    'b': {'body': 'lacquer', 'gold': (0.28, 1.0), 'gem': 'gem', 'gold_tone': None, 'gold_glow': 0.45, 'classify': CLS},
}

# evenly lit before painting: ivory and black lacquer at one level each, gold leaf one clean metal
EVEN = {'w': {'body': 0.93, 'detail': 1.5, 'lo': 0.45, 'hi': 1.08, 'dark_gap': 15, 'glint': 9, 'fine': 0.1, 'rim': 3},
        'b': {'body': 0.07, 'detail': 1.2, 'hi': 1.6}}


def refs():
    _royal.setup()
    return hero.refs(_royal.pics('regency', EVEN), HEIGHTS)


SPEC = {
    'k': {'kind': 'crown', 'zc': 0.745, 'zp': 0.79, 'ztip': 0.905, 'points': 8, 'ball': 0.024,
          'cap': (0.775, 0.928, 0.3), 'top': ('cross', 0.925, 0.12)},
    'q': {'kind': 'crown', 'zc': 0.75, 'zp': 0.8, 'ztip': 0.905, 'points': 6, 'phase': math.pi / 6, 'ball': 0.02,
          'cap': (0.78, 0.89, 0.3), 'top': ('finial', 0.888, 0.05)},
    'b': {'kind': 'turned'},
    'n': {'kind': 'knight', 'z0': 0.215, 'thick': 0.32},
    'r': {'kind': 'rook', 'merlons': 5, 'depth': 0.15, 'notch': 0.8, 'gap': 0.6, 'wall': 0.06},
    'p': {'kind': 'turned'},
}


def build(t, refs):
    return _royal.build(t, refs, SPEC)
