"""Inca Stone, sculpted: pale granite against dark andesite, with hammered gold and turquoise. Each piece is a true 3D shape made by TripoSG from its own hero picture
(pics/inca/<side>-<type>.jpg, the design the owner was shown) and painted from it: see sculpt.py
and tools/model/README.md section 5. Build as: build.py inca1 inca=inca_sculpt."""
from sets import world_sculpt

SCULPT = True
SIDED = set('kqbnrp')
SEEDS = {}
TURN = {}
LOOK = world_sculpt.look((0.6, 0.0), (0.6, 0.0))


def refs():
    return world_sculpt.refs('inca')


WORDS = {'w': {'k': 'pale granite masonry chess king, gold Inti sun',
       'q': 'pale granite chess queen, gold crescent moon',
       'b': 'pale granite chess bishop, gold tumi knife',
       'n': 'pale granite llama head chess knight',
       'r': 'pale granite square tower, trapezoid doorway',
       'p': 'pale granite milestone chess pawn'},
 'b': {'k': 'dark andesite masonry chess king, gold sun',
       'q': 'dark andesite chess queen, gold crescent moon',
       'b': 'dark andesite chess bishop, gold tumi',
       'n': 'dark andesite llama head chess knight',
       'r': 'dark andesite square tower, trapezoid doorway',
       'p': 'dark andesite milestone chess pawn'}}
