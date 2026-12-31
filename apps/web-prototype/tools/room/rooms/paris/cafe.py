"""What one sees through the windows of the cafe: the hall behind them with its bar, mirrors, lamps and guests, painted.
    /opt/bv/bin/python rooms/paris/cafe.py OUT PS SAMPLES SCALE      -> OUT/cafe-c.png (PS: what surfaces.py made)
Told in the room's units, turned round: the terrace lies at +z, the picture hangs at z -35 (paris.js puts it at +35)
and is seen from EYE; VIEW are the bearings and heights it holds, as paris.js has them."""
import math, os, sys
import numpy as np
from PIL import Image
import bpy
here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(here, '../..'), here]      # the shared kits first: this folder has a surfaces.py of its own
import folk
import vista as W
from vista import material, tube, spun, f32, TAU, Kit, arched, framed, holed

SIT, ALL = .80, .85      # how much smaller those who sit are, with their chairs; and the whole hall, so that heads show below the fan lights
U, FL, EYE, VIEW = 5.6, -4.6, (0.0, 4.4, 14.0), (-17.2, 17.2, -10.8, 6.8)
M = {}


def put(me, x, z, turn=0.0, size=1.0, y=0.0):
    return W.put(me, (x, FL + y, z), turn, size, (0, 0), 'cafe')


def chair():
    k = Kit(M)
    k.shape('wood', *spun([(.05, 2.45), (1.1, 2.45), (1.1, 2.62), (.05, 2.6)], 14))
    for a in (.7, -.7):
        k.shape('wood', *tube([(math.sin(a) * .9, 2.45, math.cos(a) * .9), (math.sin(a) * 1.1, 1.2, math.cos(a) * 1.1), (math.sin(a) * 1.25, 0, math.cos(a) * 1.25)], .09, 5))
    for e in (-1, 1):
        k.shape('wood', *tube([(e * 1.0, 0, -1.3), (e * .94, 2.5, -.98)], .09, 5))
    for h, w in ((2.75, .94), (2.0, .55)):
        k.shape('wood', *tube([(-math.cos(t) * w, 2.45 + h * math.sin(t) ** .62, -.98 - .4 * math.sin(t) ** .62) for t in np.linspace(.001, math.pi - .001, 13)], .09, 5))
    return k.mesh('chair')


def table(seed):
    k, r = Kit(M), np.random.default_rng(seed)
    k.shape('marble', *spun([(.05, 3.95), (1.7, 3.95), (1.74, 4.03), (1.7, 4.12), (.05, 4.12)], 24)).shape('gold', *spun([(1.72, 3.93), (1.80, 3.98), (1.80, 4.08), (1.73, 4.13)], 24))
    k.shape('iron', *spun([(1.2, 0), (1.15, .15), (.25, .5), (.16, 1.5), (.16, 3.9), (.5, 3.95)], 10))
    for i in range(3):
        a, d = i * 2.1 + seed, .85
        x, z = math.cos(a) * d, math.sin(a) * d
        k.shape('china', *W.heap([(np.asarray(v) + (x, 4.12, z), f) for v, f in (spun([(.05, .03), (.42, .06), (.44, .09), (.05, .07)], 12), spun([(.12, .06), (.26, .34), (.24, .34), (.10, .12)], 12))]))
    k.shape('green', *W.heap([(np.asarray(v) + (.1, 4.12, .1), f) for v, f in [spun([(.05, 0), (.22, 0), (.22, .85), (.08, 1.15), (.08, 1.5), (.02, 1.52)], 10)]]))
    return k.mesh('table')


