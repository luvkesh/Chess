"""Royal Ivory and Sapphire, sculpted (build as: build.py <pack> sapphire=sapphire_sculpt): ivory porcelain with gold leaf and sapphire enamel against lapis-blue enamel.
Each piece is a true 3D shape made by TripoSG from its own hero picture (pics/sapphire, the same
pictures the live set is painted from, relit flat by classic1_common.prep) and painted from it:
see sculpt.py. The owner's rule (2026-12-04): no piece may look like a blown-up balloon."""
from sets import sapphire as live

SCULPT = True
SIDED = set('kqbnrp')
SQUARE = 0.94
SEEDS = {}   # seed 7 tried for the blue pawn and rook (2026-12-11): worse than 42
TURN = {}
HEIGHTS = live.HEIGHTS
# the live set's gold tone lifts the gold leaf (without it the dark army's gold reads copper); a touch of blue on the
# ivory side against the game's warm room, and polished stone a little less wet than the relief set
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.28, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': live.GOLD, 'emit': 0.36,
          'classify': live.LOOK['w'].get('classify', {})},
    'b': {'body': (0.28, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': live.GOLD, 'emit': 0.3,
          'classify': live.LOOK['b'].get('classify', {})},
}


def refs():
    return live.refs()


# what each piece is, for the pictures of its back and sides (see sculpt.view)
# per piece, from the first classic1 thread's list (check beside the hero pictures before drawing backs)
WORDS = {
    'w': {
        'k': 'ivory porcelain chess king, gold leaf scrollwork, sapphire blue enamel bands, gold crown with a cross on top',
        'q': 'ivory porcelain chess queen, gold leaf scrollwork, sapphire blue enamel bands, gold crown with a ball on top',
        'b': 'ivory porcelain chess bishop, mitre with gold leaf bands, sapphire blue enamel base band',
        'n': 'ivory porcelain horse head chess knight, golden mane, gold leaf collar, blue and gold base band',
        'r': 'ivory porcelain castle tower chess rook, gold trimmed battlements, blue and gold bands',
        'p': 'ivory porcelain chess pawn, round head, gold collar, blue and gold base band',
    },
    'b': {
        'k': 'deep navy blue enamel chess king, gold leaf scrollwork, blue crown with gold trim and an ivory cross on top',
        'q': 'deep navy blue enamel chess queen, gold leaf scrollwork, blue crown with gold trim and a gold ball on top',
        'b': 'deep navy blue enamel chess bishop, mitre with gold leaf bands, gold base band',
        'n': 'deep navy blue enamel horse head chess knight, golden mane, gold leaf collar and base band',
        'r': 'deep navy blue enamel castle tower chess rook, gold trimmed battlements, gold bands',
        'p': 'deep navy blue enamel chess pawn, round head, gold collar and gold base band',
    },
}
