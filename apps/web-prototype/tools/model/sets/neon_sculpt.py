"""Neon City, sculpted: polished chrome lit electric blue against black chrome lit neon pink.
Each piece is a true 3D shape made from its own hero picture (pics/neon/<side>-<type>.jpg, from
the user's board picture of 2026-11-12, 2aaea82c) and painted from it: see sculpt.py."""
import hero
from sets import neon

SCULPT = True
SIDED = set('kqbnrp')
# every piece stands as its picture shows it: the set faces the viewer in the game (face: 'viewer'
# in src/pieces3d.js), so the knights show their flanks, as on the owner's board
TURN = {}
LOOK = {
    'w': {'body': (0.4, 0.0), 'gold': 'chrome', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.9, 'gold_val': 0.9}},
    'b': {'body': (0.4, 0.0), 'gold': 'chrome', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.9, 'gold_val': 0.9}},
}


def refs():
    return hero.refs(hero.pics('neon'), neon.HEIGHTS)


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {
    'w': {'k': 'chess king, a chrome emperor in a long clear glass cloak with a city skyline inside, spiked crown, glowing cyan lights',
          'q': 'chess queen, a chrome empress in a glass gown with a city skyline inside, spiked crown, glowing cyan lights',
          'b': 'chess bishop, a hooded figure in a clear glass robe with a city skyline inside, chrome trim, glowing cyan lights',
          'n': 'chess knight, a chrome cyber horse head with a mane of glowing cyan blades, mechanical neck',
          'r': 'chess rook, a glass and chrome skyscraper tower with glowing cyan windows, a city round its foot',
          'p': 'chess pawn, the bust of a small chrome robot with glowing cyan lights'},
    'b': {'k': 'chess king, a black chrome emperor in a long dark glass cloak with a city skyline inside, spiked crown, glowing neon pink lights',
          'q': 'chess queen, a black chrome empress in a dark glass gown with a city skyline inside, spiked crown, glowing neon pink lights',
          'b': 'chess bishop, a hooded figure in a dark glass robe with a city skyline inside, black chrome trim, glowing neon pink lights',
          'n': 'chess knight, a black chrome cyber horse head with a mane of glowing neon pink blades, mechanical neck',
          'r': 'chess rook, a dark glass and black chrome skyscraper tower with glowing neon pink windows, a city round its foot',
          'p': 'chess pawn, the bust of a small black chrome robot with glowing neon pink lights'},
}
