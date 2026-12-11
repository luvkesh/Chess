"""Fire and Ice, sculpted (build as: build.py elemental1 elemental=elemental_sculpt): the Ice Court (white) in glacier crystal with frost-wolf knights, the
Fire Court (black) in red-hot stone with dragon knights. Each piece is a true 3D shape made from
its own hero picture (pics/elemental/<side>-<type>.jpg, cut from the user's lineup picture of
2026-11-12, c2d5507c, and redrawn sharper) and painted from it: see sculpt.py."""
import hero
from sets import elemental

SCULPT = True
SIDED = set('kqbnrp')
# every piece stands as its picture shows it: the set faces the viewer in the game (face: 'viewer'
# in src/pieces3d.js), so the knights show their flanks, as on the owner's board
TURN = {}
# the pictures are the pieces' colours as they are. Ice is smooth but not a mirror (a true shape
# under a mirror finish shows the room in every lump); fire-stone is rough, its cracks glow.
LOOK = {
    'w': {'wb': (1.06, 1.0, 0.95), 'body': (0.3, 0.0), 'gold': 'silver', 'gem': 'gem', 'gold_tone': None, 'emit': 0.42,
          'classify': {'gold_sat': 0.9, 'gold_val': 0.9}},
    'b': {'body': (0.7, 0.0), 'gold': 'silver', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.9, 'gold_val': 0.9}},
}


def refs():
    return hero.refs(hero.pics('elemental'), elemental.HEIGHTS)


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {
    'w': {'k': 'ice king chess piece, glacier crystal robes with a fur collar, crown of ice, long beard, snowflake staff',
          'q': 'ice queen chess piece, crystal gown, long silver hair, crown of ice shards',
          'b': 'ice crystal chess bishop, twisted ribbons of clear ice round a glowing blue crystal',
          'n': 'frost wolf chess knight carved from glacier ice, spiked ice fur, glowing blue eyes',
          'r': 'ice block tower chess rook, battlements, blue banner with a snowflake, glowing from inside',
          'p': 'ice orb chess pawn, a glowing crystal ball held in shards of ice'},
    'b': {'k': 'fire king chess piece, dark scaled armour with glowing lava cracks, cape of flame, golden crown, flaming staff',
          'q': 'fire queen chess piece, flowing hair of flame, dark scaled gown with glowing lava cracks, crown',
          'b': 'lava stone chess bishop, twisted dark stone round a glowing orange crystal',
          'n': 'fire dragon chess knight, dark scales with glowing cracks, horns, mane of flame',
          'r': 'lava stone tower chess rook, battlements, glowing lava cracks between the stones',
          'p': 'lava orb chess pawn, a glowing molten ball held in dark stone claws'},
}
