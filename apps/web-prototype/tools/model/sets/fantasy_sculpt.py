"""Fantasy Marble, sculpted (build as: build.py <pack> fantasy=fantasy_sculpt): white Calacatta marble with gold against black marble with bronze-gold ribbons.
Each piece is a true 3D shape made by TripoSG from its own hero picture (pics/fantasy, the same
pictures the live set is painted from, relit flat by classic1_common.prep) and painted from it:
see sculpt.py. The owner's rule (2026-12-04): no piece may look like a blown-up balloon."""
from sets import fantasy as live

SCULPT = True
SIDED = set('kqbnrp')
SQUARE = 0.94
SEEDS = {'br': 7}   # seed 42 gave the black rook as a broken skin
TURN = {}
HEIGHTS = live.HEIGHTS
# the live set's gold tone lifts the gold leaf (without it the dark army's gold reads copper); a touch of blue on the
# ivory side against the game's warm room, and polished stone a little less wet than the relief set
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.3, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': live.GOLD, 'emit': 0.36,
          'classify': live.LOOK['w'].get('classify', {})},
    'b': {'wb': (1.12, 1.0, 0.86), 'body': (0.3, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': live.GOLD, 'emit': 0.3,
          'classify': live.LOOK['b'].get('classify', {})},
}


def refs():
    return live.refs()


# what each piece is, for the pictures of its back and sides (see sculpt.view)
# per piece, from the first classic1 thread's list (check beside the hero pictures before drawing backs)
WORDS = {
    'w': {
        'k': 'white marble chess king with grey veins, inlaid gold ribbons, crown of tall marble petals with a gold tip',
        'q': 'white marble chess queen with grey veins, inlaid gold ribbons, crown of marble petals',
        'b': 'white marble chess bishop with gold ribbons, a flame shaped head holding a pearl',
        'n': 'white marble horse head chess knight, swept back carved mane with gold veins',
        'r': 'white marble castle tower chess rook with grey veins, gold ribbon bands',
        'p': 'white marble chess pawn with grey veins, round head, gold ribbon band',
    },
    'b': {
        'k': 'black marble chess king with gold veins, inlaid bronze gold ribbons, crown of tall black petals with a gold tip',
        'q': 'black marble chess queen with gold veins, inlaid bronze gold ribbons, crown of black petals',
        'b': 'black marble chess bishop with bronze gold ribbons, a flame shaped head holding a pearl',
        'n': 'black marble horse head chess knight, swept back carved mane with bronze gold ribbons',
        'r': 'black marble castle tower chess rook with gold veins, bronze gold ribbon bands',
        'p': 'black marble chess pawn with gold veins, round head, bronze gold ribbon band',
    },
}
