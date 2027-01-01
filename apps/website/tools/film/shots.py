"""The film camera's shot lists: what stands where, from which seat and in which light.

    python3 shots.py ages|worlds|places <out.json> [wide|tall] [ids, or "" for all] [exposures] [WxH]

ages    the first screen's nine: one camera for all of them, so the table stays where it is while the world changes
worlds  the Worlds chapter's: from where the live table's own camera rests in each world (seats.json, by seats.js)
places  the chapters' backdrops, the closing picture and its upright cut
"""
import json, math, pathlib, sys

AGE = dict(egypt=('nile', 'nile', 'pharaoh'), greece=('athens', 'athens', 'olympian'), rome=('roma', 'roma', 'imperial'),
           ming=('ming', 'ming', 'dynasty'), mughal=('mughal', 'mughal', 'maharaja'), venice=('venice', 'venice', 'murano'),
           paris=('paris', 'belle', 'ruby-pearl'), russia=('winter', 'winter', 'tsarina'), deco=('deco', 'deco', 'manhattan'))


def warm(power, **k):
    """the lamp from the front left that every shot has: large and soft, and it throws a shadow"""
    return dict(dict(pos=[-7, 6, 9], at=[0, .4, 1], color='#ffbe78', power=power, angle=.6, soft=1, big=1.2, cast=1, reach=60), **k)


def rim(power, **k):
    """the one from behind that draws the pieces' edges"""
    return dict(dict(pos=[9, 5, -9], at=[0, .6, 0], color='#ffd6a0', power=power, angle=.6, soft=1, reach=60), **k)


# each place's own light and air (see camera.js) and how its picture is developed (`grade`, see develop.py)
LOOK = dict(
    mughal=dict(lights=[warm(260), rim(160)], lamps=[dict(c=[1.1, .60, .15, 2.3], at=[0, -1.5, 9.5, 5.5]), dict(c=[.5, .22, .05, .9], at=[0, -1.5, 9.5, 14])], dusk=dict(c=[.10, .070, .105, .24], at=[0, 5, 9, .8]),
                air=dict(sky=[.80, .78, 1.08, 0], glow=[1.0, .48, .28, .17], glowD=[0, .11, .62, .94], haze=[.105, .088, .145, .17], hazeD=[60, 420, 0], far=[1.0, .90, .84, 24])),
    egypt=dict(lights=[warm(170), rim(170, pos=[-8, 5, -9])], air=dict(sky=[.96, .86, .90, 0], glow=[1.0, .50, .16, .22], glowD=[0, .11, .7, .6], haze=[.62, .33, .16, .07], hazeD=[80, 700, 0], far=[.96, .88, .80, 24]), grade=dict(contrast=.2, expose=.94)),
    greece=dict(lights=[warm(120, color='#ffd9a8'), rim(120)], air=dict(sky=[.72, .82, 1.0, 0], glow=[1.0, .72, .40, .12], glowD=[.3, .2, .6, .5], far=[1.04, .97, .86, 24]), grade=dict(expose=.82)),
    rome=dict(lights=[warm(240), rim(220, color='#ff9a50')], air=dict(sky=[1.0, .9, .92, 0])),
    ming=dict(lights=[warm(200), rim(200, pos=[8, 5, -8], color='#ffd0a0')]),
    venice=dict(lights=[warm(330), rim(200, color='#ffc890')], grade=dict(expose=1.12)),
    paris=dict(lights=[warm(85, color='#ffcf9a'), rim(260, color='#ffb48a'), rim(120, pos=[-9, 4, -7], color='#b8c8ff')], key=dict(power=1.5), grade=dict(expose=.92, contrast=.18)),
    russia=dict(lights=[warm(170), rim(130, color='#bcd4ff')], grade=dict(expose=.92)),
    deco=dict(lights=[warm(240), rim(240, color='#c8a0ff')]),
)


def dressed(age, **k):
    room, board, pieces = AGE[age]
    return dict(dict(room=room, board=board, set=pieces, light=1.6, msaa=4, around=1), **LOOK[age], **k)


# ---- the ages: round the table by `th` degrees, `d` squares away and `h` above it
def orbit(th, d, h, fov, look, shift):
    t = math.radians(th)
    return dict(pos=[round(math.sin(t) * d, 3), h, round(math.cos(t) * d, 3)], look=look, fov=fov, shift=shift)


ONE = dict(wide=orbit(28, 10.8, 2.5, 48, [0, .6, 0], [-.03, .33]), tall=orbit(14, 13, 3.0, 64, [0, .6, 0], [.10, .20]))


def ages(shape):
    return {f'age-{e}-{shape}': dressed(e, aperture=.015, focus=[1, .6, 3], **ONE[shape]) for e in AGE}


# ---- the worlds
def worlds(shape):
    seat = json.loads((pathlib.Path(__file__).parent / 'seats.json').read_text())[shape]
    return {f'world-{e}-{shape}': dressed(e, aperture=dict(wide=.03, tall=.035)[shape], focus=[0, .6, 1.2], **seat[e]) for e in AGE}


# each world's small picture on the strip at the chapter's foot (img/isle-<era>.webp), a cut of its wide still with the
# landmark and a good part of the board: left, top and width, in parts of the still
ISLE = dict(egypt=(.36, .03, .64), greece=(.38, .02, .62), rome=(.19, .1, .62), ming=(.19, .07, .62), mughal=(.38, .04, .62), venice=(.19, .13, .62), paris=(0, 0, .62), russia=(.19, .15, .62), deco=(.19, .1, .62))


