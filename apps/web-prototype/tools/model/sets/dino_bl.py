"""Dino set in Blender (bl.py, README sections 7 and 8), to the hero pictures (pics/dino-ref):
carved bone and amber for white, basalt, gold, red cloth and lava for black.

Every piece is a figure: TRELLIS's model (trellis_cpu.py on set-remodel/tripo-inputs/dino),
carved drum included, on a thin lathed foot so it stands flat. The model is sorted into the
set's materials by the kit's P.paint (colour groups, each given the material the picture and
the palette agree on).
  /opt/bv/bin/python tools/model/bl.py dino_bl OUT.jpg kqbnrp w"""
import bl

PICS = 'tools/model/pics/dino-ref'
TRIPO = '/mnt/project-files/set-remodel/trellis/dino'
TILT = 4.0
SET = 'dino'
SQUARE = 1.02
HEIGHTS = {
    'w': {'k': 1.750, 'q': 1.603, 'b': 1.489, 'n': 1.314, 'r': 1.342, 'p': 0.844},
    'b': {'k': 1.750, 'q': 1.603, 'b': 1.489, 'n': 1.314, 'r': 1.342, 'p': 0.844},
}

_GOLD = bl.mat((50, 150, 215), 0.25, 1.0)
_BONE = bl.mat((150, 185, 220), 0.5, coat=0.25)
_BASALT = bl.mat((30, 32, 36), 0.55, coat=0.2)
MATS = {'w': {'body': _BONE, 'bone': _BONE, 'gold': _GOLD,
              'amber': bl.mat((30, 140, 230), 0.15, coat=0.6, glass=0.4, glow=0.5),
              'green': bl.mat((60, 115, 80), 0.45, coat=0.3)},
        'b': {'body': _BASALT, 'basalt': _BASALT, 'gold': _GOLD,
              'red': bl.mat((25, 30, 130), 0.45, coat=0.3),
              'lava': bl.mat((20, 120, 240), 0.3, glow=1.5),
              'bone': bl.mat((165, 190, 215), 0.45, coat=0.3)}}
# how each material shows in the pictures (BGR), kmeans-sampled from pics/dino-ref
PALETTE = {'w': {'bone': [(121, 159, 200), (173, 201, 228), (142, 171, 205), (187, 206, 228),
                          (81, 128, 177), (101, 139, 183)],
                 'gold': [(26, 65, 109), (34, 77, 128), (30, 100, 170), (20, 70, 130)],
                 'amber': [(30, 141, 220), (40, 170, 240), (10, 90, 200)],
                 'green': [(70, 130, 100), (40, 100, 70)]},
           'b': {'basalt': [(12, 17, 27), (8, 15, 25), (40, 47, 58), (29, 43, 64), (5, 11, 24), (72, 82, 94)],
                 'gold': [(69, 103, 149), (111, 150, 193), (50, 91, 141), (85, 136, 187), (43, 66, 105)],
                 'red': [(15, 36, 92), (16, 63, 143), (20, 30, 120), (28, 70, 143)],
                 'lava': [(32, 108, 196), (18, 132, 230), (40, 170, 240)],
                 'bone': [(158, 181, 211), (176, 204, 230), (137, 172, 208)]}}
VSHADE = 2.2
FOOT = {'w': 'bone', 'b': 'basalt'}


def figure(P):
    top = 0.03
    P.lathe(P.fit(0.0, top), [(1.0, FOOT[P.side])], name='plinth')
    ob = P.tripo(cut=top - 0.01, turned=False, iters=2, soft=30)
    if P.side == 'w':
        # one carved bone: TRELLIS's own light and dark give the carving (grooves, scales)
        P.vshade(ob, k=VSHADE, name='bone')
    else:
        P.paint(ob, PALETTE[P.side])


MODELS = {t: figure for t in 'kqbnrp'}
