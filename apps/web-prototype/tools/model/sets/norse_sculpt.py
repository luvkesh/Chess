"""Norse Carved, sculpted: pale birch against smoked bog oak, turned in rings and knife-carved, bronze bands. Each piece is a true 3D shape made by TripoSG from its own hero picture
(pics/norse/<side>-<type>.jpg, the design the owner was shown) and painted from it: see sculpt.py
and tools/model/README.md section 5. Build as: build.py norse1 norse=norse_sculpt."""
from sets import world_sculpt

SCULPT = True
SIDED = set('kqbnrp')
SEEDS = {}
TURN = {}
LOOK = world_sculpt.look((0.55, 0.0), (0.45, 0.0), gold='bronze', white_wb=False, cw={'gold_sat': 0.62, 'gold_val': 0.5}, cb={'gold_sat': 0.7, 'gold_val': 0.55})


def refs():
    return world_sculpt.refs('norse', {'p': 0.85})


WORDS = {'w': {'k': 'carved birch chess king, Mjolnir hammer crown',
       'q': 'carved birch chess queen, leaf circlet',
       'b': 'carved birch chess bishop, arrow rune cap',
       'n': 'carved birch dragon-prow horse head chess knight',
       'r': 'carved birch chess rook, four longhouse roof tiers',
       'p': 'carved birch toadstool chess pawn'},
 'b': {'k': 'dark bog oak chess king, Mjolnir crown',
       'q': 'dark bog oak chess queen, leaf circlet',
       'b': 'dark bog oak chess bishop, rune cap',
       'n': 'dark bog oak horse head chess knight',
       'r': 'dark bog oak longhouse tiers chess rook',
       'p': 'dark bog oak toadstool chess pawn'}}
