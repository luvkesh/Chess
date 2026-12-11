"""Celestial Opal, sculpted (build as: build.py celestial1 celestial=celestial_sculpt): white opal, silver and gold stars against black opal, silver and gold stars.
Each piece is a true 3D shape made from its own hero picture (pics/celestial/<side>-<type>.jpg, from
the design sheet /mnt/project-files/set-remodel/designs/celestial.jpg) and painted from it: see sculpt.py."""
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
    return hero.refs(hero.pics('celestial'), {'k': 1.7, 'q': 1.5, 'b': 1.32, 'n': 1.15, 'r': 1.0, 'p': 0.78})


WORDS = {
    'w': {'k': 'celestial opal king chess piece, white opal, silver and gold stars', 'q': 'celestial opal queen chess piece, white opal, silver and gold stars', 'b': 'celestial opal bishop chess piece, white opal, silver and gold stars', 'n': 'celestial opal knight chess piece, white opal, silver and gold stars', 'r': 'celestial opal rook chess piece, white opal, silver and gold stars', 'p': 'celestial opal pawn chess piece, white opal, silver and gold stars'},
    'b': {'k': 'celestial opal king chess piece, black opal, silver and gold stars', 'q': 'celestial opal queen chess piece, black opal, silver and gold stars', 'b': 'celestial opal bishop chess piece, black opal, silver and gold stars', 'n': 'celestial opal knight chess piece, black opal, silver and gold stars', 'r': 'celestial opal rook chess piece, black opal, silver and gold stars', 'p': 'celestial opal pawn chess piece, black opal, silver and gold stars'},
}
