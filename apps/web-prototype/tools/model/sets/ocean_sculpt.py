"""Coral Kingdom, sculpted (build as: build.py ocean ocean=ocean_sculpt): pearl, mother-of-pearl and gold against black pearl, iridescent violet and gold. Each piece is a true
3D shape made from its own hero picture (pics/ocean/<side>-<type>.jpg, cut from the owner's
reference boards of 2026-11-12 and redrawn sharper) and painted from it: see sculpt.py."""
import hero
from sets import ocean as base

SCULPT = True
SIDED = set('kqbnrp')
# set after tools/model/room.py has measured the closest pair (keep the worst at 0.97 or under)
SQUARE = 0.94
SEEDS = {}
# every piece stands as its picture shows it: the set faces the viewer in the game (face: 'viewer')
TURN = {}
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.35, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.36,
          'classify': {'gold_sat': 0.6, 'gold_val': 0.55}},
    'b': {'body': (0.35, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.6, 'gold_val': 0.55}},
}


def refs():
    return hero.refs(hero.pics('ocean'), base.HEIGHTS)  # sizes measured from the owner's lineups


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {'w': {'k': 'sea king chess piece, white beard, gold crown, gold trident, pearl armour, shell and waves base',
       'q': 'mermaid queen chess piece, golden hair, iridescent tail, pearl crown',
       'b': 'conch shell bishop chess piece, pearl, coral, gold',
       'n': 'pearl white seahorse chess knight, gold fins',
       'r': 'white lighthouse chess rook, gold dome, coral and waves',
       'p': 'giant pearl on gold lotus cup chess pawn, teal gems'},
 'b': {'k': 'dark sea king chess piece, black beard, gold crown, gold trident, black armour, shell base',
       'q': 'mermaid queen chess piece, black hair, iridescent tail, gold crown',
       'b': 'black iridescent conch shell bishop chess piece, pearl',
       'n': 'black iridescent seahorse chess knight, gold fins',
       'r': 'dark blue lighthouse chess rook, gold trim, waves',
       'p': 'black pearl on ivory lotus cup chess pawn, teal gems'}}
