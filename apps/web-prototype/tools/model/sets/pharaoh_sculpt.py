"""Pharaoh's Treasure, sculpted (build as: build.py pharaoh1 pharaoh=pharaoh_sculpt): white alabaster and gold against black basalt and gold, blue and red gems. Each piece is a true
3D shape made from its own hero picture (pics/pharaoh/<side>-<type>.jpg, cut from the owner's
reference boards of 2026-11-12 and redrawn sharper) and painted from it: see sculpt.py."""
import hero
from sets import pharaoh as base

SCULPT = True
SIDED = set('kqbnrp')
# set after tools/model/room.py has measured the closest pair (keep the worst at 0.97 or under)
SQUARE = 1.02
SEEDS = {}
# every piece stands as its picture shows it: the set faces the viewer in the game (face: 'viewer')
TURN = {}
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.5, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.36,
          'classify': {'gold_sat': 0.6, 'gold_val': 0.55}},
    'b': {'body': (0.45, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.6, 'gold_val': 0.55}},
}


def refs():
    return hero.refs(hero.pics('pharaoh'), base.HEIGHTS)  # sizes measured from the owner's lineups


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {'w': {'k': 'pharaoh chess piece, striped blue and gold nemes headcloth, ivory body, ankh staff, gold plinth '
            'with blue gems',
       'q': 'egyptian queen chess piece, ivory and gold gown, gold collar, black hair, gold plinth',
       'b': 'lotus bishop chess piece, ivory and gold, glowing blue crystal flower top',
       'n': 'winged sphinx griffin chess knight, ivory body, blue and gold wings',
       'r': 'egyptian temple tower chess rook, sandstone with carved hieroglyphs and figures',
       'p': 'egyptian soldier chess pawn, ivory armour, round shield with ankh, spear'},
 'b': {'k': 'anubis jackal king chess piece, black and gold armour, striped nemes, gold staff with red gem',
       'q': 'egyptian queen chess piece, black and gold gown, red cape, gold crown',
       'b': 'black and gold bishop chess piece, red crystal top',
       'n': 'black anubis jackal sitting chess knight, gold collar',
       'r': 'black and gold egyptian tower chess rook, gold cobra, red lights',
       'p': 'egyptian soldier chess pawn, black armour, scarab shield, spear'}}
