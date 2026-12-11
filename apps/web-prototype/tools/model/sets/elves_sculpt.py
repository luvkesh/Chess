"""Orcs and Elves, sculpted (build as: build.py elves1 elves=elves_sculpt): high elves in ivory,
gold and sapphire against orcs in dark iron, blood-red leather and bone. Each piece is a true 3D
shape made from its own hero picture (pics/elves/<side>-<type>.jpg), cut from the owner's lineup
picture of 2026-11-12 (168b739a) and redrawn sharper at strength 0.55. The set is an original
design in that mood: the orcs' emblems on banners and plinth shields were painted out before
redrawing, and no franchise name, logo or character is used."""
import hero

SCULPT = True
SIDED = set('kqbnrp')
SEEDS = {}
TURN = {}
# the orc warchief's fur mantle and hammer flare wide, as in the owner's picture
SQUARE = 1.0
HEIGHTS = {
    'w': {'k': 1.75, 'q': 1.68, 'b': 1.62, 'n': 1.5, 'r': 1.5, 'p': 1.2},
    'b': {'k': 1.75, 'q': 1.68, 'b': 1.62, 'n': 1.35, 'r': 1.5, 'p': 1.12},
}
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.45, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.36,
          'classify': {'gold_sat': 0.6, 'gold_val': 0.55}},
    'b': {'body': (0.75, 0.0), 'gold': 'bronze', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.72, 'gold_val': 0.62}},
}


def refs():
    return hero.refs(hero.pics('elves'), HEIGHTS)


WORDS = {
    'w': {'k': 'high elf king chess piece, ivory and gold plate armour, dark blue cape, leaf crown, hands on a crystal sword',
          'q': 'high elf queen chess piece, long golden hair, leaf tiara, white and gold gown with blue trim',
          'b': 'hooded elf priestess chess bishop, blue and ivory robes, staff with blue crystal',
          'n': 'white stag chess knight, golden antlers, blue and gold barding, on a rock',
          'r': 'elven crystal shrine tower chess rook, ivory and gold spires, blue crystal windows, ivy',
          'p': 'elf sentinel chess pawn, ivory and gold armour, spear, tall blue shield'},
    'b': {'k': 'orc warchief king chess piece, white wolf fur mantle, spiked iron and red armour, great war hammer',
          'q': 'orc warrior queen chess piece, red braided hair, spiked iron and red leather armour',
          'b': 'hooded orc shaman chess bishop, horned skull staff, tattered red robes, skulls',
          'n': 'grey dire wolf chess knight in spiked iron armour crouching on a rock',
          'r': 'spiked dark stone orc war tower chess rook, fire inside, red banner',
          'p': 'crouching orc grunt chess pawn with a big axe, spiked iron and red armour'},
}
