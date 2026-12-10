"""Dragon and Pagoda, sculpted (build as: build.py pagoda1 pagoda=pagoda_sculpt): white porcelain with red silk and gold against midnight-blue lacquer with gold and glowing blue. Each piece is a true
3D shape made from its own hero picture (pics/pagoda/<side>-<type>.jpg, cut from the owner's
reference boards of 2026-11-12 and redrawn sharper) and painted from it: see sculpt.py."""
import hero
from sets import pagoda as base

SCULPT = True
SIDED = set('kqbnrp')
# set after tools/model/room.py has measured the closest pair (keep the worst at 0.97 or under)
SQUARE = 0.94
SEEDS = {}
# every piece stands as its picture shows it: the set faces the viewer in the game (face: 'viewer')
TURN = {}
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.4, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.36,
          'classify': {'gold_sat': 0.6, 'gold_val': 0.55}},
    'b': {'body': (0.4, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.6, 'gold_val': 0.55}},
}


def refs():
    return hero.refs(hero.pics('pagoda'), base.HEIGHTS)  # sizes measured from the owner's lineups


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {'w': {'k': 'porcelain king chess piece, white robe with red sash, gold cross crown, gold plinth',
       'q': 'porcelain queen chess piece, white gown with red sash, gold crown',
       'b': 'porcelain bishop chess piece, gold flame-shaped top with red jewel',
       'n': 'white porcelain dragon lion head chess knight, gold mane, red scarf',
       'r': 'white porcelain pagoda lantern chess rook, gold roofs, glowing amber windows',
       'p': 'porcelain pawn chess piece, pearl ball, red silk cape, gold plinth'},
 'b': {'k': 'midnight blue lacquer king chess piece, gold trim, glowing blue, gold cross',
       'q': 'midnight blue lacquer queen chess piece, gold trim, glowing blue gems',
       'b': 'midnight blue lacquer bishop chess piece, glowing blue crystal flower top',
       'n': 'midnight blue dragon chess knight, glowing blue scales',
       'r': 'midnight blue pagoda lantern chess rook, glowing blue windows',
       'p': 'midnight blue lacquer pawn chess piece, round ball top, gold star collar'}}
