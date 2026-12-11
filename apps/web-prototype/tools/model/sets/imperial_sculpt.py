"""Imperial Rome, sculpted: white Carrara marble against purple porphyry with gilded bronze. Each piece is a true 3D shape made by TripoSG from its own hero picture
(pics/imperial/<side>-<type>.jpg, the design the owner was shown) and painted from it: see sculpt.py
and tools/model/README.md section 5. Build as: build.py imperial1 imperial=imperial_sculpt."""
from sets import world_sculpt

SCULPT = True
SIDED = set('kqbnrp')
# the first start gave the white queen a shell in a thousand patches, whose table mesh
# collapses into facets, and the white pawn a lumpy ball
SEEDS = {'wq': 7, 'wp': 7}
TURN = {}
# broad design bases: heights keep each piece's widest part near 0.8 of a square
HEIGHTS = {'k': 1.69, 'q': 1.5, 'b': 1.49, 'n': 1.2, 'r': 1.0, 'p': 0.9}
LOOK = world_sculpt.look((0.42, 0.0), (0.3, 0.0))


def refs():
    return world_sculpt.refs('imperial', HEIGHTS)


WORDS = {'w': {'k': 'white marble spiral column chess king, gold laurel crown, orb and cross',
       'q': 'white marble spiral column chess queen, gold radiate crown',
       'b': 'white marble chess bishop, spiral column, gold',
       'n': 'white marble Roman horse head chess knight, gold',
       'r': 'white marble Colosseum arches chess rook',
       'p': 'white marble chess pawn, spiral column, gold'},
 'b': {'k': 'purple porphyry spiral column chess king, gold laurel crown, orb and cross',
       'q': 'purple porphyry chess queen, gold radiate crown',
       'b': 'purple porphyry chess bishop, gold',
       'n': 'purple porphyry horse head chess knight, gold',
       'r': 'purple porphyry Colosseum arches chess rook',
       'p': 'purple porphyry chess pawn, gold'}}