def guest(sit, arms, long, hair, col, seed, hat=None):
    P = folk.person(sit=sit, arms=arms, long=long, hair=hair, seed=seed, cell=.026)
    V, F = P['skin']
    legs = V[F].mean(1)[:, 1] < (.62 if sit else .95) * 1.0
    legs &= np.abs(V[F].mean(1)[:, 0]) < .20
    parts = [(P['cloth'][0], P['cloth'][1], M['cloth'], {'col': col, 'smooth': True}), (V, F[~legs], M['skin'], {'smooth': True}), (P['hair'][0], P['hair'][1], M['hair'], {'smooth': True})]
    if legs.any():                                                    # trousers and shoes
        parts.append((V * ([1.16, 1, 1.0] if sit else [1.25, 1, 1.25]), F[legs], M['black'] if not long else M['cloth'], {'col': col, 'smooth': True}))
    if not long:                                                      # a white collar and shirt front
        z = (-.03 if sit else 0) * 1.75
        parts.append((*[a if i else a + (0, (.70 if sit else .80) * 1.75 + .03, z + .035) for i, a in enumerate(spun([(.066, 0), (.075, .02), (.066, .075), (.05, .08)], 12))], M['linen'], {'smooth': True}))
    y, z = (.875 if sit else .975) * 1.75, (-.01 if sit else .02) * 1.75
    x = np.random.default_rng(seed).uniform(-.015, .015) * 1.75       # the face: eyes, brows, nose, ears, a moustache or red lips
    egg = lambda at, r, m, n=8: parts.append((*[a if i else a * (r[0], r[1], r[2]) + (x + at[0], y + at[1], z + at[2]) for i, a in enumerate(spun([(math.sin(q), -math.cos(q)) for q in np.linspace(0.05, math.pi - .05, 7)], n))], M[m], {'smooth': True}))
    for e in (-1, 1):
        egg((e * .040, .012, .104), (.015, .012, .010), 'black')
        egg((e * .041, .036, .103), (.024, .005, .010), 'hair')
        egg((e * .104, -.004, -.004), (.012, .030, .020), 'skin')
    egg((0, -.014, .120), (.016, .030, .022), 'skin')
    if long:
        egg((0, -.060, .106), (.022, .009, .010), 'red')
    else:
        for e in (-1, 1):
            egg((e * .026, -.045, .112), (.034, .012, .014), 'hair')
        if seed % 3 == 1:
            egg((0, -.092, .070), (.066, .060, .052), 'hair', 10)
    if hat == 'top':
        parts.append((*[a if i else a + (0, y + .125, z) for i, a in enumerate(spun([(.02, 0), (.17, 0), (.17, .015), (.105, .02), (.11, .21), (.02, .21)], 16))], M['black'], {'smooth': False}))
    if hat == 'straw':
        parts.append((*[a if i else a + (0, y + .115, z) for i, a in enumerate(spun([(.02, .01), (.21, 0), (.22, .02), (.11, .04), (.10, .12), (.02, .13)], 16))], M['straw'], {'smooth': True}))
        parts.append((*[a if i else a + (.06, y + .19, z + .06) for i, a in enumerate(spun([(.02, -.05), (.06, 0), (.02, .06)], 8))], M['red'], {'smooth': True}))
    return W.mesh('guest', parts)


