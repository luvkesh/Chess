"""Classic Staunton, sculpted (build as: build.py staunton1 staunton=staunton_sculpt): polished boxwood against polished ebony.
Each piece is a true 3D shape made from its own hero picture (pics/staunton/<side>-<type>.jpg, from
the design sheet /mnt/project-files/set-remodel/designs/staunton.jpg) and painted from it: see sculpt.py."""
import hero

SCULPT = True
SIDED = set('kqbnrp')
SQUARE = 0.94
SEEDS = {}
TURN = {}
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.45, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.36,
          'classify': {'gold_sat': 0.95, 'gold_val': 0.5}},
    'b': {'body': (0.35, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.95, 'gold_val': 0.45}},
}


def refs():
    # the live set's heights (game units), so the rebuilt set stands as tall as the old one
    return hero.refs(hero.pics('staunton'), {'k': 1.7, 'q': 1.5, 'b': 1.32, 'n': 1.15, 'r': 1.0, 'p': 0.78})


WORDS = {
    'w': {'k': 'classic staunton king chess piece, polished boxwood', 'q': 'classic staunton queen chess piece, polished boxwood', 'b': 'classic staunton bishop chess piece, polished boxwood', 'n': 'classic staunton knight chess piece, polished boxwood', 'r': 'classic staunton rook chess piece, polished boxwood', 'p': 'classic staunton pawn chess piece, polished boxwood'},
    'b': {'k': 'classic staunton king chess piece, polished ebony', 'q': 'classic staunton queen chess piece, polished ebony', 'b': 'classic staunton bishop chess piece, polished ebony', 'n': 'classic staunton knight chess piece, polished ebony', 'r': 'classic staunton rook chess piece, polished ebony', 'p': 'classic staunton pawn chess piece, polished ebony'},
}
