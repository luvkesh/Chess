"""Times Square on an evening in 1930, seen from a roof garden that stands in its middle, as high as a theatre:
    /opt/bv/bin/python rooms/deco/far.py OUT SKY SAMPLES SCALE LAYERS ART     ART holds what signs.js and pictures.js drew
Two layers (far.json): square, all one sees to the north; east, the same place farther round.
All is told in metres from the table, the street at 0, away from the players to -z."""
import json, math, os, sys
import numpy as np
import bpy
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(here, '../..'), here]      # the shared kits first: this folder has a surfaces.py of its own
import city as C
import vista as W
from fronts import M
from vista import Kit, material

U, BASE, EYE = 5.6, -128.0, (0.0, 5.5, 0.0)               # units a metre, the street, where it is painted from
SUN = np.array((-.45, .62, .64))                          # a little moonlight from behind us
KERB, FRONTS = 22.0, 30.0                                 # from the middle to the pavement, to the houses
TIMES = -140.0                                            # the front of the tower that ends the square
E = (EYE[1] - BASE) / U                                   # how high we stand over the street


def put(me, x, y, z, turn=0.0, size=1.0, lean=(0, 0), layer='both'):
    return W.put(me, (x * U, BASE + y * U, z * U), turn, size * U, lean, layer)


def many(me, P, turn, size=1.0, tint=(1, 1, 1), layer='both'):
    P = np.asarray(P, float).reshape(-1, 3)
    return W.scatter(me, P * U + [0, BASE, 0], turn, np.asarray(size) * U, tint, layer)


def hidden(l, x, y, z, turn=None):
    o = bpy.data.objects.new('light', l)
    o.location = (x * U, -z * U, BASE + y * U)
    if turn is not None:                                  # a lit surface that looks to +z, turned like the things are
        o.rotation_euler = (math.pi / 2, 0, turn)
    bpy.context.scene.collection.objects.link(o)
    o.visible_camera = o.visible_glossy = False
    return o


def fire(x, y, z, watts, colour=(1, .70, .38), r=.4):
    """a light one does not see itself"""
    l = bpy.data.lights.new('fire', 'POINT')
    l.energy, l.color, l.shadow_soft_size = watts, colour, r * U
    hidden(l, x, y, z)


def glare(x, y, z, w, h, light, turn=0.0):
    """what a sign w by h metres throws on the street; light: how bright it is all over"""
    l = bpy.data.lights.new('glare', 'AREA')
    top = max(max(light), 1e-6)
    l.shape, l.size, l.size_y, l.energy, l.color = 'RECTANGLE', w * U, h * U, math.pi * top * w * h * U * U, tuple(v / top for v in light)
    hidden(l, x, y, z, turn)


def shining(name, picture, power):
    """a picture that shines: the eye and wet or polished things see it, what it lights is left to glare()"""
    m = bpy.data.materials.new(name)
    N, k = W.links(m)
    N.remove(N['Principled BSDF'])
    t, e, d, lp, x = N.new('ShaderNodeTexImage'), N.new('ShaderNodeEmission'), N.new('ShaderNodeEmission'), N.new('ShaderNodeLightPath'), N.new('ShaderNodeMixShader')
    t.image = bpy.data.images.load(picture)
    e.inputs['Strength'].default_value, d.inputs['Strength'].default_value = power, 0
    k.new(N.new('ShaderNodeTexCoord').outputs['UV'], t.inputs['Vector'])
    k.new(t.outputs['Color'], e.inputs['Color'])
    k.new(lp.outputs['Is Diffuse Ray'], x.inputs['Fac'])
    k.new(e.outputs[0], x.inputs[1])
    k.new(d.outputs[0], x.inputs[2])
    k.new(x.outputs[0], N['Material Output'].inputs['Surface'])
    m.cycles.emission_sampling = 'NONE'
    return m


