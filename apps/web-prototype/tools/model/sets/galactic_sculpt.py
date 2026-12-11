"""Galactic Blue and Red, sculpted (build as: build.py galactic1 galactic=galactic_sculpt): a
starfleet in glossy white, navy and gold with blue light against a dark empire in gloss black,
crimson and dark gold with red light. Each piece is a true 3D shape made from its own hero
picture (pics/galactic/<side>-<type>.jpg). The owner's board picture of 2026-11-12 (12eb6d90)
is built from another company's characters, so these are original designs in its colours and
mood, drawn for the set and chosen by the owner on 2026-12-10; see sculpt.py."""
import hero

SCULPT = True
SIDED = set('kqbnrp')
SEEDS = {}
TURN = {}
HEIGHTS = {
    'w': {'k': 1.75, 'q': 1.66, 'b': 1.6, 'n': 1.45, 'r': 1.45, 'p': 1.12},
    'b': {'k': 1.75, 'q': 1.66, 'b': 1.6, 'n': 1.4, 'r': 1.45, 'p': 1.12},
}
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.3, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.36,
          'classify': {'gold_sat': 0.6, 'gold_val': 0.55}},
    'b': {'body': (0.3, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.32,
          'classify': {'gold_sat': 0.62, 'gold_val': 0.55}},
}


def refs():
    return hero.refs(hero.pics('galactic'), HEIGHTS)


WORDS = {
    'w': {'k': 'starship commander chess king, navy uniform, white cape, gold epaulettes and crown, gold plinth',
          'q': 'starfleet queen chess piece, silver hair, white and navy gown, gold crown, gold plinth',
          'b': 'blue crystal obelisk chess bishop on a navy and gold octagonal base',
          'n': 'white and gold starfighter chess knight on a gold pylon and blue pedestal',
          'r': 'white and steel space fortress tower chess rook with a gold dome and blue windows',
          'p': 'space trooper chess pawn in white and gold armour with a blue visor helmet'},
    'b': {'k': 'dark emperor chess king in black and crimson armour, crimson cloak, horned helmet, gold plinth',
          'q': 'dark empress chess queen in a black and crimson gown with a spiked collar and red crown',
          'b': 'red crystal obelisk chess bishop on a black and red base',
          'n': 'black and red spider walker war machine chess knight',
          'r': 'black space fortress turret chess rook with red window slits',
          'p': 'black battle robot chess pawn with glowing red eyes on a black plinth'},
}
