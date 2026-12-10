"""Dino Kingdom, sculpted (build as: build.py dino1 dino=dino_sculpt): fossil bone with amber and
ferns against lava stone with glowing cracks. Each piece is a true 3D shape made from its own
hero picture (pics/dino/<side>-<type>.jpg, cut from the owner's lineup picture of 2026-11-12,
2297d987, and redrawn sharper at strength 0.55) and painted from it: see sculpt.py."""
import hero

SCULPT = True
SIDED = set('kqbnrp')
SEEDS = {}
# tools/model/room.py: at the default size the closest two pieces filled 0.88 of the gap between
# their squares, so the set stands a little larger, as the live set does (worst about 0.95)
SQUARE = 1.02
# every piece stands as its picture shows it; the set faces the viewer (face: 'viewer')
TURN = {}
# the pieces' sizes in game units, from the lineup picture (picture/cutouts.py)
HEIGHTS = {
    'w': {'k': 1.750, 'q': 1.603, 'b': 1.489, 'n': 1.314, 'r': 1.342, 'p': 0.844},
    'b': {'k': 1.750, 'q': 1.603, 'b': 1.489, 'n': 1.314, 'r': 1.342, 'p': 0.844},
}
# polished fossil bone (a touch of blue so the warm room keeps it ivory) against matt lava stone;
# gold trim, amber gems
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.5, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.36,
          'classify': {'gold_sat': 0.72, 'gold_val': 0.6}},
    'b': {'body': (0.8, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.66, 'gold_val': 0.62}},
}


def refs():
    return hero.refs(hero.pics('dino'), HEIGHTS)


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {
    'w': {'k': 'tyrannosaurus king chess piece in fossil bone ivory, spiked gold crown, draped cape, amber jewel',
          'q': 'crested dinosaur queen chess piece in fossil bone ivory, fan crest, flowing gown, amber jewel',
          'b': 'amber crystal obelisk chess bishop with an ammonite inside, fossil bone base',
          'n': 'triceratops chess knight in fossil bone ivory standing on a rock with ferns',
          'r': 'round fossil bone castle tower chess rook, battlements, amber windows, fern carvings',
          'p': 'baby dinosaur hatching from a cracked fossil bone egg chess pawn'},
    'b': {'k': 'roaring tyrannosaurus king chess piece in lava stone, gold crown, dark red cape, bone necklace',
          'q': 'crested dinosaur queen chess piece in lava stone, red crest, dark red gown, gold necklace',
          'b': 'lava stone obelisk chess bishop with ammonite and ring of bone tusks',
          'n': 'velociraptor chess knight in lava stone with red crest on a glowing lava rock',
          'r': 'square lava stone castle tower chess rook, red banner, glowing cracks',
          'p': 'glowing amber dinosaur egg held by bone claws chess pawn, lava stone base'},
}
