"""Light and Void, sculpted (build as: build.py lumen1 lumen=lumen_sculpt): ivory and gold against midnight enamel with blue light. Each piece
is a true 3D shape made from its own hero picture (pics/lumen/<side>-<type>.jpg, from the user's
board picture of 2026-11-12, be5ce42b) and painted from it: see sculpt.py."""
import hero
from sets import lumen

SCULPT = True
SIDED = set('kqbnrp')
# every piece stands as its picture shows it: the set faces the viewer in the game (face: 'viewer'
# in src/pieces3d.js), so the knights show their flanks, as on the owner's board
TURN = {}
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.3, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.36,
          'classify': {'gold_sat': 0.5, 'gold_val': 0.45}},
    'b': {'body': (0.3, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.5, 'gold_val': 0.45}},
}


def refs():
    return hero.refs(hero.pics('lumen'), lumen.HEIGHTS)


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {
    'w': {'k': 'chess king, tall figure in a high-collared ivory cape with gold trim, helmet with a golden halo crown, glowing amber light',
          'q': 'chess queen, ivory hourglass body with gold trim, open crown of pointed petals round a glowing amber crystal',
          'b': 'chess bishop, ivory flame-shaped body with gold trim, glowing amber diamond in its heart',
          'n': 'chess knight, ivory horse head with a swept mane, gold trim, glowing amber eyes',
          'r': 'chess rook, ivory round tower with battlements, gold trim, glowing amber slots',
          'p': 'chess pawn, a pearl ball on an ivory and gold pedestal, glowing amber diamond'},
    'b': {'k': 'chess king, tall figure in a high-collared midnight blue cape with gold trim, dark helmet with a halo crown, glowing blue light',
          'q': 'chess queen, black enamel hourglass body with gold trim, open crown of pointed petals round a glowing blue crystal',
          'b': 'chess bishop, black enamel flame-shaped body with gold trim, glowing blue diamond in its heart',
          'n': 'chess knight, black enamel horse head with a swept mane, gold trim, glowing blue eyes',
          'r': 'chess rook, black enamel round tower with gold battlements, glowing blue slots',
          'p': 'chess pawn, a dark pearl ball on a black enamel pedestal, glowing blue light'},
}
