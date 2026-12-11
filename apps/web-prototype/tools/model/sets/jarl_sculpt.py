"""Jarls of the Fjord, sculpted (build as: build.py jarl1 jarl=jarl_sculpt): gold and ivory with
deep blue cloaks and white fur against dark iron and leather with grey fur and blue runes. Each
piece is a true 3D shape made from its own hero picture (pics/jarl/<side>-<type>.jpg, cut from
the owner's lineup picture of 2026-11-12, 46f45cce, and redrawn sharper at strength 0.55) and
painted from it: see sculpt.py."""
import hero

SCULPT = True
SIDED = set('kqbnrp')
SEEDS = {}
TURN = {}
HEIGHTS = {
    'w': {'k': 1.750, 'q': 1.739, 'b': 1.744, 'n': 1.436, 'r': 1.682, 'p': 1.037},
    'b': {'k': 1.750, 'q': 1.739, 'b': 1.744, 'n': 1.436, 'r': 1.682, 'p': 1.037},
}
LOOK = {
    'w': {'wb': (1.04, 1.0, 0.97), 'body': (0.55, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.34,
          'classify': {'gold_sat': 0.6, 'gold_val': 0.5}},
    'b': {'body': (0.75, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.62, 'gold_val': 0.52}},
}


def refs():
    return hero.refs(hero.pics('jarl'), HEIGHTS)


WORDS = {
    'w': {'k': 'viking jarl king chess piece, gold crown, braided beard, hands on a great sword, deep blue cloak, white fur, gold armour',
          'q': 'viking shieldmaiden queen chess piece, winged helm, long braids, gold and ivory gown, white fur mantle',
          'b': 'hooded viking seer chess bishop, long grey beard, gold staff with blue crystal, fur cloak',
          'n': 'rearing white wolf chess knight in gold armour with blue cloth',
          'r': 'round gold viking watchtower chess rook with round shield and blue banners',
          'p': 'viking huscarl chess pawn, gold helm, spear, round gold shield'},
    'b': {'k': 'viking warlord king chess piece, horned helm, grey beard, hands on a great sword, dark iron, grey fur',
          'q': 'dark viking sorceress queen chess piece, antler crown, long black hair, leather and fur gown',
          'b': 'horned hooded viking shaman chess bishop, skulls, staff with glowing blue orb, grey fur',
          'n': 'rearing dark grey wolf chess knight with glowing blue runes and spiked armour',
          'r': 'dark iron viking watchtower chess rook with spikes, ram skull, fire inside, red banner',
          'p': 'viking raider chess pawn, iron helm, axe, round red shield, grey fur'},
}
