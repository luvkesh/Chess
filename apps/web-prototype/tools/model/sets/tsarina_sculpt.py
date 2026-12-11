"""Tsarina's Treasure, sculpted (build as: build.py tsarina1 tsarina=tsarina_sculpt): pearl white enamel, rose gold and pearls against green malachite, rose gold and pearls.
Each piece is a true 3D shape made from its own hero picture (pics/tsarina/<side>-<type>.jpg, from
the design sheet /mnt/project-files/set-remodel/designs/tsarina.jpg) and painted from it: see sculpt.py."""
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
    return hero.refs(hero.pics('tsarina'), {'k': 1.7, 'q': 1.5, 'b': 1.32, 'n': 1.15, 'r': 1.0, 'p': 0.78})


WORDS = {
    'w': {'k': "tsarina's treasure king chess piece, pearl white enamel, rose gold and pearls", 'q': "tsarina's treasure queen chess piece, pearl white enamel, rose gold and pearls", 'b': "tsarina's treasure bishop chess piece, pearl white enamel, rose gold and pearls", 'n': "tsarina's treasure knight chess piece, pearl white enamel, rose gold and pearls", 'r': "tsarina's treasure rook chess piece, pearl white enamel, rose gold and pearls", 'p': "tsarina's treasure pawn chess piece, pearl white enamel, rose gold and pearls"},
    'b': {'k': "tsarina's treasure king chess piece, green malachite, rose gold and pearls", 'q': "tsarina's treasure queen chess piece, green malachite, rose gold and pearls", 'b': "tsarina's treasure bishop chess piece, green malachite, rose gold and pearls", 'n': "tsarina's treasure knight chess piece, green malachite, rose gold and pearls", 'r': "tsarina's treasure rook chess piece, green malachite, rose gold and pearls", 'p': "tsarina's treasure pawn chess piece, green malachite, rose gold and pearls"},
}
