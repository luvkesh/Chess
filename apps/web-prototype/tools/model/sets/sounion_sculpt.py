"""Gods of Sounion, sculpted: little statues for Poseidon's temple, white Parian marble against green-patina bronze. Each piece is a true 3D shape made by TripoSG from its own hero picture
(pics/sounion/<side>-<type>.jpg, the design the owner was shown) and painted from it: see sculpt.py
and tools/model/README.md section 5. Build as: build.py sounion1 sounion=sounion_sculpt."""
from sets import world_sculpt

SCULPT = True
SIDED = set('kqbnrp')
SEEDS = {}
TURN = {}
LOOK = world_sculpt.look((0.45, 0.0), (0.5, 0.35))


def refs():
    return world_sculpt.refs('sounion', {'k': 1.68, 'q': 1.56, 'b': 1.3}, holes='bkpnq')


WORDS = {'w': {'k': 'white marble statue of Poseidon with gold trident on plinth',
       'q': 'white marble statue of a goddess in a peplos, gold',
       'b': 'white marble breaking wave sculpture, gold',
       'n': 'white marble rearing horse statue, gold',
       'r': 'white marble Doric column',
       'p': 'white marble hoplite statue, spear and round shield, gold helmet'},
 'b': {'k': 'green bronze statue of Poseidon with trident',
       'q': 'green bronze statue of a goddess in a peplos',
       'b': 'green bronze breaking wave sculpture',
       'n': 'green bronze rearing horse statue',
       'r': 'green bronze Doric column',
       'p': 'green bronze hoplite statue, spear and shield'}}
