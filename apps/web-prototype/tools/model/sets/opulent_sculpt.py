"""Opulent Emerald, sculpted (true 3D; trial build: build.py tst opulent=opulent_sculpt): each piece is a
solid shape made from its own hero picture (pics/opulent/<side>-<type>.jpg) and painted from it,
see sculpt.py. The turned and carved build this replaces is sets/opulent.py, whose heights it keeps.

DRAFT of 2026-12-03 by the first classic1 thread, written against the tools of PR #214 (knights
turned by TURN, before the game's face: 'viewer'). The set's true 3D work belongs to the later
thread (branch claude/project-thread-9qrswr); this file is kept for its per-piece WORDS only."""
import hero
from sets import opulent as turned

SCULPT = True
SIDED = set('kqbnrp')
# the knights are drawn side on, heads to the picture's right: turned to look down the file
TURN = {'n': -90}
# the pictures are the pieces' own colours: no gold tone is laid over them. Pearly ivory and
# green-black marble, polished; without a clearcoat (a true, uneven shape under one mirrors the whole room)
LOOK = {
    'w': {'body': (0.42, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3},
    'b': {'body': (0.42, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3},
}


def refs():
    return hero.refs(hero.pics('opulent'), turned.HEIGHTS)


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {
    'w': {'k': 'pearly ivory chess king, gold leaf bands, emeralds set in gold, gold crown with a cross on top',
          'q': 'pearly ivory chess queen, gold leaf bands, emeralds set in gold, gold crown of points',
          'b': 'pearly ivory chess bishop, mitre with gold bands and an emerald, gold base',
          'n': 'pearly ivory horse head chess knight, golden mane, gold sash, an emerald set in the gold base',
          'r': 'pearly ivory lantern tower chess rook, gold framed windows, gold battlements',
          'p': 'pearly ivory chess pawn, round head, gold collar, gold base with an emerald'},
    'b': {'k': 'green black marble chess king, gold leaf bands, emeralds set in gold, gold crown with a cross on top',
          'q': 'green black marble chess queen, gold leaf bands, emeralds set in gold, gold crown of points',
          'b': 'green black marble chess bishop, mitre with gold bands and an emerald, gold base',
          'n': 'green black marble horse head chess knight, golden mane, gold sash, an emerald set in the gold base',
          'r': 'green black marble lantern tower chess rook, gold framed windows glowing green, gold battlements',
          'p': 'green black marble chess pawn, round head, gold collar, gold base with an emerald'},
}
