"""Fantasy Marble, sculpted (true 3D; trial build: build.py tst fantasy=fantasy_sculpt): each piece is a
solid shape made from its own hero picture (pics/fantasy/<side>-<type>.jpg) and painted from it,
see sculpt.py. The turned and carved build this replaces is sets/fantasy.py, whose heights it keeps.

DRAFT of 2026-12-03 by the first classic1 thread, written against the tools of PR #214 (knights
turned by TURN, before the game's face: 'viewer'). The set's true 3D work belongs to the later
thread (branch claude/project-thread-9qrswr); this file is kept for its per-piece WORDS only."""
import hero
from sets import fantasy as turned

SCULPT = True
SIDED = set('kqbnrp')
# the knights are drawn side on, heads to the picture's right: turned to look down the file
TURN = {'n': -90}
# the pictures are the pieces' own colours: no gold tone is laid over them. White Calacatta and
# black Portoro marble, polished; without a clearcoat (a true, uneven shape under one mirrors the
# whole room). The black side's bronze ribbons are dim, so only bright, saturated pixels count as gold
LOOK = {
    'w': {'body': (0.42, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.42, 'gem_sat': 0.95}},
    'b': {'body': (0.42, 0.0), 'gold': 'bronze', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.5, 'gold_val': 0.5, 'gem_sat': 0.95}},
}


def refs():
    return hero.refs(hero.pics('fantasy'), turned.HEIGHTS)


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {
    'w': {'k': 'white marble chess king with grey veins, inlaid gold ribbons, crown of tall marble petals with a gold tip',
          'q': 'white marble chess queen with grey veins, inlaid gold ribbons, crown of marble petals',
          'b': 'white marble chess bishop with gold ribbons, a flame shaped head holding a pearl',
          'n': 'white marble horse head chess knight, swept back carved mane with gold veins',
          'r': 'white marble castle tower chess rook with grey veins, gold ribbon bands',
          'p': 'white marble chess pawn with grey veins, round head, gold ribbon band'},
    'b': {'k': 'black marble chess king with gold veins, inlaid bronze gold ribbons, crown of tall black petals with a gold tip',
          'q': 'black marble chess queen with gold veins, inlaid bronze gold ribbons, crown of black petals',
          'b': 'black marble chess bishop with bronze gold ribbons, a flame shaped head holding a pearl',
          'n': 'black marble horse head chess knight, swept back carved mane with bronze gold ribbons',
          'r': 'black marble castle tower chess rook with gold veins, bronze gold ribbon bands',
          'p': 'black marble chess pawn with gold veins, round head, bronze gold ribbon band'},
}
