"""Opulent Emerald, sculpted (build as: build.py <pack> opulent=opulent_sculpt): ivory with gold against emerald-green marble with gold.
Each piece is a true 3D shape made by TripoSG from its own hero picture (pics/opulent, the same
pictures the live set is painted from, relit flat by classic1_common.prep) and painted from it:
see sculpt.py. The owner's rule (2026-12-04): no piece may look like a blown-up balloon."""
from sets import opulent as live

SCULPT = True
SIDED = set('kqbnrp')
SQUARE = 0.94
SEEDS = {}
TURN = {}
HEIGHTS = live.HEIGHTS
# no gold tone laid over the picture (it is already in the relit picture); a touch of blue on the
# ivory side against the game's warm room, and polished stone a little less wet than the relief set
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.3, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.36,
          'classify': live.LOOK['w'].get('classify', {})},
    'b': {'wb': (1.02, 1.0, 0.94), 'body_gain': 0.85, 'body': (0.3, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': live.LOOK['b'].get('classify', {})},
}


def refs():
    return live.refs()


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {
    'w': {
        'k': 'king chess piece, ivory marble with gold and emeralds',
        'q': 'queen chess piece, ivory marble with gold and emeralds',
        'b': 'bishop chess piece, ivory marble with gold and emeralds',
        'n': 'horse head chess knight, ivory marble with gold and emeralds',
        'r': 'rook chess piece, ivory marble with gold and emeralds',
        'p': 'pawn chess piece, ivory marble with gold and emeralds',
    },
    'b': {
        'k': 'king chess piece, emerald green marble with gold and gems',
        'q': 'queen chess piece, emerald green marble with gold and gems',
        'b': 'bishop chess piece, emerald green marble with gold and gems',
        'n': 'horse head chess knight, emerald green marble with gold and gems',
        'r': 'rook chess piece, emerald green marble with gold and gems',
        'p': 'pawn chess piece, emerald green marble with gold and gems',
    },
}
