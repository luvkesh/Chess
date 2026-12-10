"""Royal Navy, sculpted (true 3D; trial build: build.py tst navy=navy_sculpt): each piece is a
solid shape made from its own hero picture (pics/navy/<side>-<type>.jpg) and painted from it,
see sculpt.py. The turned and carved build this replaces is sets/navy.py, whose heights it keeps.

DRAFT of 2026-12-03 by the first classic1 thread, written against the tools of PR #214 (knights
turned by TURN, before the game's face: 'viewer'). The set's true 3D work belongs to the later
thread (branch claude/project-thread-9qrswr); this file is kept for its per-piece WORDS only."""
import hero
from sets import navy as turned

SCULPT = True
SIDED = set('kqbnrp')
# the knights are drawn side on, heads to the picture's right: turned to look down the file
TURN = {'n': -90}
# the pictures are the pieces' own colours: no gold tone is laid over them. Polished ivory and
# navy marble; without a clearcoat (a true, uneven shape under one mirrors the whole room)
LOOK = {
    'w': {'body': (0.42, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3},
    'b': {'body': (0.42, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3},
}


def refs():
    return hero.refs(hero.pics('navy'), turned.HEIGHTS)


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {
    'w': {'k': 'ivory chess king, gold filigree and ruby lozenges, gold crown of leaves with a cross on top',
          'q': 'ivory chess queen, gold filigree and ruby lozenges, gold crown of leaves with a ball on top',
          'b': 'ivory chess bishop, tall mitre with gold bands and a gold ball on top, gold filigree base',
          'n': 'ivory horse head chess knight, flowing golden mane, gold filigree collar and base',
          'r': 'ivory castle tower chess rook, battlements trimmed in gold, gold filigree bands',
          'p': 'ivory chess pawn, round pearl head, gold collar and gold base band'},
    'b': {'k': 'navy blue marble chess king, gold filigree and sapphires, gold crown of leaves with a cross on top',
          'q': 'navy blue marble chess queen, gold filigree and sapphires, gold crown of leaves with a ball on top',
          'b': 'navy blue marble chess bishop, tall mitre with gold bands and a gold ball on top, gold filigree base',
          'n': 'navy blue horse head chess knight, flowing golden mane, gold filigree collar and base',
          'r': 'navy blue marble castle tower chess rook, battlements trimmed in gold, gold filigree bands',
          'p': 'navy blue marble chess pawn, round dark pearl head, gold collar and gold base band'},
}
