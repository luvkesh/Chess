"""Olympian Marble, sculpted: white Pentelic marble against dark Eleusis marble with gilded bronze. Each piece is a true 3D shape made by TripoSG from its own hero picture
(pics/olympian/<side>-<type>.jpg, the design the owner was shown) and painted from it: see sculpt.py
and tools/model/README.md section 5. Build as: build.py olympian1 olympian=olympian_sculpt."""
from sets import world_sculpt

SCULPT = True
SIDED = set('kqbnrp')
SEEDS = {}
TURN = {}
# the design pictures' bases are broad: heights chosen so each piece's widest part stays near
# the live set's footprint (about 0.8 of a square) and the board does not look crowded
HEIGHTS = {'k': 1.69, 'q': 1.5, 'b': 1.49, 'n': 1.2, 'r': 1.0, 'p': 0.9}
LOOK = world_sculpt.look((0.42, 0.0), (0.4, 0.0))


def refs():
    return world_sculpt.refs('olympian', HEIGHTS)


WORDS = {'w': {'k': 'white marble fluted column chess king, gold laurel band, gold cross, Greek key base',
       'q': 'white marble Corinthian column chess queen, gold crown',
       'b': 'white marble chess bishop mitre on fluted column, gold bands',
       'n': 'white marble Parthenon horse head chess knight, gold bridle',
       'r': 'white marble round temple tower chess rook, battlements, gold Greek key frieze',
       'p': 'white marble chess pawn, ball on short fluted column, gold leaves'},
 'b': {'k': 'black marble fluted column chess king, gold laurel band, gold cross',
       'q': 'black marble Corinthian column chess queen, gold crown',
       'b': 'black marble chess bishop mitre, gold bands',
       'n': 'black marble horse head chess knight, gold bridle',
       'r': 'black marble round temple tower chess rook, gold Greek key frieze',
       'p': 'black marble chess pawn, ball on short column, gold'}}
