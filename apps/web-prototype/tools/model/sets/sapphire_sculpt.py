"""Royal Ivory and Sapphire, sculpted (true 3D; trial build: build.py tst sapphire=sapphire_sculpt): each piece is a
solid shape made from its own hero picture (pics/sapphire/<side>-<type>.jpg) and painted from it,
see sculpt.py. The turned and carved build this replaces is sets/sapphire.py, whose heights it keeps.

DRAFT of 2026-12-03 by the first classic1 thread, written against the tools of PR #214 (knights
turned by TURN, before the game's face: 'viewer'). The set's true 3D work belongs to the later
thread (branch claude/project-thread-9qrswr); this file is kept for its per-piece WORDS only."""
import hero
from sets import sapphire as turned

SCULPT = True
SIDED = set('kqbnrp')
# the knights are drawn side on, heads to the picture's right: turned to look down the file
TURN = {'n': -90}
# the pictures are the pieces' own colours: no gold tone is laid over them. Glazed porcelain
# and deep blue enamel; without a clearcoat (a true, uneven shape under one mirrors the whole room)
LOOK = {
    'w': {'body': (0.4, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3},
    'b': {'body': (0.4, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3},
}


def refs():
    return hero.refs(hero.pics('sapphire'), turned.HEIGHTS)


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {
    'w': {'k': 'ivory porcelain chess king, gold leaf scrollwork, sapphire blue enamel bands, gold crown with a cross on top',
          'q': 'ivory porcelain chess queen, gold leaf scrollwork, sapphire blue enamel bands, gold crown with a ball on top',
          'b': 'ivory porcelain chess bishop, mitre with gold leaf bands, sapphire blue enamel base band',
          'n': 'ivory porcelain horse head chess knight, golden mane, gold leaf collar, blue and gold base band',
          'r': 'ivory porcelain castle tower chess rook, gold trimmed battlements, blue and gold bands',
          'p': 'ivory porcelain chess pawn, round head, gold collar, blue and gold base band'},
    'b': {'k': 'deep navy blue enamel chess king, gold leaf scrollwork, blue crown with gold trim and an ivory cross on top',
          'q': 'deep navy blue enamel chess queen, gold leaf scrollwork, blue crown with gold trim and a gold ball on top',
          'b': 'deep navy blue enamel chess bishop, mitre with gold leaf bands, gold base band',
          'n': 'deep navy blue enamel horse head chess knight, golden mane, gold leaf collar and base band',
          'r': 'deep navy blue enamel castle tower chess rook, gold trimmed battlements, gold bands',
          'p': 'deep navy blue enamel chess pawn, round head, gold collar and gold base band'},
}
