"""Runecarved, sculpted (build as: build.py rune1 rune=rune_sculpt): hand-whittled pale birch
with blue cloaks against dark oak with red, each figure on a knotwork drum. Each piece is a true
3D shape made from its own hero picture (pics/rune/<side>-<type>.jpg, cut from the owner's
board picture of 2026-11-12, 9183b6fe, and redrawn sharper at strength 0.55). The board shows
black's back row only from the pawns' helmets up, so black's king, queen, bishop, knight and
rook are white's carvings recast in dark oak and red, then redrawn at 0.6."""
import hero

SCULPT = True
SIDED = set('kqbnrp')
SEEDS = {}
TURN = {}
HEIGHTS = {
    'w': {'k': 1.750, 'q': 1.552, 'b': 1.568, 'n': 1.290, 'r': 1.600, 'p': 1.033},
    'b': {'k': 1.750, 'q': 1.552, 'b': 1.568, 'n': 1.290, 'r': 1.600, 'p': 1.033},
}
# carved wood does not shine
LOOK = {
    'w': {'wb': (1.04, 1.0, 0.97), 'body': (0.75, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.34,
          'classify': {'gold_sat': 0.9, 'gold_val': 0.85}},
    'b': {'body': (0.8, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.9, 'gold_val': 0.85}},
}


def refs():
    return hero.refs(hero.pics('rune'), HEIGHTS)


WORDS = {
    'w': {'k': 'hand carved pale birch viking king chess piece, crown, beard, fur mantle, blue cloak, hands on sword, knotwork drum',
          'q': 'hand carved pale birch viking queen chess piece, long braid, fur mantle, blue cloak, knotwork drum',
          'b': 'hand carved pale birch hooded viking seer chess bishop, rune staff, runes down the robe, knotwork drum',
          'n': 'hand carved pale birch wolf dragon head chess knight with knotwork, knotwork drum',
          'r': 'hand carved pale birch viking watchtower chess rook, conical shingle roof, blue banner, knotwork drum',
          'p': 'hand carved pale birch viking huscarl chess pawn, helmet, spear, round shield, knotwork drum'},
    'b': {'k': 'hand carved dark oak viking king chess piece, crown, beard, fur mantle, red cloak, hands on sword, knotwork drum',
          'q': 'hand carved dark oak viking queen chess piece, long braid, fur mantle, red cloak, knotwork drum',
          'b': 'hand carved dark oak hooded viking seer chess bishop, rune staff, runes down the robe, knotwork drum',
          'n': 'hand carved dark oak wolf dragon head chess knight with knotwork, knotwork drum',
          'r': 'hand carved dark oak viking watchtower chess rook, conical shingle roof, red banner, knotwork drum',
          'p': 'hand carved dark oak viking huscarl chess pawn, iron helmet, round red shield, knotwork drum'},
}
