"""The Royal Army, sculpted (build as: build.py army1 army=army_sculpt): ivory marble with
saffron enamel and rubies against black marble with indigo enamel and emeralds, inlaid with gold.
Each piece is a true 3D shape made by TripoSG from its own hero picture in pics/army (the blended
design the owner chose on 2026-11-13) and painted from it: see sculpt.py. Replaces the carved
relief of sets/army.py, which the owner's rule of 2026-12-04 ("none of the pieces look like a
blown-up balloon") rules out."""
from sets import army
import hero

SCULPT = True
SIDED = set('kqbnrp')
# the animals are long: as with Forest's capes, let the widest pieces reach a little past 0.94
# and check with tools/model/room.py that no two pieces that can meet touch
SQUARE = 0.95
SEEDS = {}
# each piece stands as its picture shows it; the set faces the viewer (face: 'viewer'), so the
# camel, horse and elephant show their flanks to both players, as on the design sheet
TURN = {}
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.97), 'body': (0.45, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.36,
          'classify': {'gold': (30, 62), 'gold_sat': 0.55, 'gold_val': 0.5}},
    'b': {'body': (0.5, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold': (26, 62), 'gold_sat': 0.55, 'gold_val': 0.45}},
}


def refs():
    # the masks sit beside the pictures as <side>-<type>.mask.png (Segment Anything cuts, gaps
    # between legs kept open); army.refs reads them and gives the set's own heights
    return army.refs()


WORDS = {
    'w': {'k': 'bearded Indian king chess piece, ivory marble robe with saffron enamel and gold, jewelled crown, round gold plinth',
          'q': 'Indian queen chess piece, flowing ivory and gold gown, jewelled crown, round gold plinth',
          'b': 'camel rider chess piece, ivory camel with saffron saddle cloth, rider with sceptre, oval gold plinth',
          'n': 'horseman chess knight, rearing ivory horse, armoured rider with gold helmet, round plinth',
          'r': 'war elephant chess rook, ivory elephant with gold and red howdah, oval plinth',
          'p': 'Indian foot soldier chess pawn, ivory and saffron armour, gold helmet, sword, round plinth'},
    'b': {'k': 'bearded Indian king chess piece, indigo enamel robe with gold, emerald crown, black marble plinth',
          'q': 'Indian queen chess piece, indigo and gold gown, emerald crown, black and teal plinth',
          'b': 'camel rider chess piece, black marble camel, rider in indigo robe, oval black plinth',
          'n': 'horseman chess knight, rearing black marble horse, rider in teal and gold, round plinth',
          'r': 'war elephant chess rook, black marble elephant with indigo and gold cloth, rider in green, oval plinth',
          'p': 'Indian foot soldier chess pawn, indigo and gold armour, gold helmet, mace, black plinth'},
}
