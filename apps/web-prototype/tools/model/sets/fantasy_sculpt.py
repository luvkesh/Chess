"""Fantasy Marble, sculpted (build as: build.py <pack> fantasy=fantasy_sculpt): white Calacatta marble with gold against black marble with bronze-gold ribbons.
Each piece is a true 3D shape made by TripoSG from its own hero picture (pics/fantasy, the same
pictures the live set is painted from, relit flat by classic1_common.prep) and painted from it:
see sculpt.py. The owner's rule (2026-12-04): no piece may look like a blown-up balloon."""
from sets import fantasy as live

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
    'b': {'wb': (1.12, 1.0, 0.86), 'body': (0.3, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': live.LOOK['b'].get('classify', {})},
}


def refs():
    return live.refs()


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {
    'w': {
        'k': 'king chess piece, white Calacatta marble with gold and gems',
        'q': 'queen chess piece, white Calacatta marble with gold and gems',
        'b': 'bishop chess piece, white Calacatta marble with gold and gems',
        'n': 'horse head chess knight, white Calacatta marble with gold and gems',
        'r': 'rook chess piece, white Calacatta marble with gold and gems',
        'p': 'pawn chess piece, white Calacatta marble with gold and gems',
    },
    'b': {
        'k': 'king chess piece, black marble with bronze-gold ribbons and gems',
        'q': 'queen chess piece, black marble with bronze-gold ribbons and gems',
        'b': 'bishop chess piece, black marble with bronze-gold ribbons and gems',
        'n': 'horse head chess knight, black marble with bronze-gold ribbons and gems',
        'r': 'rook chess piece, black marble with bronze-gold ribbons and gems',
        'p': 'pawn chess piece, black marble with bronze-gold ribbons and gems',
    },
}