def build(ps):
    m, l = material, W.lamp
    M.update({
        'floor': m('floor', None, .28, picture=os.path.join(ps, 'floor-c.png')), 'cream': m('cream', (.72, .62, .45), .55, noise=.05, scale=3), 'walnut': m('walnut', (.16, .065, .028), .28, noise=.25, scale=1.2), 'wood': m('wood', (.17, .07, .03), .3), 'gold': m('gold', (.95, .62, .22), .28, 1),
        'mirror': m('mirror', (.86, .84, .80), .03, 1), 'marble': m('marble', (.74, .71, .66), .16, noise=.06, scale=1.5), 'iron': m('iron', (.05, .05, .055), .4), 'china': m('china', (.78, .76, .72), .12), 'green': m('green', (.02, .10, .05), .10), 'amber': m('amber', (.42, .16, .03), .10),
        'ruby': m('ruby', (.30, .02, .025), .10), 'clear': m('clear', (.42, .46, .44), .08), 'brass': m('brass', (.85, .58, .26), .2, 1), 'paint': m('paint', (.020, .085, .055), .3), 'plush': m('plush', (.34, .02, .035), .8), 'leaf': m('leaf', (.07, .17, .05), .6),
        'cloth': m('cloth', None, .8), 'skin': m('skin', (.58, .35, .25), .6), 'hair': m('hair', (.09, .05, .03), .7), 'black': m('black', (.016, .015, .018), .35), 'straw': m('straw', (.66, .50, .26), .8), 'red': m('red', (.55, .03, .05), .8), 'linen': m('linen', (.78, .76, .70), .8), 'dusk': l('dusk', (.30, .42, .85), (.30, .42, .85)), 'glass': l('glass', (1.3, .9, .35), (1.3, .9, .35)), 'gas': l('gas', (3.9, 2.8, 1.55), (64, 40, 20)),
    })
    back, k = -62.0, Kit(M)
    V = np.array([(-30, FL, -34), (30, FL, -34), (30, FL, back), (-30, FL, back)], float)
    k.shape('floor', V, [[0, 1, 2, 3]], False, uv=V[:, [0, 2]] * [1, -1] / 4.4)
    # the far wall: a foot of walnut, plaster, five arched mirrors in gold
    k.add('walnut', (-30, 30, FL, FL + 4.6, back, back + .3)).add('gold', (-30, 30, FL + 4.6, FL + 4.85, back, back + .45), (-30, 30, FL + .7, FL + .8, back, back + .36), (-30, 30, 11.2, 11.6, back, back + .6)).add('cream', (-30, 30, 10.0, 16, back, back + .1), (-30, 30, 15, 15.4, back, -30))
    centres = [-20.4, -10.2, 0, 10.2, 20.4]
    for c in centres:
        line = np.asarray(arched(7.4, 9.0, 5.3, 'round', 20)) + (c, 0)
        a, f, u = holed(c - 5.1, c + 5.1, 9.8, line, back + .1, FL + 4.8)
        k.shape('cream', a, f, False)
    for c in centres:
        k.add('mirror', (c - 3.7, c + 3.7, FL + 4.85, 9.6, back - .02, back + .02))
        a, f = framed(np.asarray(arched(7.4, 9.0, 5.3, 'round', 20)) + (c, 0), .30, back + .1, back + .45)
        k.shape('gold', np.asarray(a) + (0, FL + 4.85, 0), f, False)
    for x in (-15.3, -5.1, 5.1, 15.3):
        k.add('paint', (x - .55, x + .55, FL + 4.85, 9.9, back, back + .35)).add('gold', (x - .75, x + .75, 9.7, 10.2, back, back + .6), (x - .12, x + .12, FL + 5.6, 9.2, back + .35, back + .42))
    # the bar: walnut and brass, a marble top; shelves of bottles behind it
    k.add('walnut', (-15, 5, FL, FL + 5.7, -53, -50)).add('marble', (-15.3, 5.3, FL + 5.7, FL + 6.0, -53.3, -49.5)).add('brass', (-15.1, 5.1, FL + 5.45, FL + 5.62, -50, -49.8), (-15.1, 5.1, FL + .35, FL + .6, -50, -49.7))
    for i in range(8):
        x = -13.75 + i * 2.5
        k.add('gold', (x - .95, x + .95, FL + 4.7, FL + 4.8, -50, -49.92), (x - .95, x + .95, FL + 1.3, FL + 1.4, -50, -49.92), (x - .95, x - .85, FL + 1.3, FL + 4.8, -50, -49.92), (x + .85, x + .95, FL + 1.3, FL + 4.8, -50, -49.92)).add('paint', (x - .8, x + .8, FL + 1.5, FL + 4.6, -50, -49.96))
    k.add('walnut', (-15, 5, FL + 5.9, FL + 6.1, -61.5, -60.2), (-15, 5, FL + 8.3, FL + 8.5, -61.5, -60.4))
    r = np.random.default_rng(4)
    for y in (FL + 6.1, FL + 8.5):
        for i in range(34):
            h, w = r.uniform(1.2, 1.75), r.uniform(.17, .24)
            a, f = spun([(.02, 0), (w, 0), (w, h * .58), (w * .36, h * .76), (w * .34, h), (.02, h)], 9)
            k.shape(['green', 'amber', 'ruby', 'clear', 'green', 'amber'][r.integers(6)], np.asarray(a) + (-14.6 + i * .578 + r.uniform(-.05, .05), y, -60.85 + r.uniform(-.1, .1)), f)
    for x, s in ((-12.2, 1), (1.6, 1), (-7.5, .8)):                    # urns of brass for coffee, stands of cakes
        a, f = spun([(.6, 0), (.62, .15), (.35, .35), (.55, .7), (.72, 1.3), (.62, 2.0), (.3, 2.5), (.34, 2.65), (.1, 3.0), (.12, 3.2), (.02, 3.4)], 18)
        k.shape('brass', np.asarray(a) * s + (x, FL + 6.0, -51.5), f)
    for x in (-10, -4.4, 3.6):
        a, f = spun([(.5, 0), (.12, .1), (.1, .7), (.95, .85), (.95, .92), (.05, .9)], 18)
        k.shape('china', np.asarray(a) + (x, FL + 6.0, -50.8), f)
        for i in range(7):
            b, g = spun([(.02, 0), (.24, .02), (.25, .16), (.12, .3), (.02, .31)], 9)
            k.shape(['red', 'straw', 'amber'][i % 3], np.asarray(b) + (x + (math.cos(i) * .55 if i else 0), FL + 6.9, -50.8 + (math.sin(i) * .55 if i else 0)), g)
    for i in range(11):
        a, f = spun([(.2, 0), (.03, .05), (.03, .35), (.2, .55), (.18, .85), (.16, .85), (.02, .4)], 9)
        k.shape('clear', np.asarray(a) + (-14 + i * .42 if i < 6 else -2.4 + (i - 6) * .42, FL + 6.0, -50.3), f)
    # iron columns, red benches along the wall, palms
    for x in (-17.2, 7.6, 17.6):
        k.shape('paint', *[a if i else a + (x, FL, -46) for i, a in enumerate(spun([(.7, 0), (.7, 1.1), (.42, 1.5), (.34, 8), (.30, 13)], 14))]).shape('gold', *[a if i else a + (x, FL, -46) for i, a in enumerate(spun([(.3, 12.4), (.36, 13.0), (.72, 13.6), (.8, 13.9), (.5, 14.0), (.5, 16)], 14))])
        for y in (1.4, 7.0, 12.3):
            k.shape('gold', *[a if i else a + (x, FL + y, -46) for i, a in enumerate(spun([(.36, 0), (.46, .12), (.46, .22), (.36, .34)], 14))])
    k.add('plush', (7.5, 29, FL + 1.4, FL + 2.6, back + .4, back + 3.0), (7.5, 29, FL + 2.6, FL + 5.4, back + .4, back + 1.0)).add('walnut', (7.5, 29, FL, FL + 1.4, back + .5, back + 2.8))
    W.put(k.mesh('hall'), layer='cafe')
    # what the mirrors show: the wall with the windows, which the eye itself does not see
    k = Kit(M)
    k.add('cream', (-30, 30, 8.2, 16, -33.2, -33))
    for x in (-24, -13.6, -4.5, 4.5, 13.6, 24):
        k.add('paint', (x - (1 if abs(x) < 20 else 9), x + (1 if abs(x) < 20 else 9), FL, 8.2, -33.2, -33)).add('gold', (x - .1, x + .1, FL + 2, 7, -33.3, -33.2))
    for x in (-9, 0, 9):
        k.add('dusk', (x - 3.6, x + 3.6, FL, 3.2, -33.1, -33)).add('glass', (x - 3.6, x + 3.6, 3.4, 6.6, -33.1, -33)).add('paint', (x - 3.6, x + 3.6, 6.6, 8.2, -33.2, -33), (x - .12, x + .12, FL, 3.2, -33.3, -33.1))
    o = bpy.data.objects.new('front', k.mesh('front'))
    bpy.context.scene.collection.objects.link(o)
    o.visible_camera = o.visible_shadow = False
    # lamps: rings of globes, two pillars of light on the bar, brackets between the mirrors
    k, balls = Kit(M), []
    for x, z in ((-9.4, -44), (9.4, -44), (0, -55), (-20, -54), (20, -54)):
        for i in range(8):
            a = i / 8 * TAU
            p = (x + math.cos(a) * 2.1, 8.4, z + math.sin(a) * 2.1)
            balls.append(p)
            k.shape('gold', *tube([(x, 9.4, z), (x + math.cos(a) * 1.2, 8.7, z + math.sin(a) * 1.2), (p[0], 7.75, p[2])], .06, 5))
        k.shape('gold', *[a if i else a + (x, 0, z) for i, a in enumerate(spun([(.02, 8.3), (.4, 8.7), (.25, 9.4), (.10, 9.8), (.08, 16)], 10))])
    for x in (-14.4, 4.6):
        k.shape('brass', *[a if i else a + (x, FL + 6, -51.3) for i, a in enumerate(spun([(.45, 0), (.4, .15), (.1, .35), (.1, 2.6), (.2, 2.7)], 10))])
        balls += [(x, FL + 9.15, -51.3)]
    for x in (-15.3, -5.1, 5.1, 15.3):
        for e in (-1, 1):
            balls.append((x + e * .8, 6.4, back + 1.3))
            k.shape('gold', *tube([(x, 5.2, back + .4), (x + e * .7, 5.0, back + 1.1), (x + e * .8, 5.9, back + 1.3)], .06, 5))
    for p in balls:
        a, f = spun([(.02, -1), (.62, -.78), (.97, -.25), (.97, .25), (.62, .78), (.02, 1)], 12)
        k.shape('gas', np.asarray(a) * .44 + p, f)
    W.put(k.mesh('lamps'), layer='cafe')
    # tables and guests
    C, K_ = chair(), [(.05, .05, .07), (.10, .06, .05), (.46, .05, .08), (.06, .14, .34), (.44, .33, .40), (.07, .24, .18), (.62, .56, .46), (.30, .12, .32), (.05, .05, .06), (.55, .30, .12)]
    seats = [(-9.6, -44, 1.45), (12.2, -45, 1.75), (18.5, -48, 1.3), (-18.0, -47, 1.8), (11.6, -56.5, 1.5), (20.5, -57, 1.7), (22.0, -40, 1.4), (-21, -39, 1.7), (3.6, -52.5, 1.6)]
    n = 0
    for i, (x, z, a) in enumerate(seats):
        put(table(i), x, z, 0, SIT)
        for e in (0, math.pi):
            b = a + e
            X, Z = x + math.sin(b) * 2.9 * SIT, z + math.cos(b) * 2.9 * SIT
            put(C, X, Z, b + math.pi, SIT)
            lady = (i + (e > 0)) % 2 == 0
            put(guest(True, [('hold', 'knee'), ('knee', 'fold'), ('knee', 'hold')][n % 3], lady, 'bun' if lady else 'short', K_[(n * 3 + (2 if lady else 0)) % 10], n, ('straw' if n % 3 else None) if lady else (None if n % 2 else 'top')), X, Z, b + math.pi, U * SIT)
            n += 1
    for x, z, t, arms, col, lady in ((2.9, -44.5, .5, ('down', 'up'), (.05, .05, .06), False), (-5.5, -56.6, 0, ('down', 'down'), (.70, .68, .62), False), (-10.4, -57, .2, ('down', 'down'), (.05, .05, .06), False), (-8.8, -48.2, 3.0, ('down', 'down'), (.05, .05, .07), False), (-6.8, -48.4, 3.4, ('down', 'down'), (.50, .08, .12), True), (1.0, -48.0, 2.7, ('down', 'down'), (.10, .07, .05), False)):
        put(guest(False, arms, lady, 'bun' if lady else 'short', col, int(abs(x) * 10), 'straw' if lady else None), x, z, t, U)
    b = Kit(M)                                                        # the waiter's apron and tray
    b.shape('china', *spun([(.02, 0), (.95, 0), (1.0, .08), (.02, .06)], 20))
    put(b.mesh('tray'), 3.95, -43.9, 0, 1, 10.0)
    q, h = np.meshgrid(np.linspace(-1.35, 1.35, 13), np.linspace(0, 1, 7))
    R_ = .205 + .055 * h + .008 * np.sin(q * 9) * h
    V, i = np.stack([np.sin(q) * R_, 1.02 - .80 * h, np.cos(q) * R_ * 1.12], -1).reshape(-1, 3), np.arange(6 * 13).reshape(6, 13)[:, :-1].ravel()
    put(W.mesh('apron', [(V, np.stack([i, i + 13, i + 14, i + 1], 1), M['linen'], {'smooth': True})]), 2.9, -44.5, .5, U)


