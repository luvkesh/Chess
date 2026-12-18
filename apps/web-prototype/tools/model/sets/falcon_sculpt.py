"""Falcon & Pearl, sculpted (build as: build.py falcon1 falcon=falcon_sculpt): mother-of-pearl and gold against black pearl and gold.
Each piece is a true 3D shape made from its own hero picture (pics/falcon/<side>-<type>.jpg, from
the design sheet /mnt/project-files/set-remodel/designs/falcon.jpg) and painted from it: see sculpt.py."""
import hero

SCULPT = True
SIDED = set('kqbnrp')
SQUARE = 0.94
SEEDS = {}
TURN = {}
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.42, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.36,
          'classify': {'gold_sat': 0.45, 'gold_val': 0.5}},
    'b': {'body': (0.35, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.45, 'gold_val': 0.45}},
}


def refs():
    # the live set's heights (game units), so the rebuilt set stands as tall as the old one
    return hero.refs(hero.pics('falcon'), {'k': 1.7, 'q': 1.5, 'b': 1.32, 'n': 1.15, 'r': 1.0, 'p': 0.78})


WORDS = {
    'w': {'k': 'falcon & pearl king chess piece, mother-of-pearl and gold', 'q': 'falcon & pearl queen chess piece, mother-of-pearl and gold', 'b': 'falcon & pearl bishop chess piece, mother-of-pearl and gold', 'n': 'falcon & pearl knight chess piece, mother-of-pearl and gold', 'r': 'falcon & pearl rook chess piece, mother-of-pearl and gold', 'p': 'falcon & pearl pawn chess piece, mother-of-pearl and gold'},
    'b': {'k': 'falcon & pearl king chess piece, black pearl and gold', 'q': 'falcon & pearl queen chess piece, black pearl and gold', 'b': 'falcon & pearl bishop chess piece, black pearl and gold', 'n': 'falcon & pearl knight chess piece, black pearl and gold', 'r': 'falcon & pearl rook chess piece, black pearl and gold', 'p': 'falcon & pearl pawn chess piece, black pearl and gold'},
}
