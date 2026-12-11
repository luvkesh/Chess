"""Indus Terracotta, sculpted: buff clay against red-slip clay, painted black, like the figures of Mohenjo-daro. Each piece is a true 3D shape made by TripoSG from its own hero picture
(pics/harappa/<side>-<type>.jpg, the design the owner was shown) and painted from it: see sculpt.py
and tools/model/README.md section 5. Build as: build.py harappa1 harappa=harappa_sculpt."""
from sets import world_sculpt

SCULPT = True
SIDED = set('kqbnrp')
SEEDS = {}
TURN = {}
# broad design bases: heights keep each piece's widest part near 0.8 of a square
HEIGHTS = {'k': 1.69, 'q': 1.5, 'b': 1.49, 'n': 1.2, 'r': 1.0, 'p': 0.9}
LOOK = world_sculpt.look((0.55, 0.0), (0.55, 0.0), white_wb=False, cw={'gold_sat': 0.75, 'gold_val': 0.6}, cb={'gold_sat': 0.95, 'gold_val': 0.9, 'gem_sat': 0.98})


def refs():
    return world_sculpt.refs('harappa', HEIGHTS, holes='n')


WORDS = {'w': {'k': 'buff terracotta priest-king figure, trefoil robe',
       'q': 'buff terracotta figure with fan headdress',
       'b': 'buff terracotta seal pillar with unicorn bull',
       'n': 'buff terracotta toy horse',
       'r': 'buff mud-brick granary tower',
       'p': 'buff terracotta jar with bead head'},
 'b': {'k': 'red slip terracotta priest-king figure, black paint',
       'q': 'red terracotta figure with fan headdress',
       'b': 'red terracotta seal pillar',
       'n': 'red terracotta toy horse',
       'r': 'red mud-brick granary tower',
       'p': 'red terracotta jar with bead head'}}