def main(out, ps, samples, scale):
    W.begin('paris', EYE, (0, 1, 0), haze=(99999, (0, 0, 0), (0, 0, 0)))
    W.LAYERS = {'cafe': {'f': list(VIEW), 'size': [1024, 512]}}
    W.WHERE['cafe'] = bpy.data.collections.new('cafe')
    bpy.context.scene.collection.children.link(W.WHERE['cafe'])
    build(ps)
    for o in bpy.data.objects:                                        # smaller about the middle of its threshold; the floor's tiles go on from the terrace's
        if o.type == 'MESH' and not o.name.startswith('floor'):
            o.location = [p + ALL * (v - p) for v, p in zip(o.location, (0, 35, FL))]
            o.scale = [v * ALL for v in o.scale]
    W.light(np.broadcast_to(np.array((.62, .43, .24), f32), (8, 16, 3)), 0.0, (1, 1, 1))      # the rest of the hall, lit like this one
    os.makedirs(out, exist_ok=True)
    W.render(out, 'cafe', samples, scale)
    a = np.load(os.path.join(out, 'cafe-0.npz'))['a'][..., :3].astype(f32)
    a = np.clip(a / 3.4, 0, 1)                                       # coded as ../../view.py codes the far views
    c = np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)
    Image.fromarray((c * 255 + .5).astype(np.uint8)).save(os.path.join(out, 'cafe-c.png'))
    print('mean light', a.mean((0, 1)) * 3.4)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]), float(sys.argv[4]))
