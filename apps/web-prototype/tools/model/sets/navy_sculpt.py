"""Royal Navy, sculpted (build as: build.py <pack> navy=navy_sculpt): ivory and gold with ruby lozenges against navy marble with sapphires.
Each piece is a true 3D shape made by TripoSG from its own hero picture (pics/navy, the same
pictures the live set is painted from, relit flat by classic1_common.prep) and painted from it:
see sculpt.py. The owner's rule (2026-12-04): no piece may look like a blown-up balloon."""
from sets import navy as live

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
    'b': {'body': (0.3, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': live.LOOK['b'].get('classify', {})},
}


def refs():
    return live.refs()


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {
    'w': {
        'k': 'king chess piece, ivory marble with gold leaf and ruby lozenges',
        'q': 'queen chess piece, ivory marble with gold leaf and ruby lozenges',
        'b': 'bishop chess piece, ivory marble with gold leaf and ruby lozenges',
        'n': 'horse head chess knight, ivory marble with gold leaf and ruby lozenges',
        'r': 'rook chess piece, ivory marble with gold leaf and ruby lozenges',
        'p': 'pawn chess piece, ivory marble with gold leaf and ruby lozenges',
    },
    'b': {
        'k': 'king chess piece, navy marble with gold leaf and sapphires',
        'q': 'queen chess piece, navy marble with gold leaf and sapphires',
        'b': 'bishop chess piece, navy marble with gold leaf and sapphires',
        'n': 'horse head chess knight, navy marble with gold leaf and sapphires',
        'r': 'rook chess piece, navy marble with gold leaf and sapphires',
        'p': 'pawn chess piece, navy marble with gold leaf and sapphires',
    },
}
