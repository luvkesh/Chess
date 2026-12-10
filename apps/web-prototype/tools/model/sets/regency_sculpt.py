"""Regency Gilt, sculpted (build as: build.py regency1 regency=regency_sculpt): ivory lacquer and
gold leaf against black lacquer and gold leaf. Each piece is a true 3D shape made from its own
hero picture (pics/regency/<side>-<type>.jpg, the design sheet the owner picked on 2026-11-26)
and painted from it: see sculpt.py."""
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
    # the live Regency set's heights (game units), so the rebuilt set stands as tall as the old one
    return hero.refs(hero.pics('regency'), {'k': 1.7, 'q': 1.5, 'b': 1.32, 'n': 1.15, 'r': 1.0, 'p': 0.78})


WORDS = {
    'w': {'k': 'regency king chess piece, ivory lacquer, fluted column, gold leaf crown with cross',
          'q': 'regency queen chess piece, ivory lacquer, fluted column, gold leaf crown',
          'b': 'regency bishop chess piece, ivory lacquer dome with gold leaf scrollwork, gold finial',
          'n': 'regency knight chess piece, ivory lacquer horse head, flowing gold leaf mane, bridle',
          'r': 'regency rook chess piece, ivory lacquer tower, gold leaf carving, crenellated top',
          'p': 'regency pawn chess piece, ivory lacquer ball on a gold collar, gold scroll'},
    'b': {'k': 'regency king chess piece, black lacquer, fluted column, gold leaf crown with cross',
          'q': 'regency queen chess piece, black lacquer, fluted column, gold leaf crown',
          'b': 'regency bishop chess piece, black lacquer dome with gold leaf scrollwork, gold finial',
          'n': 'regency knight chess piece, black lacquer horse head, flowing gold leaf mane, bridle',
          'r': 'regency rook chess piece, black lacquer tower, gold leaf carving, crenellated top',
          'p': 'regency pawn chess piece, black lacquer ball on a gold collar, gold scroll'},
}
