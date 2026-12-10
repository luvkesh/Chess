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
# the live set's gold tone lifts the gold leaf (without it the dark army's gold reads copper); a touch of blue on the
# ivory side against the game's warm room, and polished stone a little less wet than the relief set
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.3, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': live.GOLD, 'emit': 0.36,
          'classify': live.LOOK['w'].get('classify', {})},
    'b': {'body': (0.3, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': live.GOLD, 'emit': 0.3,
          'classify': live.LOOK['b'].get('classify', {})},
}


def refs():
    return live.refs()


# what each piece is, for the pictures of its back and sides (see sculpt.view)
# per piece, from the first classic1 thread's list (check beside the hero pictures before drawing backs)
WORDS = {
    'w': {
        'k': 'ivory chess king, gold filigree and ruby lozenges, gold crown of leaves with a cross on top',
        'q': 'ivory chess queen, gold filigree and ruby lozenges, gold crown of leaves with a ball on top',
        'b': 'ivory chess bishop, tall mitre with gold bands and a gold ball on top, gold filigree base',
        'n': 'ivory horse head chess knight, flowing golden mane, gold filigree collar and base',
        'r': 'ivory castle tower chess rook, battlements trimmed in gold, gold filigree bands',
        'p': 'ivory chess pawn, round pearl head, gold collar and gold base band',
    },
    'b': {
        'k': 'navy blue marble chess king, gold filigree and sapphires, gold crown of leaves with a cross on top',
        'q': 'navy blue marble chess queen, gold filigree and sapphires, gold crown of leaves with a ball on top',
        'b': 'navy blue marble chess bishop, tall mitre with gold bands and a gold ball on top, gold filigree base',
        'n': 'navy blue horse head chess knight, flowing golden mane, gold filigree collar and base',
        'r': 'navy blue marble castle tower chess rook, battlements trimmed in gold, gold filigree bands',
        'p': 'navy blue marble chess pawn, round dark pearl head, gold collar and gold base band',
    },
}
