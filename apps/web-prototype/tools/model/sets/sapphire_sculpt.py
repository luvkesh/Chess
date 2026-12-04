"""Royal Ivory and Sapphire, sculpted (build as: build.py <pack> sapphire=sapphire_sculpt): ivory porcelain with gold leaf and sapphire enamel against lapis-blue enamel.
Each piece is a true 3D shape made by TripoSG from its own hero picture (pics/sapphire, the same
pictures the live set is painted from, relit flat by classic1_common.prep) and painted from it:
see sculpt.py. The owner's rule (2026-12-04): no piece may look like a blown-up balloon."""
from sets import sapphire as live

SCULPT = True
SIDED = set('kqbnrp')
SQUARE = 0.94
SEEDS = {}
TURN = {}
HEIGHTS = live.HEIGHTS
# no gold tone laid over the picture (it is already in the relit picture); a touch of blue on the
# ivory side against the game's warm room, and polished stone a little less wet than the relief set
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.28, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.36,
          'classify': live.LOOK['w'].get('classify', {})},
    'b': {'body': (0.28, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': live.LOOK['b'].get('classify', {})},
}


def refs():
    return live.refs()


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {
    'w': {
        'k': 'king chess piece, ivory porcelain with gold leaf and sapphire enamel',
        'q': 'queen chess piece, ivory porcelain with gold leaf and sapphire enamel',
        'b': 'bishop chess piece, ivory porcelain with gold leaf and sapphire enamel',
        'n': 'horse head chess knight, ivory porcelain with gold leaf and sapphire enamel',
        'r': 'rook chess piece, ivory porcelain with gold leaf and sapphire enamel',
        'p': 'pawn chess piece, ivory porcelain with gold leaf and sapphire enamel',
    },
    'b': {
        'k': 'king chess piece, lapis blue enamel with gold leaf and sapphires and an ivory cross on the king',
        'q': 'queen chess piece, lapis blue enamel with gold leaf and sapphires and an ivory cross on the king',
        'b': 'bishop chess piece, lapis blue enamel with gold leaf and sapphires and an ivory cross on the king',
        'n': 'horse head chess knight, lapis blue enamel with gold leaf and sapphires and an ivory cross on the king',
        'r': 'rook chess piece, lapis blue enamel with gold leaf and sapphires and an ivory cross on the king',
        'p': 'pawn chess piece, lapis blue enamel with gold leaf and sapphires and an ivory cross on the king',
    },
}