# ---- the places
def gaze(pos, yaw, **k):
    """a camera that looks along a bearing: 0 straight ahead of White, + to the right, in degrees"""
    a = math.radians(yaw)
    return dict(dict(pos=pos, look=[round(pos[0] + 20 * math.sin(a), 3), pos[1], round(pos[2] - 20 * math.cos(a), 3)], fov=60), **k)


ARMY = dict(fen='rnbqkbnr/pppppppp/8/8/8/8/8/8 w', focus=[0, .7, -2.9], aperture=.03)   # the other side stands ready across the board
GOLD = dict(color='#f0b24a', rough=.17, env2=dict(mid=[1.05, .5, .2]))
DAWN = dict(LOOK['mughal']['air'], sky=[.84, .56, .64, 0], glow=[1.0, .52, .20, .84], glowD=[0, .2, .9, .6], haze=[.55, .3, .2, .3], hazeD=[50, 380, 0], far=[1.15, .92, .74, 24])
# Rooky's, the friend's and the closing's knight is the Staunton set's own model: the small holes of its web mesh that the
# gold shows are filled in the finished picture (x0, y0, x1, y1 in its pixels)
CLOSING = dict(dressed('mughal'), set='staunton', fen='8/8/8/8/3N4/8/8/8 w', gild=GOLD, cast=[dict(t='k', x=.6, z=.55), dict(t='r', x=1.72, z=.45), dict(t='p', x=2.5, z=.95)], polish=2.4,
               lights=[warm(330, color='#ffb066'), rim(300, color='#ffc07a')], air=DAWN, focus=[.6, .8, .9], aperture=.03)
PLACES = dict(
    train=dressed('rome', **ARMY, **gaze([0, 2.5, 5.4], 0, shift=[0, .02])),
    progress=dict(dressed('deco'), set='staunton', fen='8/8/8/8/8/4N3/8/8 w', gild=GOLD, cast=[dict(t='k', x=.56, z=-.9), dict(t='p', x=-.62, z=-2.5)], polish=2.4, samples=110,
                  pos=[1.66, 1.0, 4.15], look=[1.66, 1.12, 0], fov=46, shift=[0, .2], aperture=.032, focus=[.5, .8, 1.5],
                  mend=[(430, 1316, 458, 1354), (483, 1318, 505, 1356), (528, 1319, 548, 1344), (560, 1306, 602, 1376), (603, 1328, 623, 1360), (504, 1342, 527, 1362)]),
    # the friend's place: the picture, and apart from it what stands before whoever sits there
    friends=dressed('paris', **ARMY, **gaze([3.4, 2.3, 5.2], -7, shift=[0, .24]), matte=48, front=[.2, .66, .6, .92]),
    collect=dressed('venice', **ARMY, **gaze([0, 2.6, 4.4], 0, shift=[0, 0])),
    details=dict(room='salon', board='walnut', set='regency', light=1.6, msaa=4, around=1, **dict(ARMY, fen='4kbnr/4pppp/8/8/8/8/4PPPP/4KBNR w', focus=[2, .8, 0]), **gaze([-3.4, 2.5, 3], 74, shift=[0, -.06])),
    rewards=dressed('egypt', **ARMY, **gaze([0, 2.5, 5.2], 0, shift=[0, 0])),
    pricing=dressed('russia', **ARMY, **gaze([0, 2.5, 4.9], 0, shift=[0, 0])),
    about=dressed('ming', **ARMY, **gaze([0, 2.5, 5.4], 0, shift=[0, .04])),
    closing=dict(CLOSING, pos=[1.25, 1.0, 6.5], look=[.95, 1.0, 0], fov=46, shift=[0, .44],
                 mend=[(888, 1213, 900, 1235), (835, 1212, 846, 1229), (856, 1211, 865, 1228), (865, 1221, 875, 1231), (874, 1211, 883, 1225)]),
)
PLACES_TALL = dict(closing=dict(CLOSING, pos=[1.2, 1.15, 8.6], look=[1.02, 1.15, 0], fov=58, shift=[0, .5],
                                mend=[(121, 1939, 133, 1954), (140, 1940, 152, 1953), (148, 1950, 158, 1958), (154, 1942, 164, 1952), (167, 1940, 183, 1963)]))


def places(shape):
    return {f'place-{i}': s for i, s in PLACES.items()} if shape == 'wide' else {f'place-{i}-tall': s for i, s in PLACES_TALL.items()}


SIZE = dict(ages=dict(wide=(2560, 1456), tall=(1080, 2000)), worlds=dict(wide=(2560, 1456), tall=(1080, 2336)), places=dict(wide=(2560, 1456), tall=(1080, 2336)))
SAMPLES = dict(ages=24, worlds=32, places=48)


def shots(kind, shape):
    return {'ages': ages, 'worlds': worlds, 'places': places}[kind](shape)


if __name__ == '__main__':
    kind, out, shape, ids, n, size = (sys.argv[1:] + [''] * 6)[:6]
    shape = shape or 'wide'
    W, H = map(int, size.split('x')) if size else SIZE[kind][shape]
    L = [dict(dict(id=i, W=W, H=H, samples=int(n or s.get('samples', SAMPLES[kind]))), **{k: v for k, v in s.items() if k != 'samples'}) for i, s in shots(kind, shape).items() if not ids or any(x in i.split('-') for x in ids.split(','))]
    json.dump(L, open(out, 'w'))
    print(len(L), 'shots:', ' '.join(s['id'] for s in L))
