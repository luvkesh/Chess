"""Crystal Jewels, sculpted (build as: build.py crystal1 crystal=crystal_sculpt): clear cut crystal with coloured gems against jet crystal with coloured gems.
Each piece is a true 3D shape made from its own hero picture (pics/crystal/<side>-<type>.jpg, from
the design sheet /mnt/project-files/set-remodel/designs/crystal.jpg) and painted from it: see sculpt.py."""
import hero

SCULPT = True
SIDED = set('kqbnrp')
SQUARE = 0.94
SEEDS = {}
TURN = {}
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.3, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.36,
          'classify': {'gold_sat': 0.45, 'gold_val': 0.5}},
    'b': {'body': (0.3, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.45, 'gold_val': 0.45}},
}


def refs():
    # the live set's heights (game units), so the rebuilt set stands as tall as the old one
    return hero.refs(hero.pics('crystal'), {'k': 1.7, 'q': 1.5, 'b': 1.32, 'n': 1.15, 'r': 1.0, 'p': 0.78})


WORDS = {
    'w': {'k': 'crystal jewels king chess piece, clear cut crystal with coloured gems', 'q': 'crystal jewels queen chess piece, clear cut crystal with coloured gems', 'b': 'crystal jewels bishop chess piece, clear cut crystal with coloured gems', 'n': 'crystal jewels knight chess piece, clear cut crystal with coloured gems', 'r': 'crystal jewels rook chess piece, clear cut crystal with coloured gems', 'p': 'crystal jewels pawn chess piece, clear cut crystal with coloured gems'},
    'b': {'k': 'crystal jewels king chess piece, jet crystal with coloured gems', 'q': 'crystal jewels queen chess piece, jet crystal with coloured gems', 'b': 'crystal jewels bishop chess piece, jet crystal with coloured gems', 'n': 'crystal jewels knight chess piece, jet crystal with coloured gems', 'r': 'crystal jewels rook chess piece, jet crystal with coloured gems', 'p': 'crystal jewels pawn chess piece, jet crystal with coloured gems'},
}
