"""Sun Kingdom and Shadow Legion, sculpted (build as: build.py sunshadow1 sunshadow=sunshadow_sculpt):
a cheerful sun kingdom in ivory, royal blue and gold against a shadow legion in purple, black
obsidian and dark gold. Each piece is a true 3D shape made from its own hero picture
(pics/sunshadow/<side>-<type>.jpg). The owner's board picture of 2026-11-12 (a1778643) is
built from another company's characters, so these are original designs in its colours and mood,
drawn for the set and chosen by the owner on 2026-12-10; see sculpt.py."""
import hero

SCULPT = True
SIDED = set('kqbnrp')
SEEDS = {}
TURN = {}
HEIGHTS = {
    'w': {'k': 1.75, 'q': 1.66, 'b': 1.6, 'n': 1.4, 'r': 1.45, 'p': 1.1},
    'b': {'k': 1.75, 'q': 1.66, 'b': 1.6, 'n': 1.3, 'r': 1.45, 'p': 1.1},
}
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.42, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.36,
          'classify': {'gold_sat': 0.6, 'gold_val': 0.55}},
    'b': {'body': (0.5, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.32,
          'classify': {'gold_sat': 0.62, 'gold_val': 0.55}},
}


def refs():
    return hero.refs(hero.pics('sunshadow'), HEIGHTS)


WORDS = {
    'w': {'k': 'jolly old sun king chess piece, white beard, gold crown, red and ermine robe, sun sceptre, gold plinth',
          'q': 'sun queen chess piece, auburn curls, gold crown, pink and royal blue gown, gold plinth',
          'b': 'old wizard chess bishop, white beard, tall blue mitre, blue and gold robe, gold staff',
          'n': 'golden griffin chess knight with blue wings and blue saddle cloth, gold plinth',
          'r': 'white stone castle turret chess rook with a blue cone roof and arched blue door',
          'p': 'sun guard chess pawn, round gold helmet, blue tunic with gold sun badge, gold plinth'},
    'b': {'k': 'horned shadow tyrant king chess piece, purple and black armour, gold horns, dark gold sceptre',
          'q': 'dark sorceress queen chess piece, long black hair, horned crown, purple and black gown',
          'b': 'hooded shadow monk chess bishop, purple robe, gold halo, gold staff',
          'n': 'purple shadow beast chess knight with gold horns and armour',
          'r': 'black obsidian tower chess rook crowned with gold spikes and purple gems',
          'p': 'horned purple imp chess pawn with gold horns, crouching on a dark rock'},
}