def rooms(name, picture, power, rough=.12):
    """glass with lit rooms behind it, drawn in a picture"""
    m = material(name, rough=rough, picture=picture)
    N, k = W.links(m)
    b = N['Principled BSDF']
    k.new(next(n for n in N if n.bl_idname == 'ShaderNodeTexImage').outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = power
    return m


def wet(m, dry, scale, lo=.07):
    """rain has fallen: puddles as smooth as glass between spots that have dried"""
    N, k = W.links(m)
    n, r = N.new('ShaderNodeTexNoise'), N.new('ShaderNodeMapRange')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = scale, 5
    k.new(N.new('ShaderNodeTexCoord').outputs['Object'], n.inputs['Vector'])
    k.new(n.outputs['Fac'], r.inputs['Value'])
    for i, v in (('From Min', .38), ('From Max', .62), ('To Min', lo), ('To Max', dry)):
        r.inputs[i].default_value = v
    k.new(r.outputs[0], N['Principled BSDF'].inputs['Roughness'])
    return m


def stuffs(art):
    m, l, at = material, W.lamp, lambda n: os.path.join(art, n + '.png')
    M.update({
        'brick': m('brick', (.30, .098, .062), .85, noise=.22, scale=.5, courses=(.20, .60)), 'brown': m('brown', (.235, .145, .100), .85, noise=.22, scale=.5, courses=(.20, .60)), 'sand': m('sand', (.40, .30, .20), .8, noise=.16, scale=.4), 'terra': m('terra', (.60, .54, .44), .5, noise=.12, scale=.5),
        'lime': m('lime', (.46, .41, .35), .7, noise=.15, scale=.35, courses=(.9, 2.0)), 'white': m('white', (.66, .62, .56), .5, noise=.10, scale=.6), 'stone': m('stone', (.52, .46, .38), .7, noise=.12, scale=.6), 'panel': m('panel', (.050, .048, .055), .35, .5),
        'dusk': m('dusk', (.105, .095, .135), .8, noise=.12, scale=.2), 'pale': m('pale', (.30, .27, .28), .7, noise=.12, scale=.2), 'black': m('black', (.018, .017, .020), .28), 'iron': m('iron', (.030, .030, .034), .5), 'steel': m('steel', (.66, .69, .74), .24, .9),
        'gilt': m('gilt', (.98, .62, .19), .30, .75), 'crown': m('crown', (.98, .66, .26), .42, .35, glow=.42), 'mast': m('mast', (.62, .66, .74), .25, .7), 'roof': m('roof', (.050, .046, .050), .9, noise=.2, scale=.5), 'wood': m('wood', (.17, .095, .052), .75, noise=.2, scale=1.5), 'copper': m('copper', (.13, .33, .26), .6, noise=.2, scale=1),
        'panes': rooms('panes', at('panes'), 1.9), 'shops': rooms('shops', at('shops'), 2.1), 'signs': shining('signs', at('signs'), 2.7), 'boards': shining('boards', at('boards'), 2.4),
        'hall': l('hall', (1.75, .98, .40), (5, 2.7, 1.0)), 'dial': l('dial', (2.5, 2.2, 1.5), (4, 3.4, 2.2)), 'bulb': l('bulb', (4.4, 2.9, 1.2), (34, 21, 8)), 'ball': l('ball', (3.6, 3.3, 2.6), (22, 20, 15)), 'globe': l('globe', (3.0, 2.2, 1.15), (9, 6, 3)), 'tri': l('tri', (3.8, 3.7, 3.1), (4, 4, 3)),
        'lantern': l('lantern', (4.6, 3.5, 2.0), (0, 0, 0)), 'headlamp': l('headlamp', (4.8, 4.2, 3.0), (60, 50, 34)), 'tail': l('tail', (3.0, .10, .05), (14, .5, .2)), 'window': l('window', None, (.30, .18, .08)),
        'cab': m('cab', (.90, .47, .020), .22), 'navy': m('navy', (.018, .032, .095), .16), 'maroon': m('maroon', (.17, .012, .020), .16), 'sage': m('sage', (.05, .11, .075), .16), 'coal': m('coal', (.016, .016, .018), .14), 'cream': m('cream', (.72, .60, .40), .4), 'red': m('red', (.44, .026, .026), .3), 'green': m('green', (.026, .15, .062), .3),
        'tyre': m('tyre', (.010, .010, .011), .8), 'glazing': m('glazing', (.016, .018, .024), .06), 'skin': m('skin', (.60, .34, .25), .6), 'cloth': W.painted(m('cloth', None, .9)), 'dark': m('dark', (.03, .03, .035), .6),
        'asphalt': wet(m('asphalt', (.020, .020, .024), .3, noise=.2, scale=.4), .42, .10), 'paving': wet(m('paving', (.17, .155, .145), .5, noise=.14, scale=.8, courses=(1.5, 1.5)), .60, .16, .16), 'paint': m('paint', (.50, .47, .40), .35, noise=.2, scale=1.5), 'rail': m('rail', (.40, .38, .36), .18, 1), 'ground': m('ground', (.03, .028, .034), .9),
    })
    d = json.load(open(at('signs')[:-4] + '.json'))
    C.SIGNS = d['SHEET']
    for stuff, (w, h), table in (('signs', d['SHEET'], d['SIGNS']), ('boards', d['FLAT'], d['BOARDS'])):
        A = (np.asarray(Image.open(at(stuff)).convert('RGB'), np.float32) / 255) ** 2.2
        for n, (x, y, a, b) in table.items():
            C.BOARDS[n] = (stuff, x / w, y / h, a / w, b / h)
            MEAN[n] = A[y:y + b, x:x + a].reshape(-1, 3).mean(0)
    return d['HANG']


MEAN = {}


# ---- the houses ---------------------------------------------------------------------------------------------------------------

def rows():
    H = C.house
    left = [
        (46, 20, H(26, 21, 'brick', 1, 7, awning='green')),
        (20, -2, H(22, 19.5, 'white', 2, 5, 'pier', crown='deco', sign=('ballet', 14.6, 9.6, 3.6))),
        (-2, -22, H(20, 22, 'brown', 3, 6, escape=1, awning='red', sign=('phono', 13.0, 4.2, 4.2))),
        (-22, -48, theatre(26, 18.5, 'lime', 4, 'cinema')),
        (-48, -80, H(32, 21.5, 'brick', 5, 9, escape=6, awning='green', trim='white', sign=('toy', 12.6, 4.4, 4.4))),
        (-80, -104, H(24, 47, 'lime', 6, 6, 'pier', crown='deco', deep=24, lit=.62)),
        (-104, -126, H(22, 27, 'white', 7, 6, lit=.7, sign=('grand', 20.5, 14, 4.4))),
        (-126, -158, H(32, 25, 'brick', 8, 9, trim='white', lit=.6, awning='red', sign=('radio', 15, 6.4, 6.4))),
        (-158, -188, H(30, 28, 'sand', 9, 8, 'pier', lit=.6)),
        (-226, -262, H(36, 32, 'brown', 10, 8, lit=.6)), (-262, -306, H(44, 34, 'lime', 11, 10, 'pier', lit=.6)), (-306, -360, H(54, 35, 'brick', 12, 12, lit=.6)),
    ]
    right = [
        (46, 24, H(22, 20, 'sand', 21, 6, awning='red')),
        (24, -4, H(28, 22.5, 'white', 22, 7, 'pier', crown='deco', lit=.6)),
        (-4, -26, H(22, 19, 'brick', 23, 6, escape=4, trim='white', awning='green', sign=('candy', 12.4, 4.2, 4.2))),
        (-26, -50, H(24, 21.5, 'brown', 24, 7, escape=1, awning='red')),
        (-50, -76, theatre(26, 20, 'terra', 25, 'royal')),
        (-76, -102, H(26, 29, 'brick', 26, 7, 'pier', trim='white', crown='flat', deep=24, lit=.64)),
        (-102, -122, H(20, 27, 'white', 27, 6, lit=.66, awning='green')),
        (-122, -150, H(28, 48, 'terra', 28, 7, 'pier', crown='deco', deep=20, lit=.64)),
        (-150, -180, H(30, 30, 'sand', 29, 8, lit=.6)), (-180, -214, H(34, 33, 'brick', 30, 8, 'pier', trim='white', lit=.6)), (-214, -260, H(46, 30, 'lime', 31, 11, lit=.6)), (-260, -310, H(50, 36, 'brown', 32, 12, 'pier', lit=.6)), (-310, -360, H(50, 34, 'white', 33, 12, lit=.6)),
    ]
    for s, L in ((-1, left), (1, right)):
        for i, (z0, z1, k) in enumerate(L):
            put(k.mesh('house'), s * FRONTS, 0, (z0 + z1) / 2, -s * math.pi / 2)
    # what stands on the roofs
    T = C.tank().mesh('tank')
    for x, y, z, t, s in ((-40, 22, -11, .3, 1.0), (-41, 21.5, -61, 1.0, 1.15), (39, 21.5, -37, .2, 1.1), (42, 22.5, 6, .8, 1.0), (41, 19, -17, .5, .85), (-42, 27, -114, 0, 1.1), (-41, 25, -141, .7, 1.2), (40, 30, -164, .2, 1.1), (-40, 28, -172, .1, 1.1), (40, 33, -196, .1, 1.1), (40, 30, -236, .1, 1.2), (-42, 32, -244, .1, 1.2)):
        put(T, x, y - .1, z, t, s)
    K = C.skylight().mesh('skylight')
    for x, y, z, t in ((-36.5, 18.5, -30, 0), (-37, 22, -17, 1.57), (-35.5, 19.5, 6, 0), (36.5, 19, -9, 0), (35.5, 21.5, -45, 1.57), (36, 20, -58, 0), (36.5, 22.5, 14, 1.57), (43, 22.5, -1, 0), (36, 20, 34, 0), (-36, 21.5, -70, 0), (45, 21.5, -32, 0)):
        put(K, x, y, z, t)
        fire(x, y + 2.2, z, 2.4e4, (1, .72, .40), .8)
    put(C.scaffold(9.4, 4.7, 1.6).mesh('scaffold'), 34.4, 23.0, -16, -math.pi / 2)
    put(C.scaffold(8.0, 8.4, 1.2).mesh('scaffold'), -35.2, 23.9, -46.5)
    put(C.scaffold(19.5, 13.0, 1.9).mesh('scaffold'), 41.5, 37.4, -78.0)


def theatre(w, H, wall, seed, name):
    k = C.house(w, H, wall, seed, 5, 'pier', base=7.4, floor=3.7, lit=.7, crown='deco', shop=True)
    C.marquee(k, 13.5, 4.7, 5.6, ('marquee', 'marquee2'))
    C.board(k, name, 0, 11.6, 11.5, 5.75, .75)
    return k


def towers():
    put(C.times_tower().mesh('times'), 0, 0, TIMES)
    put(C.globe_tower().mesh('globe tower'), -47.5, 0, -196, 0, 1.15)
    put(C.sunburst_tower().mesh('sunburst'), 60, 52, -416, math.radians(8), 1.42)
    put(C.mast_tower().mesh('mast'), -60, 86, -516, math.radians(-4), 1.55)
    for x, y, z, p in ((60, 40, -385, 2.2e6), (36, 95, -395, 2.0e6), (84, 95, -395, 2.0e6), (-60, 60, -470, 3.0e6), (-85, 120, -480, 2.4e6), (-35, 120, -480, 2.4e6)):
        fire(x, y, z, p, (.92, .90, 1.0) if y > 90 else (1, .80, .50), 3)
    for q in (-1, 1):
        fire(-60 + q * 24, 88, -500, 2.6e6, (.95, .92, 1.0), 3)
        fire(-60 + q * 9, 112, -494, 1.1e6, (.95, .92, 1.0), 2)
    for q in (-1, 1):                                     # lamps under the Times Tower's cornices, on its clock and its crown
        fire(q * 7, 15.6, TIMES + 5, .7e5, (1, .80, .54))
        fire(q * 10, 35, TIMES + 4, .8e5, (1, .78, .48))
        fire(q * 6, 40, TIMES + 2, .5e5, (1, .80, .52))
    fire(0, 45.5, TIMES - 3.5, .6e5, (1, .76, .42))
    for x, y, z, p in ((-47.5, 36, -190, 5e5), (-64, 41, -190, 3e5), (-31, 41, -190, 3e5), (-47.5, 49, -196, 3e5), (-55, 58, -200, 1.6e5), (-40, 58, -200, 1.6e5)):
        fire(x, y, z, p, (1, .80, .50), 1)


def skyline():
    """towers with lit crowns all round, and the blocks between them and the square"""
    r = np.random.default_rng(1930)
    crown = ('steps', 'pyramid', 'lantern', 'steps', 'pyramid')
    L = [(12.4, 330, 7.6, 3.0, 'pyramid'), (5.1, 460, 4.6, 2.6, 'steps'), (-9.6, 480, 4.4, 2.2, 'lantern')]                                # bearing, how far, how high in degrees, how wide
    for a, far, up, wide in ((-37, 300, 10.4, 4.4), (-42.5, 460, 7.4, 3.4), (-47, 260, 9.6, 5.0), (-53, 380, 12.6, 4.4), (-58, 520, 8.0, 3.4), (-62.5, 300, 10.6, 4.8), (-68, 430, 13.4, 4.2), (-74, 280, 9.0, 5.0), (-80, 380, 11.6, 4.4), (-87, 300, 9.0, 4.4),
                             (37, 420, 8.6, 3.8), (42, 290, 12.4, 4.8), (47.5, 500, 7.8, 3.4), (52, 330, 9.8, 4.6), (57.5, 420, 13.4, 4.4), (63, 280, 8.8, 5.0), (68, 460, 11.0, 3.8), (73, 330, 8.2, 4.6), (79, 420, 12.8, 4.4), (85, 300, 9.2, 4.8), (91, 480, 10.6, 3.8),
                             (96, 320, 13.0, 4.8), (102, 420, 8.4, 4.0), (107, 290, 10.4, 4.8), (113, 460, 12.8, 4.0), (119, 330, 8.8, 4.6), (125, 420, 11.4, 4.2), (131, 300, 9.4, 4.8), (137, 430, 12.4, 4.2), (143, 330, 9.6, 4.6)):
        L.append((a, far, up, wide, crown[int(r.integers(0, 5))]))
    for i, (a, far, up, wide, c) in enumerate(L):
        t = math.radians(a)
        x, z, w, h = far * math.sin(t), -far * math.cos(t), 2 * far * math.tan(math.radians(wide / 2)), E + far * math.tan(math.radians(up))
        d = w * r.uniform(.75, 1.0)
        put(C.far_tower(w, d, h * .90, 40 + i, c, 'dusk' if i % 3 else 'pale').mesh('tower'), x, 0, z, -t + r.normal(0, .12))
        for q in (-1, 1):                                 # lamps that gild its crown, from the terrace below it
            fire(x - math.sin(t) * w * .75 + q * math.cos(t) * w * .55, h * .86, z + math.cos(t) * w * .75 + q * math.sin(t) * w * .55, 72 * (w * U) ** 2, (1, .70, .34), 2)
    P, F = [], []
    for i in range(210):                                  # the blocks: none before the great towers' feet
        a, far = r.uniform(-90, 146), r.uniform(70, 330) if i < 110 else r.uniform(330, 760)
        t = math.radians(a)
        x, z = far * math.sin(t), -far * math.cos(t)
        if abs(x) < 58 and z > -375 or abs(a - 8.2) < 3.4 and far < 440 or abs(a + 6.6) < 3.6:
            continue
        w, d = r.uniform(18, 34), r.uniform(16, 26)
        h = min(r.uniform(20, 38) + far * .035, E + far * math.tan(math.radians(r.uniform(1.0, 4.2))))
        k = Kit(M)
        k.add(('dusk', 'brown', 'brick', 'pale', 'dusk')[int(r.integers(0, 5))], (-w / 2, w / 2, 0, h, -d / 2, d / 2)).add('stone', (-w / 2 - .4, w / 2 + .4, h - .6, h, -d / 2 - .4, d / 2 + .4))
        k.add('dusk', (-w * .2, w * .1, h, h + 3.4, -d * .2, d * .2))
        C.lights(k, C.around(w, d, 1, h - 1), r, .42, 2.5, 3.4, (1.05, 1.7))
        put(k.mesh('block'), x, 0, z, r.choice([0, math.pi / 2]))
        if far < 260 and r.random() < .3:
            put(C.tank().mesh('tank'), x + r.uniform(-4, 4), h, z + r.uniform(-4, 4), r.random(), r.uniform(.9, 1.3))


# ---- the street ----------------------------------------------------------------------------------------------------------------

def flat(k, stuff, x0, x1, z0, z1, y):
    V = np.array([(x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0)], float)
    k.shape(stuff, V, np.array([(0, 1, 2, 3)]), smooth=False, uv=np.array([(x0, -z1), (x1, -z1), (x1, -z0), (x0, -z0)]))


def street():
    k = Kit(M)
    flat(k, 'asphalt', -KERB, KERB, -470, 60, 0)
    flat(k, 'ground', -1500, 1500, -1500, 200, -.3)
    for s in (-1, 1):
        q = sorted((s * KERB, s * (FRONTS + .4)))
        flat(k, 'paving', *q, -470, 60, .16)
        k.add('stone', (min(s * KERB, s * (KERB + .3)), max(s * KERB, s * (KERB + .3)), 0, .17, -470, 60))
        for x in (4.9, 6.35):                             # the streetcar's rails
            k.add('rail', (s * x - .05, s * x + .05, 0, .012, -470, 60))
        for z in np.arange(-46, -330, -9.0):              # the lanes' marks: they swing out round the tower
            x = 12 + 4.9 * np.clip((-112 - z) / 28, 0, 1)
            if not 118 < -z < 136:
                k.add('paint', (s * x - .08, s * x + .08, 0, .010, z - 3.2, z))
    k.add('stone', (-3, 3, 0, .17, -124, -56), (-13, 13, 0, .17, TIMES - 26, TIMES + 5.5))
    flat(k, 'paving', -2.8, 2.8, -123.8, -56.2, .175)
    flat(k, 'paving', -12.8, 12.8, TIMES - 25.8, TIMES + 5.3, .175)
    for z in (-54, -127.5, -188):                         # where one crosses
        k.add('paint', *[(x - .32, x + .32, 0, .010, z - 1.7, z + 1.7) for x in np.arange(-KERB + .8, KERB, 1.35)])
    put(k.mesh('street'), 0, 0, 0)
    lamp = C.lamp()
    P, T = [], []
    for z in np.arange(-34, -340, -16.0):
        for s in (-1, 1):
            P.append((s * (KERB + .9), .16, z - (8 if s > 0 else 0)))
            T.append(0 if s < 0 else math.pi)
    for z in (-60, -76, -92, -108, -122):
        for s in (0, math.pi):
            P.append((0, .16, z))
            T.append(s)
    P += [(x, .16, TIMES + 4.4) for x in (-11.5, -5, 5, 11.5)]
    T += [-math.pi / 2] * 4
    many(lamp, P, T, 1.12)
    for (x, y, z), t in zip(P, T):
        fire(x + 1.6 * math.cos(t), 5.9, z - 1.6 * math.sin(t), 6.5e4, (1, .80, .52), .3)


def life():
    """what stands and walks about, all but the cars that drive"""
    r = np.random.default_rng(12)
    cars = {n: C.car(n, roof, n == 'cab') for n, roof in (('cab', 'coal'), ('coal', 'coal'), ('maroon', 'coal'), ('navy', 'coal'), ('sage', 'cream'))}
    names = ['cab', 'coal', 'cab', 'maroon', 'navy', 'cab', 'sage', 'coal']
    at = {n: ([], []) for n in cars}

    def park(n, x, z, t):
        at[n][0].append((x, 0, z))
        at[n][1].append(t)
    for s in (-1, 1):                                     # along the kerbs; the left of the square comes toward us
        z = -41.0
        while z > -330:
            z -= r.uniform(5.2, 5.9) if r.random() < .78 else r.uniform(9, 15)
            if abs(z + 127.5) > 4 and abs(z + 54) > 4 and abs(z + 188) > 4 and not (s > 0 and 84 < -z < 101):
                park(names[int(r.integers(0, 8))], s * 20.6 + r.normal(0, .06), z, (0 if s < 0 else math.pi) + r.normal(0, .02))
    for n, (P, T) in at.items():
        many(cars[n], P, T)
    tram, bus = C.streetcar(), C.bus()
    for x, z, t in ((-5.6, -86, 0), (5.6, -104, math.pi), (-5.6, -160 - 40, 0), (5.6, -240, math.pi)):
        put(tram, x if abs(z) < 130 else x * 3, 0, z, t)
    put(bus, 20.2, 0, -92, math.pi)                       # at its stop. (The lanes stay free: the game's own cars drive there)
    put(C.kiosk(), -.6, .17, -68, 0)
    P, H = [], []

    def crowd(n, x0, x1, z0, z1, way=None, y=.17):
        x, z = r.uniform(min(x0, x1), max(x0, x1), n), r.uniform(z0, z1, n)
        P.append(np.stack([x, 0 * x + y, z], 1))
        H.append((r.choice([0, math.pi], n) if way is None else np.full(n, way)) + r.normal(0, .4, n))
    for s in (-1, 1):
        crowd(170, s * 23.2, s * 29.2, -126, -30)
        crowd(120, s * 23.2, s * 29.4, -240, -130)
        crowd(34, s * 22.8, s * 28.6, -43 if s < 0 else -71, -27 if s < 0 else -55, s * math.pi / 2)      # before the theatres
    crowd(60, -12, 12, TIMES + .8, TIMES + 5)
    crowd(34, -2.4, 2.4, -122, -58)
    C.people(many, np.concatenate(P), np.concatenate(H), 5)


def signs(hang):
    k = Kit(M)
    for n, x, y, z, w, h in hang:
        q = Kit(M)
        C.board(q, n, 0, 0, w, h)
        k.more += W.turned(q.parts(), 0, (x, y, z))
        if w < 4.6:                                       # the arms that hold a blade to its house
            s = math.copysign(1, x)
            k.add('iron', *[(min(x, s * FRONTS), max(x, s * FRONTS), y + e * h * .36 - .08, y + e * h * .36 + .08, z - .3, z - .14) for e in (-1, 0, 1)])
        glare(x, y, z + .3, w, h, MEAN[n] * 5.5)
    small = ('diner', 'hotel', 'books', 'toys', 'theatre', 'music', 'chess', 'soda')
    for i in range(17):                                   # and on down the street, painted only
        s, z, n = 1 if i % 2 else -1, -134 - i * 13.0, small[(i * 3) % 8]
        w = 2.5 if n != 'soda' else 4.2
        h = w * C.BOARDS[n][4] * C.SIGNS[1] / (C.BOARDS[n][3] * C.SIGNS[0])
        q = Kit(M)
        C.board(q, n, 0, 0, w, h)
        k.more += W.turned(q.parts(), 0, (s * (FRONTS - .4 - w / 2), 8 + h / 2 + (i * 5 % 4) * 1.6, z))
    put(k.mesh('signs'), 0, 0, 0)
    for n, x, y, z, w, h, t in (('cinema', 33.9, 23.0, -16, 9.4, 4.7, -math.pi / 2), ('gazette', 41.6, 24.8, -75.6, 19.5, 3.65, 0), ('grand', 36.5, 27.4, 46 - .5, 12, 3.75, -math.pi / 2)):          # more of them on roofs and bare walls
        q = Kit(M)
        C.board(q, n, 0, 0, w, h)
        put(q.mesh('board'), x, y, z, t)
        glare(x + .5 * math.sin(t), y, z + .5 * math.cos(t), w, h, MEAN[n] * 5.5, t)
    # the news round the tower: a third of the strip on each side one sees
    k, (stuff, x, y, a, b) = Kit(M), C.BOARDS['ticker']
    w = 19.9 / 2
    for i, (face, c, zz) in enumerate((('z', 0, .46), ('+x', 9.5, w), ('-x', -9.5, -w))):
        u = x + a * (.02 + i * .13)
        C.quad(k, stuff, c - w, c + w, 9.62, 13.78, zz, (u, 1 - y - b, u + a * .1205, 1 - y), face)
    put(k.mesh('ticker'), 0, 0, TIMES)
    glare(0, 11.7, TIMES + .9, 19, 4, MEAN['ticker'] * 9)
    for x, z in ((-24.4, -35), (24.4, -63)):              # the light under the theatres' roofs
        fire(x, 3.6, z, 2.6e5, (1, .74, .40), 1.2)
    for s, z0, z1 in ((-1, -126, 20), (1, -126, 20)):     # and that of the shops
        for z in np.arange(z1, z0, -11.0):
            fire(s * 27.6, 2.4, z, 4.2e4, (1, .72, .40), .8)
            fire(s * 17, 9, z - 5, 1.15e5, ((1, .70, .46), (1, .52, .58), (1, .80, .56), (.62, .72, 1))[int(abs(z)) % 4], 3)      # what the whole square gives back to its houses


def build(art):
    hang = stuffs(art)
    street()
    rows()
    towers()
    skyline()
    life()
    signs(hang)


def main(out, sky, samples, scale, layers, art):
    W.begin('deco', EYE, SUN, haze=(4600, (.155, .085, .20), (.155, .085, .20)))
    build(art)
    W.light(np.load(os.path.join(sky, 'sky.npy')) * 2.2, .10, (.62, .74, 1.10), .05, 6.0)
    os.makedirs(out, exist_ok=True)
    for l in layers:
        W.render(out, l, samples, scale)


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], int(a[2]), float(a[3]), a[4].split(','), a[5])
