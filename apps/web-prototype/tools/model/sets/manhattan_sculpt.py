"""Manhattan Deco, sculpted (build as: build.py manhattan1 manhattan=manhattan_sculpt): cream enamel and gold against black lacquer and gold, emerald and ruby accents. Each piece is a true
3D shape made from its own hero picture (pics/manhattan/<side>-<type>.jpg, cut from the owner's
reference boards of 2026-11-12 and redrawn sharper) and painted from it: see sculpt.py."""
import hero
from sets import manhattan as base

SCULPT = True
SIDED = set('kqbnrp')
# set after tools/model/room.py has measured the closest pair (keep the worst at 0.97 or under)
SQUARE = 1.16
SEEDS = {}
# every piece stands as its picture shows it: the set faces the viewer in the game (face: 'viewer')
TURN = {}
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.45, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.36,
          'classify': {'gold_sat': 0.6, 'gold_val': 0.55}},
    'b': {'body': (0.4, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.6, 'gold_val': 0.55}},
}


def refs():
    return hero.refs(hero.pics('manhattan'), base.HEIGHTS)  # sizes measured from the owner's lineups


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {'w': {'k': 'art deco gentleman king chess piece, cream suit and long cape, gold trim',
       'q': 'art deco lady queen chess piece, cream gown, feather stole, gold sunburst headdress',
       'b': 'art deco man in cream trench coat and fedora holding a gold street lamp',
       'n': 'cream and gold art deco horse head chess knight, emerald fan panel',
       'r': 'cream art deco skyscraper chess rook, emerald lit windows, gold',
       'p': 'cream art deco pawn chess piece, sphere top, emerald sunburst panels'},
 'b': {'k': 'art deco gentleman king chess piece, black suit and long cape, gold trim, cane',
       'q': 'art deco lady queen chess piece, black gown, grey feather stole, gold sunburst headdress',
       'b': 'art deco man in black trench coat and fedora holding a gold street lamp',
       'n': 'black and gold art deco horse head chess knight, red fan panel',
       'r': 'black art deco skyscraper chess rook, gold lit windows',
       'p': 'black art deco pawn chess piece, sphere top, red sunburst panels'}}
