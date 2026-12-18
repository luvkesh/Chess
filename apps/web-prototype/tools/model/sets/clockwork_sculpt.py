"""Clockwork Brass, sculpted: ivory enamel against dark bronze, all set in polished brass, with
gears and little lamps. Each piece is a true 3D shape made from its own hero picture
(pics/clockwork/<side>-<type>.jpg, from the user's pictures of 2026-11-12, 05344cff and 2d7557d5)
and painted from it: see sculpt.py."""
import hero
from sets import clockwork

SCULPT = True
SIDED = set('kqbnrp')
# every piece stands as its picture shows it: the set faces the viewer in the game (face: 'viewer'
# in src/pieces3d.js), so the knights show their flanks, as on the owner's board
TURN = {}
LOOK = {
    'w': {'wb': (1.04, 1.0, 0.97), 'body': (0.4, 0.0), 'gold': 'brass', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.7, 'gold_val': 0.5}},
    'b': {'body': (0.45, 0.6), 'gold': 'brass', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.68, 'gold_val': 0.5}},
}


def refs():
    return hero.refs(hero.pics('clockwork'), clockwork.HEIGHTS)


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {
    'w': {'k': 'steampunk chess king, ivory enamel body in a polished brass cage with gears inside, brass crown with a cross',
          'q': 'steampunk chess queen, cut crystal body in brass petals, brass crown with red gems and a crystal point',
          'b': 'steampunk chess bishop, a brass armillary sphere of rings on an ivory and brass stem',
          'n': 'steampunk chess knight, an ivory unicorn head with a brass wing, a brass gear wheel at its chest',
          'r': 'steampunk chess rook, an ivory lighthouse tower with a glowing lantern room, brass roof with a red flag, arched door',
          'p': 'steampunk chess pawn, a glowing glass lamp bulb on an ivory and brass pedestal with gears'},
    'b': {'k': 'steampunk chess king, dark bronze body in a polished brass cage with gears inside, bronze crown with red gems and a cross',
          'q': 'steampunk chess queen, smoked crystal body in brass petals, brass crown with red gems and a crystal point',
          'b': 'steampunk chess bishop, a dark bronze armillary sphere of brass rings on a bronze stem',
          'n': 'steampunk chess knight, a dark bronze horse head with brass bridle and gears',
          'r': 'steampunk chess rook, a dark bronze lighthouse tower with a glowing lantern room, brass roof with a weather vane, arched door',
          'p': 'steampunk chess pawn, a glowing glass lamp bulb on a dark bronze and brass pedestal with gears'},
}
