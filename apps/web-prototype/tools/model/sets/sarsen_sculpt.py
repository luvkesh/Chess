"""Sarsen Stones, sculpted: pale sarsen against blue-grey bluestone, hammer-dressed like Stonehenge. Each piece is a true 3D shape made by TripoSG from its own hero picture
(pics/sarsen/<side>-<type>.jpg, the design the owner was shown) and painted from it: see sculpt.py
and tools/model/README.md section 5. Build as: build.py sarsen1 sarsen=sarsen_sculpt."""
from sets import world_sculpt

SCULPT = True
SIDED = set('kqbnrp')
SEEDS = {}
TURN = {}
LOOK = world_sculpt.look('matte stone', (0.62, 0.0), gold='matte stone')


def refs():
    return world_sculpt.refs('sarsen', holes='q')


WORDS = {'w': {'k': 'pale sarsen standing stone with tiny trilithon',
       'q': 'pale holed standing stone',
       'b': 'pale pointed standing stone with notch',
       'n': 'pale stone horse head',
       'r': 'pale stone tower ringed with standing stones',
       'p': 'pale pebble on rough stone base'},
 'b': {'k': 'blue-grey bluestone standing stone with trilithon',
       'q': 'blue-grey holed standing stone',
       'b': 'blue-grey pointed standing stone',
       'n': 'blue-grey stone horse head',
       'r': 'blue-grey stone tower ringed with standing stones',
       'p': 'blue-grey pebble on rough base'}}
