"""Maharaja's Jade, sculpted (build as: build.py maharaja1 maharaja=maharaja_sculpt): white jade
against deep green jade, inlaid with gold and set with rubies and emeralds; onion domes, lotus
crowns, fluted stems. Each piece is a true 3D shape made by TripoSG from its own hero picture
(pics/maharaja, the design the owner chose on 2026-12-04) and painted from it: see sculpt.py."""
import hero

SCULPT = True
SIDED = set('kqbnrp')
SQUARE = 0.94
SEEDS = {'wk': 1234}
TURN = {}
# jade is polished and a little translucent; gold and gems shine
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.35, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.36,
          'classify': {'gold_sat': 0.55, 'gold_val': 0.5}},
    'b': {'body': (0.35, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.55, 'gold_val': 0.5}},
}


def refs():
    return hero.refs(hero.pics('maharaja'))


WORDS = {
    'w': {'k': 'white jade chess king, onion dome with gold cross, gold bands, rubies and emeralds, fluted stem',
          'q': 'white jade chess queen, lotus crown of gold and ruby petals, fluted stem, gem collar',
          'b': 'white jade chess bishop, turban dome with gold finial, ruby and emerald bands, fluted stem',
          'n': 'white jade chess knight, carved horse head, gold bridle and plume, ruby collar',
          'r': 'white jade chess rook, round tower with lotus-bud battlements, gold bands, ruby studs',
          'p': 'white jade chess pawn, round head with ruby finial, gold bead collar, baluster stem'},
    'b': {'k': 'green jade chess king, onion dome with gold cross, gold bands, rubies, fluted stem',
          'q': 'green jade chess queen, lotus crown of gold and ruby petals, fluted stem, gem collar',
          'b': 'green jade chess bishop, turban dome with gold finial, ruby and sapphire bands, fluted stem',
          'n': 'green jade chess knight, carved horse head, gold bridle and plume, ruby collar',
          'r': 'green jade chess rook, round tower with lotus-bud battlements, gold bands, ruby studs',
          'p': 'green jade chess pawn, round head with ruby finial, gold bead collar, baluster stem'},
}
