"""Opulent Emerald, sculpted (build as: build.py <pack> opulent=opulent_sculpt): ivory with gold against emerald-green marble with gold.
Each piece is a true 3D shape made by TripoSG from its own hero picture (pics/opulent, the same
pictures the live set is painted from, relit flat by classic1_common.prep) and painted from it:
see sculpt.py. The owner's rule (2026-12-04): no piece may look like a blown-up balloon."""
from sets import opulent as live

SCULPT = True
SIDED = set('kqbnrp')
SQUARE = 0.94
SEEDS = {'wb': 1234}   # seed 42 and 7 both broke the ivory bishop into glassy shards; 7 was no better for the pawns
TURN = {}
HEIGHTS = live.HEIGHTS
# the live set's gold tone lifts the gold leaf (without it the dark army's gold reads copper); a touch of blue on the
# ivory side against the game's warm room, and polished stone a little less wet than the relief set
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.3, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': live.GOLD, 'emit': 0.36,
          'classify': live.LOOK['w'].get('classify', {})},
    'b': {'wb': (1.02, 1.0, 0.94), 'body_gain': 0.85, 'body': (0.3, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': live.GOLD, 'emit': 0.3,
          'classify': live.LOOK['b'].get('classify', {})},
}


def refs():
    return live.refs()


# what each piece is, for the pictures of its back and sides (see sculpt.view)
# per piece, from the first classic1 thread's list (check beside the hero pictures before drawing backs)
WORDS = {
    'w': {
        'k': 'pearly ivory chess king, gold leaf bands, emeralds set in gold, gold crown with a cross on top',
        'q': 'pearly ivory chess queen, gold leaf bands, emeralds set in gold, gold crown of points',
        'b': 'pearly ivory chess bishop, mitre with gold bands and an emerald, gold base',
        'n': 'pearly ivory horse head chess knight, golden mane, gold sash, an emerald set in the gold base',
        'r': 'pearly ivory lantern tower chess rook, gold framed windows, gold battlements',
        'p': 'pearly ivory chess pawn, round head, gold collar, gold base with an emerald',
    },
    'b': {
        'k': 'green black marble chess king, gold leaf bands, emeralds set in gold, gold crown with a cross on top',
        'q': 'green black marble chess queen, gold leaf bands, emeralds set in gold, gold crown of points',
        'b': 'green black marble chess bishop, mitre with gold bands and an emerald, gold base',
        'n': 'green black marble horse head chess knight, golden mane, gold sash, an emerald set in the gold base',
        'r': 'green black marble lantern tower chess rook, gold framed windows glowing green, gold battlements',
        'p': 'green black marble chess pawn, round head, gold collar, gold base with an emerald',
    },
}
