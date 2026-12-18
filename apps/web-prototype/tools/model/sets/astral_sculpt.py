"""Astral Glass, sculpted: frosted moon-glass with silver against midnight glass with a blue
glow. Each piece is a true 3D shape made from its own hero picture (pics/astral/<side>-<type>.jpg,
from the user's pictures of 2026-11-12: lineup 22d85eab, pawns from board 0d79e2bb) and painted
from it: see sculpt.py."""
import hero
from sets import astral

SCULPT = True
SIDED = set('kqbnrp')
# every piece stands as its picture shows it: the set faces the viewer in the game (face: 'viewer'
# in src/pieces3d.js), so the knights show their flanks, as on the owner's board
TURN = {}
LOOK = {
    'w': {'body': (0.45, 0.0), 'gold': 'silver', 'gem': 'gem', 'gold_tone': None, 'emit': 0.4,
          'classify': {'gold_sat': 0.6, 'gold_val': 0.5}},
    'b': {'body': (0.35, 0.0), 'gold': 'silver', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.6, 'gold_val': 0.5}},
}


def refs():
    return hero.refs(hero.pics('astral'), astral.HEIGHTS)


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {
    'w': {'k': 'chess king of frosted white glass, tall flared body with silver ribs, a pearl ball ringed by thin golden orbits, a star cross on top, glowing warm from inside',
          'q': 'chess queen of frosted white glass, twisted hourglass body with silver ribbons, a crown of curved petals round a pearl, glowing warm from inside',
          'b': 'chess bishop of frosted white glass, twisted body, two silver ribbons crossing into a pointed arch that holds a pearl, a star spire on top',
          'n': 'chess knight, dragon horse head of frosted white glass with a spiked mane, silver ribbon and a compass star wheel',
          'r': 'chess rook of frosted white glass, a ring of square glass rods round a glowing pearl, fluted body, silver collar',
          'p': 'chess pawn of frosted white glass, a cone with a silver ribbon, a pearl ball on top inside a thin ring'},
    'b': {'k': 'chess king of midnight blue glass, tall flared body with golden ribs, a dark ball ringed by thin golden orbits, a star cross on top, blue glow inside',
          'q': 'chess queen of midnight blue glass, twisted hourglass body with golden ribbons, a crown of curved petals round a glowing violet ball',
          'b': 'chess bishop of midnight blue glass, twisted body, two golden ribbons crossing into a pointed arch that holds a blue pearl, a star spire on top',
          'n': 'chess knight, dragon horse head of midnight blue glass with a spiked violet mane, golden ribbon and a compass star wheel',
          'r': 'chess rook of midnight blue glass, a ring of square rods, fluted body with blue glow inside, golden collar',
          'p': 'chess pawn of midnight blue glass, a cone with a golden ribbon, a black glass ball on top inside a thin ring'},
}
