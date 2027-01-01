"""The old university town below the Midnight Library, by moonlight:
    /opt/bv/bin/python rooms/library/far.py OUT SKY SAMPLES SCALE LAYERS ART     ART holds what pictures.js drew (`panes`)
Three layers (far.json), the farthest first: town, chapels, bell towers and houses with their lamps lit, trees and hills;
spires, the great church, the round library and the clock tower, finer than the rest; near, the college with its garden
under the window and the first two streets.
All is told in metres from the table, the garden's lawn at 0, away from the window to -z; the table's top is 13 m up."""
import math, os, sys
import numpy as np
import bpy
here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(here, '../..'), here]
import vista as W
from fronts import M, repeat
from vista import Kit, TAU, arched, filled, framed, material, mesh, spun, tube, turned

U, BASE, EYE = 5.6, -72.0, (0.0, 5.5, 0.0)                # units a metre, the lawn, where it is painted from
AZ, UP = math.radians(-62), math.radians(36)              # the moonlight on the roofs comes from the left, higher than the moon one sees
SUN = np.array((math.sin(AZ) * math.cos(UP), math.sin(UP), -math.cos(AZ) * math.cos(UP)))
R = np.random.default_rng(1657)


def put(me, x, y, z, turn=0.0, size=1.0, layer='town'):
    return W.put(me, (x * U, BASE + y * U, z * U), turn, size * U, (0, 0), layer)


def many(me, P, turn, size=1.0, tint=(1, 1, 1), layer='town'):
    P = np.asarray(P, float).reshape(-1, 3)
    return W.scatter(me, P * U + [0, BASE, 0], turn, np.asarray(size) * U, tint, layer)


def fire(x, y, z, watts, colour=(1, .58, .24), r=.5):
    """a light one does not see itself"""
    l = bpy.data.lights.new('fire', 'POINT')
    l.energy, l.color, l.shadow_soft_size = watts, colour, r * U
    o = bpy.data.objects.new('fire', l)
    o.location = (x * U, -z * U, BASE + y * U)
    bpy.context.scene.collection.objects.link(o)
    o.visible_camera = False


def stuffs(art):
    m, l = material, W.lamp
    M.update({
        'stone': m('stone', (.50, .41, .29), .85, noise=.22, scale=.5, courses=(.45, 1.1)), 'plain': m('plain', (.56, .47, .34), .8, noise=.16, scale=.6), 'pale': m('pale', (.64, .56, .43), .8, noise=.12, scale=.7),
        'brick': m('brick', (.34, .13, .075), .9, noise=.2, scale=.5), 'plaster': m('plaster', (.58, .47, .32), .9, noise=.14, scale=.4), 'rose': m('rose', (.52, .30, .22), .9, noise=.14, scale=.4), 'timber': m('timber', (.07, .045, .03), .8),
        'slate': m('slate', (.115, .135, .175), .42, noise=.22, scale=.7, courses=(.42, .30)), 'tile': m('tile', (.27, .115, .070), .7, noise=.25, scale=.6, courses=(.40, .26)), 'lead': m('lead', (.27, .32, .38), .38, .35, noise=.14, scale=.4),
        'copper': m('copper', (.13, .32, .29), .5, .2, noise=.2, scale=.4), 'gold': m('gold', (.98, .62, .17), .24, 1), 'iron': m('iron', (.02, .022, .028), .5),
        'glow': l('glow', (2.5, 1.18, .34), (5.5, 2.7, .85)), 'dim': l('dim', (1.15, .50, .14), (2.4, 1.1, .35)), 'dark': m('dark', (.022, .030, .050), .22), 'lamp': l('lamp', (5.2, 3.3, 1.35), (460, 250, 95)),
        'stained': l('stained', None, (2.0, 1.2, .8)), 'dial': l('dial', (2.6, 2.05, 1.15), (6, 4.4, 2.4)), 'lawn': m('lawn', (.050, .105, .036), .95, noise=.25, scale=.5), 'gravel': m('gravel', (.040, .041, .046), .46, noise=.45, scale=1.1, courses=(.42, .55), bump=.35),
        'leaf': m('leaf', (.040, .080, .030), .85, thin=.25, vary=.35), 'bark': m('bark', (.07, .05, .04), .9), 'hedge': m('hedge', (.026, .058, .026), .95, noise=.35, scale=2.2, bump=.3), 'land': m('land', (.045, .062, .045), 1, noise=.3, scale=.05), 'water': m('water', (.010, .018, .030), .07),
    })


# ---- what a town of colleges is built of -------------------------------------------------------------------------------------
def quad(k, stuff, P, uv=None):
    P = np.array(P, float)
    u = np.linalg.norm(P[1] - P[0])
    h = np.linalg.norm(P[3] - P[0])
    k.shape(stuff, P, np.array([(0, 1, 2, 3)]), smooth=False, uv=uv or [(0, 0), (u, 0), (u, h), (0, h)])


def roof(k, w, d, y, h, stuff='slate', out=.35, gables='plain'):
    """a gabled roof over a house w wide (x) and d deep (z), its ridge along x"""
    a, b = w / 2 + out * .4, d / 2 + out
    e = y - out * h / (d / 2) * .9
    quad(k, stuff, [(-a, e, b), (a, e, b), (a, y + h, 0), (-a, y + h, 0)])
    quad(k, stuff, [(a, e, -b), (-a, e, -b), (-a, y + h, 0), (a, y + h, 0)])
    for s in (-1, 1):
        x = s * w / 2
        V = [(x, y, d / 2 * s), (x, y, -d / 2 * s), (x, y + h * .985, 0)]
        k.shape(gables, np.array(V, float), np.array([(0, 1, 2)]), smooth=False)
    k.add('lead', (-a, a, y + h - .06, y + h + .10, -.14, .14))


def window(k, x, y, z, w, h, turn=0, lit=None, mull=1, frame='pale', head=False):
    """a stone window of a few lights on the face looking to +z (turn 0), or on the other three (1: +x, 2: -z, 3: -x)"""
    q = lit if lit is not None else R.random() < .5
    stuff = ('glow' if R.random() < .7 else 'dim') if q else 'dark'
    n = Kit(M)
    n.add(stuff, (-w / 2, w / 2, 0, h, -.02, .03)).add(frame, (-w / 2 - .14, w / 2 + .14, -.18, 0, 0, .16), (-w / 2 - .14, -w / 2, 0, h, 0, .11), (w / 2, w / 2 + .14, 0, h, 0, .11), (-w / 2 - .2, w / 2 + .2, h, h + .17, 0, .16))
    n.add(frame, *[(-w / 2 + w * (i + 1) / (mull + 1) - .05, -w / 2 + w * (i + 1) / (mull + 1) + .05, 0, h, 0, .09) for i in range(mull)])
    if h > 1.5:
        n.add(frame, (-w / 2, w / 2, h * .62, h * .62 + .09, 0, .08))
    k.more += turned(n.parts(), turn * math.pi / 2, (x, y, z))


def lancet(k, x, y, z, w, h, turn=0, stuff=None, tracery=True):
    """a pointed church window; its glass is painted: colours at the corners"""
    n = Kit(M)
    L = arched(w, h, h - w * .9, 'pointed', 8).astype(float)
    V, F = filled(L, .02, 0)
    if stuff is None:
        c = np.array([(1.3, .20, .10), (.18, .42, 1.35), (1.45, .90, .22), (.20, .85, .42)])[R.integers(0, 4, len(V))] * .75
        n.more.append((V, F, M['stained'], {'col': c}))
    else:
        n.shape(stuff, V, F, smooth=False)
    n.shape('pale', *framed(L, .20, 0, .18), smooth=False)
    if tracery:
        for q in ((-.17, .17) if w > 1.7 else (0,)):
            n.add('pale', (q * w - .05, q * w + .05, 0, h - w * .55, 0, .10))
        n.add('pale', (-w / 2, w / 2, h - w * .98, h - w * .98 + .10, 0, .10), (-w / 2, w / 2, h * .36, h * .36 + .08, 0, .08))
    k.more += turned(n.parts(), turn * math.pi / 2, (x, y, z))


def cone(k, stuff, x, y, z, r, h, seg=8, turn=0.0, tip=.02):
    a = np.arange(seg) / seg * TAU + turn
    V = np.concatenate([np.stack([x + r * np.cos(a), 0 * a + y, z + r * np.sin(a)], 1), np.stack([x + tip * np.cos(a), 0 * a + y + h, z + tip * np.sin(a)], 1)])
    i, j = np.arange(seg), (np.arange(seg) + 1) % seg
    k.shape(stuff, V, np.stack([i, seg + i, seg + j, j], 1), smooth=False)


def pinnacle(k, x, y, z, w, h, stuff='pale'):
    """a square shaft, four little gables, a slender point with buds up its edges, a finial"""
    s = h * .34
    k.add(stuff, (x - w / 2, x + w / 2, y, y + s, z - w / 2, z + w / 2), (x - w * .64, x + w * .64, y + s, y + s + w * .22, z - w * .64, z + w * .64))
    cone(k, stuff, x, y + s, z, w * .62, h * .62, 4, math.pi / 4)
    n = max(3, int(h / 1.1))
    for i in range(n):
        t = (i + .6) / n
        q = w * .62 * (1 - t) * .72 + .05
        for a in range(4):
            u, v = math.cos(a * TAU / 4 + math.pi / 4) * q, math.sin(a * TAU / 4 + math.pi / 4) * q
            e = w * .13 * (1 - .5 * t)
            k.add(stuff, (x + u - e, x + u + e, y + s + h * .62 * t - e, y + s + h * .62 * t + e, z + v - e, z + v + e))
    e = w * .20
    k.add(stuff, (x - e, x + e, y + h * .955, y + h * .985, z - e, z + e), (x - e * .4, x + e * .4, y + h * .9, y + h * 1.03, z - e * .4, z + e * .4))


def battlement(k, x0, x1, y, z0, z1, h=.8, stuff='pale'):
    """the notched edge of a wall that runs along x, or along z"""
    along = x1 - x0 > z1 - z0
    n = max(1, int((x1 - x0 if along else z1 - z0) / 1.5))
    k.add(stuff, (x0, x1, y, y + h * .45, z0, z1))
    for i in range(n):
        a = (i + .25) / n
        b = (i + .78) / n
        k.add(stuff, (x0 + (x1 - x0) * a, x0 + (x1 - x0) * b, y + h * .45, y + h, z0, z1) if along else (x0, x1, y + h * .45, y + h, z0 + (z1 - z0) * a, z0 + (z1 - z0) * b))


def chimney(k, x, y, z, h, pots=3):
    w = .38 * pots
    k.add('brick', (x - w / 2, x + w / 2, y, y + h, z - .32, z + .32), (x - w / 2 - .08, x + w / 2 + .08, y + h - .3, y + h, z - .40, z + .40))
    for i in range(pots):
        k.shape('tile', *repeat(*spun([(.13, 0), (.11, .5), (.14, .55)], 7), [(x - w / 2 + (i + .5) * w / pots, y + h, z)]))


def house(seed, w, d, h, wall='plaster', top='slate', pitch=1.05, dormers=2, lit=.42, bays=None):
    """a house of an old street, its long side to +z"""
    global R
    keep, R = R, np.random.default_rng(seed)
    k = Kit(M)
    k.add(wall, (-w / 2, w / 2, 0, h, -d / 2, d / 2)).add('pale', (-w / 2 - .06, w / 2 + .06, h - .22, h, -d / 2 - .1, d / 2 + .1))
    n, f = bays or max(2, round(w / 2.7)), max(1, round(h / 3.1))
    for j in range(f):
        y = (j + .30) * h / f
        for i in range(n):
            x = -w / 2 + (i + .5) * w / n
            if j == 0 and i == n // 2:
                k.add('timber', (x - .55, x + .55, 0, 2.15, d / 2, d / 2 + .05)).add('pale', (x - .75, x + .75, 2.15, 2.4, d / 2, d / 2 + .22), (x - .72, x - .55, 0, 2.15, d / 2, d / 2 + .14), (x + .55, x + .72, 0, 2.15, d / 2, d / 2 + .14))
                continue
            window(k, x, y, d / 2, min(1.35, w / n * .52), h / f * .50, 0, R.random() < lit)
        for t, s in ((1, 1), (3, -1)):
            for q in (-.22, .24):
                window(k, s * w / 2, y, q * d, 1.0, h / f * .46, t, R.random() < lit * .8)
    if wall == 'plaster' and R.random() < .6:                    # half-timbered
        for i in range(n + 1):
            x = -w / 2 + i * w / n
            k.add('timber', (x - .09, x + .09, h / f, h, d / 2, d / 2 + .06))
        for j in range(1, f + 1):
            k.add('timber', (-w / 2, w / 2, j * h / f - .1, j * h / f + .1, d / 2, d / 2 + .08))
    H = d / 2 * pitch
    roof(k, w, d, h, H, top, gables=wall if wall != 'stone' else 'plain')
    for i in range(dormers):
        x = (i + .5) / dormers * w * .82 - w * .41
        y, z = h + H * .20, d / 2 * .70
        k.add(wall, (x - .62, x + .62, y, y + 1.25, z - 1.2, z))
        window(k, x, y + .25, z, .8, .85, 0, R.random() < lit * 1.2, 1)
        V = np.array([(x - .82, y + 1.15, z + .15), (x, y + 1.95, z + .15), (x, y + 1.95, z - 2.0), (x - .82, y + 1.15, z - 2.0), (x + .82, y + 1.15, z + .15), (x + .82, y + 1.15, z - 2.0)], float)
        k.shape(top, V, np.array([(0, 1, 2, 3), (1, 4, 5, 2)]), smooth=False, uv=[(0, 0), (0, 1.1), (2, 1.1), (2, 0), (0, 1.1), (0, 0), (2, 0), (2, 1.1)])
        k.shape(wall, V[[0, 4, 1]] - [0, 0, .12], np.array([(0, 1, 2)]), smooth=False)
    for s in (-1, 1):
        if R.random() < .8:
            chimney(k, s * w * .36, h + H * .55, R.uniform(-.1, .1) * d, H * .45 + 1.3, int(R.integers(2, 5)))
    R = keep
    return k


def tower(k, w, h, y=0.0, x=0.0, z=0.0, storeys=4, bells=True, top=5.0, stuff='stone'):
    """a square church tower with stepped buttresses at its corners, louvred bell openings, a crown of pinnacles"""
    a = w / 2
    k.add(stuff, (x - a, x + a, y, y + h, z - a, z + a))
    for sx in (-1, 1):
        for sz in (-1, 1):
            for i, (t0, t1) in enumerate(((0, .34), (.34, .66), (.66, .97))):
                q = w * (.17 - .035 * i)
                cx, cz = x + sx * a, z + sz * a
                k.add('plain', (cx - q * .7, cx + q * .7, y + h * t0, y + h * t1, cz - q * .7, cz + q * .7))
            pinnacle(k, x + sx * a * .98, y + h, z + sz * a * .98, w * .17, top)
    for j in range(1, storeys):
        k.add('pale', (x - a - .14, x + a + .14, y + h * j / storeys - .14, y + h * j / storeys + .14, z - a - .14, z + a + .14))
    for s in (-1, 1):
        battlement(k, x - a - .1, x + a + .1, y + h, z + s * a - .16, z + s * a + .16, 1.1)
        battlement(k, x + s * a - .16, x + s * a + .16, y + h, z - a, z + a, 1.1)
    if bells:
        q = h / storeys
        for t in range(4):
            dx, dz = ((0, 1), (1, 0), (0, -1), (-1, 0))[t]
            for e in (-.20, .20):
                ex, ez = (e * w, 0) if dz else (0, e * w)
                lancet(k, x + dx * a + ex, y + h - q * .92, z + dz * a + ez, w * .24, q * .78, t, 'dark')
            for j in range(1, storeys - 1):
                lancet(k, x + dx * a, y + q * j + q * .22, z + dz * a, w * .17, q * .55, t, 'dim' if (j + t) % 3 == 0 else 'dark', False)


def great_church():
    """the university church: a long nave with a clerestory, a tower, a spire of open lucarnes and crockets, some 62 m high"""
    k = Kit(M)
    L, w, h = 46.0, 11.0, 15.0
    k.add('stone', (3, 3 + L, 0, h, -w / 2, w / 2), (3, 3 + L, 0, h * .56, -w / 2 - 5, w / 2 + 5))
    n = 8
    for i in range(n):
        x = 3 + (i + .5) * L / n
        for s, t in ((1, 0), (-1, 2)):
            lancet(k, x, h * .62, s * w / 2, 2.5, h * .32, t)
            lancet(k, x, h * .14, s * (w / 2 + 5), 2.4, h * .36, t)
    for i in range(n + 1):
        x = 3 + i * L / n
        for s in (-1, 1):
            z = s * (w / 2 + 5)
            k.add('plain', (x - .35, x + .35, 0, h * .50, z - .8, z + .8))
            pinnacle(k, x, h * .56, z, .72, 4.2)
            pinnacle(k, x, h, s * w / 2, .62, 3.6)
            k.shape('plain', *tube([(x, h * .60, s * (w / 2 + 4.6)), (x, h * .74, s * (w / 2 + 2.6)), (x, h * .80, s * w / 2)], .26, 4))
    for s in (-1, 1):
        battlement(k, 3, 3 + L, h, s * w / 2 - .15, s * w / 2 + .15, 1.0)
        battlement(k, 3, 3 + L, h * .56, s * (w / 2 + 5) - .15, s * (w / 2 + 5) + .15, .9)
    q = Kit(M)
    roof(q, L, w - .8, h, 4.0, 'lead', 0)
    k.more += turned(q.parts(), 0, (3 + L / 2, 0, 0))
    lancet(k, 3 + L, h * .20, 0, 6.2, h * .74, 1)
    # the tower, the spire on it
    H, a = 27.0, 4.6
    tower(k, 2 * a, H, 0, -1.6, 0, 4, True, 6.5)
    x0, S = -1.6, 34.0
    for s in range(8):                                                             # a second ring of points between the spire and the corners
        t = s * TAU / 8 + TAU / 16
        pinnacle(k, x0 + math.cos(t) * a * .84, H, math.sin(t) * a * .84, .85, 9.0 if s % 2 else 7.4)
    cone(k, 'pale', x0, H, 0, a * .86, S, 8, TAU / 16, .10)
    for ring, (t, r) in enumerate(((.10, 1.7), (.38, 1.15), (.62, .75))):          # lucarnes
        for s in range(4):
            c, d = ((0, 1), (1, 0), (0, -1), (-1, 0))[s]
            q = a * .86 * (1 - t) * .94
            n_ = Kit(M)
            V, F = filled(arched(r, r * 2.6, r * 1.5, 'pointed', 6).astype(float), .05, 0)
            n_.shape('glow' if ring == 0 else 'dark', V, F, smooth=False)
            n_.shape('pale', *framed(arched(r, r * 2.6, r * 1.5, 'pointed', 6).astype(float), .18, -.8, .25), smooth=False)
            cone(n_, 'pale', 0, r * 2.6, -.2, r * .55, r * 1.9, 4, math.pi / 4)
            k.more += turned(n_.parts(), s * math.pi / 2, (x0 + c * q, H + S * t, d * q))
    for s in range(8):                                                             # crockets up its edges
        t = s * TAU / 8 + TAU / 16
        for i in range(26):
            u = (i + .5) / 27
            q = a * .86 * (1 - u) + .12
            e = .19 * (1 - .5 * u)
            X, Y, Z = x0 + math.cos(t) * q, H + S * u, math.sin(t) * q
            k.add('pale', (X - e, X + e, Y - e, Y + e, Z - e, Z + e))
    k.shape('gold', *repeat(*spun([(.02, 0), (.30, .25), (.34, .5), (.18, .8), (.05, .95), (.05, 2.4), (.02, 2.5)], 8), [(x0, H + S, 0)])).add('gold', (x0 - .8, x0 + .8, H + S + 1.7, H + S + 1.82, -.05, .05), (x0 + .5, x0 + 1.2, H + S + 1.45, H + S + 2.05, -.03, .03))
    return k


def round_library():
    """a round library under a great dome: a rusticated foot, paired columns, a balustrade with urns, a lantern with its lamp lit"""
    k = Kit(M)
    r = 14.0
    k.shape('stone', *spun([(r * 1.10, 0), (r * 1.10, 1.2), (r * 1.05, 1.3), (r * 1.05, 7.6), (r * 1.10, 7.8), (r * 1.10, 8.5), (r * .90, 8.6), (r * .90, 21.2), (r * 1.05, 21.4), (r * 1.05, 22.0), (r * 1.10, 22.2), (r * 1.10, 23.0), (r * .98, 23.1)], 64), smooth=False)
    n = 16
    for i in range(n):
        t = i * TAU / n
        X, Z = math.sin(t), math.cos(t)
        q = Kit(M)
        L = arched(2.7, 5.2, 3.8, 'round', 8).astype(float)
        V, F = filled(L, .04, 0)
        q.shape('glow' if i % 3 != 1 else 'dim', V, F, smooth=False).shape('pale', *framed(L, .45, -.4, .35), smooth=False)
        k.more += turned(q.parts(), t, (X * r * 1.05, 1.6, Z * r * 1.05))
        q = Kit(M)
        L = arched(2.1, 5.6, 4.4, 'round', 8).astype(float)
        V, F = filled(L, .04, 0)
        q.shape('glow' if (i * 5) % 16 < 11 else 'dark', V, F, smooth=False).shape('pale', *framed(L, .32, -.3, .35), smooth=False).add('pale', (-.05, .05, 0, 5.4, 0, .09), (-1.05, 1.05, 2.5, 2.6, 0, .09))
        q.add('pale', (-1.5, 1.5, -.5, -.2, 0, .5))
        q.add('glow' if i % 4 else 'dim', (-.65, .65, 7.4, 8.6, 0, .06))
        k.more += turned(q.parts(), t, (X * r * .90, 10.4, Z * r * .90))
        for e in (-.055, .055):                                                    # paired columns
            u = t + TAU / n / 2 + e
            k.shape('pale', *repeat(*spun([(.75, 0), (.75, .4), (.55, .6), (.55, 5), (.47, 11.2), (.70, 11.8), (.78, 12.4)], 10), [(math.sin(u) * r * 1.0, 8.6, math.cos(u) * r * 1.0)]))
        u = t + TAU / n / 2
        k.shape('pale', *repeat(*spun([(.55, 0), (.55, 1.3), (.25, 1.5), (.55, 2.2), (.60, 2.8), (.2, 3.2), (.12, 3.8), (.02, 4.0)], 8), [(math.sin(u) * r * 1.04, 23.0, math.cos(u) * r * 1.04)]))
        for j in range(5):
            u = t + (j - 2) / 5 * TAU / n * .86
            k.shape('pale', *repeat(*spun([(.12, 0), (.20, .5), (.10, 1.0), (.14, 1.2)], 5), [(math.sin(u) * r * 1.05, 23.0, math.cos(u) * r * 1.05)]))
    k.shape('pale', *spun([(r * 1.07, 24.2), (r * 1.07, 24.5), (r * 1.02, 24.5), (r * 1.02, 24.2)], 48), smooth=False)
    k.shape('stone', *spun([(r * .84, 23.0), (r * .84, 28.0), (r * .88, 28.2), (r * .88, 28.8), (r * .82, 29.0)], 48), smooth=False)
    for i in range(n):
        t = i * TAU / n + TAU / n / 2
        q = Kit(M)
        q.add('glow' if i % 2 else 'dim', (-.7, .7, 0, 2.4, 0, .06)).add('pale', (-.95, -.7, -.1, 2.6, 0, .2), (.7, .95, -.1, 2.6, 0, .2), (-1.0, 1.0, 2.4, 2.7, 0, .25))
        k.more += turned(q.parts(), t, (math.sin(t) * r * .84, 24.7, math.cos(t) * r * .84))
    D = [(r * .82 * math.cos(a), 29.0 + 10.5 * math.sin(a)) for a in np.linspace(0, 1.38, 14)]
    k.shape('lead', *spun(D, 64))
    for i in range(24):
        t = i * TAU / 24
        k.shape('lead', *tube([(math.sin(t) * (q + .06), y + .05, math.cos(t) * (q + .06)) for q, y in D], .17, 4))
    y = D[-1][1]
    k.shape('pale', *spun([(2.6, y - .4), (2.6, y + .4), (1.7, y + .5), (1.7, y + .9)], 24), smooth=False).shape('glow', *spun([(1.25, y + .9), (1.25, y + 4.2)], 16)).shape('lead', *spun([(2.1, y + 4.2), (2.2, y + 4.6), (1.9, y + 5.4), (1.0, y + 6.5), (.35, y + 7.0), (.2, y + 8.2)], 20))
    for i in range(8):
        t = i * TAU / 8
        k.shape('pale', *repeat(*spun([(.22, 0), (.17, 3.3)], 7), [(math.sin(t) * 1.65, y + .9, math.cos(t) * 1.65)]))
    k.shape('gold', *repeat(*spun([(.02, 0), (.42, .4), (.42, .7), (.1, 1.1), (.05, 2.4), (.01, 2.5)], 10), [(0, y + 8.1, 0)]))
    return k


def clock_tower():
    """a college's gate tower: two turrets, a lit dial, an eight-sided lantern under a dome that curls outward"""
    k = Kit(M)
    a, h = 4.4, 21.0
    k.add('stone', (-a, a, 0, h, -a, a))
    L = arched(4.2, 6.6, 4.0, 'pointed', 10).astype(float)
    V, F = filled(L, a + .03, 0)
    k.shape('dim', V, F, smooth=False).shape('pale', *framed(L, .5, a - .2, a + .4), smooth=False)
    for s in (-1, 1):
        k.shape('plain', *repeat(*spun([(1.45, 0), (1.45, h + 1.5), (1.7, h + 1.6), (1.7, h + 2.0)], 8), [(s * a, 0, a)]), smooth=False).shape('plain', *repeat(*spun([(1.3, 0), (1.3, h + 1.5), (1.55, h + 1.6), (1.55, h + 2.0)], 8), [(s * a, 0, -a)]), smooth=False)
        for z in (a, -a):
            k.shape('lead', *repeat(*spun([(1.6, 0), (1.75, .5), (1.5, 1.3), (.75, 2.1), (.35, 2.9), (.12, 4.0), (.02, 5.0)], 12), [(s * a, h + 2.0, z)])).shape('gold', *repeat(*spun([(.02, 0), (.2, .2), (.02, .5)], 6), [(s * a, h + 6.8, z)]))
    window(k, 0, 9.0, a, 3.6, 4.0, 0, True, 3)
    for t in range(4):
        dx, dz = ((0, 1), (1, 0), (0, -1), (-1, 0))[t]
        q = Kit(M)
        c = np.arange(28) / 28 * TAU
        V = np.concatenate([[(0, 0, .1)], np.stack([1.85 * np.cos(c), 1.85 * np.sin(c), 0 * c + .1], 1)])
        q.shape('dial', V, np.array([(0, i + 1, (i + 1) % 28 + 1) for i in range(28)]), smooth=False)
        ring = np.stack([np.cos(c), np.sin(c)], 1)
        V = np.concatenate([np.stack([ring[:, 0] * r_, ring[:, 1] * r_, 0 * c + z_], 1) for r_, z_ in ((1.8, .12), (1.8, .28), (2.2, .28), (2.2, 0))])
        i, j = np.arange(28), (np.arange(28) + 1) % 28
        q.shape('gold', V, np.concatenate([np.stack([a_ * 28 + i, a_ * 28 + j, a_ * 28 + 28 + j, a_ * 28 + 28 + i], 1) for a_ in range(3)]), smooth=False)
        for n in range(12):
            A = n * TAU / 12
            q.add('iron', (math.sin(A) * 1.55 - .07, math.sin(A) * 1.55 + .07, math.cos(A) * 1.55 - .07, math.cos(A) * 1.55 + .07, .1, .16))
        q.add('iron', (-.07, .07, -.1, 1.42, .12, .18), (-.10, .10, -.1, 1.0, .14, .20))      # midnight
        k.more += turned(q.parts(), t * math.pi / 2, (dx * a, 16.6, dz * a))
    for s in (-1, 1):
        battlement(k, -a, a, h, s * a - .15, s * a + .15, 1.1)
        battlement(k, s * a - .15, s * a + .15, h, -a, a, 1.1)
    E = [(4.0, h), (4.0, h + 1.0), (3.6, h + 1.2), (3.6, h + 7.4), (4.1, h + 7.6), (4.1, h + 8.2)]
    k.shape('pale', *spun(E, 8), smooth=False)
    for i in range(8):
        t = (i + .5) * TAU / 8
        q = Kit(M)
        lancet(q, 0, 0, 0, 1.5, 4.8, 0, 'glow' if i % 3 else 'dim')
        k.more += turned(q.parts(), t, (math.sin(t) * 3.36, h + 1.9, math.cos(t) * 3.36))
        pinnacle(k, math.sin(t - TAU / 16) * 3.9, h + 8.2, math.cos(t - TAU / 16) * 3.9, .55, 3.0)
    k.shape('lead', *spun([(3.8, h + 8.2), (4.0, h + 9.2), (3.7, h + 10.6), (2.6, h + 12.0), (1.5, h + 13.1), (.9, h + 14.4), (.55, h + 16.2), (.12, h + 18.4)], 8), smooth=False).shape('gold', *repeat(*spun([(.02, 0), (.42, .4), (.42, .7), (.08, 1.0), (.04, 2.6)], 8), [(0, h + 18.2, 0)]))
    return k


def chapel(L=30.0, w=9.0, h=13.0, turret=True):
    """a college chapel: tall painted windows between buttresses, a point on each"""
    k = Kit(M)
    k.add('stone', (-L / 2, L / 2, 0, h, -w / 2, w / 2))
    n = max(3, round(L / 5.2))
    for i in range(n):
        for s, t in ((1, 0), (-1, 2)):
            lancet(k, -L / 2 + (i + .5) * L / n, h * .22, s * w / 2, 2.7, h * .66, t)
    for i in range(n + 1):
        x = -L / 2 + i * L / n
        for s in (-1, 1):
            k.add('plain', (x - .4, x + .4, 0, h * .84, s * w / 2 - .9, s * w / 2 + .9))
            pinnacle(k, x, h, s * (w / 2 + .3), .75, 5.0)
    for s in (-1, 1):
        battlement(k, -L / 2, L / 2, h, s * w / 2 - .15, s * w / 2 + .15, 1.0)
        lancet(k, s * L / 2, h * .18, 0, 5.4, h * .78, 1 if s > 0 else 3)
    roof(k, L, w - .8, h, 3.2, 'lead', 0)
    if turret:
        k.shape('pale', *spun([(1.0, h + 2.4), (1.0, h + 5.4), (1.25, h + 5.6)], 8), smooth=False)
        cone(k, 'lead', 0, h + 5.6, 0, 1.3, 6.5, 8)
    return k


def hall(L=34.0, w=9.0, h=9.5, seed=1, top='slate', floors=2):
    """a range of college rooms: rows of stone windows, a parapet, gables, chimneys"""
    global R
    keep, R = R, np.random.default_rng(seed)
    k = Kit(M)
    k.add('stone', (-L / 2, L / 2, 0, h, -w / 2, w / 2))
    n = round(L / 3.3)
    for j in range(floors):
        y = (j + .28) * h / floors
        for i in range(n):
            x = -L / 2 + (i + .5) * L / n
            for s, t in ((1, 0), (-1, 2)):
                window(k, x, y, s * w / 2, 1.7, h / floors * .46, t, R.random() < .46, 2)
        k.add('pale', (-L / 2 - .1, L / 2 + .1, (j + 1) * h / floors - .1, (j + 1) * h / floors + .08, -w / 2 - .1, w / 2 + .1))
    for s in (-1, 1):
        battlement(k, -L / 2, L / 2, h, s * w / 2 - .15, s * w / 2 + .15, .9)
    roof(k, L, w - .7, h, w * .46, top, 0)
    for i in range(max(2, int(L / 9))):
        x = -L / 2 + (i + .5) * L / max(2, int(L / 9))
        chimney(k, x, h + w * .30, 0, 3.6, 4)
        for s, t in ((1, 0),):
            k.add('stone', (x + 2.2 - 1.3, x + 2.2 + 1.3, h, h + 1.9, w / 2 - 1.6, w / 2 - .05))
            window(k, x + 2.2, h + .35, w / 2 - .05, 1.3, 1.2, 0, R.random() < .6, 1)
            k.shape('stone', np.array([(x + .75, h + 1.9, w / 2 - .05), (x + 3.65, h + 1.9, w / 2 - .05), (x + 2.2, h + 3.6, w / 2 - .05)]), np.array([(0, 1, 2)]), smooth=False)
            quad(k, top, [(x + .7, h + 1.8, w / 2), (x + 2.2, h + 3.6, w / 2), (x + 2.2, h + 3.6, w / 2 - 3.4), (x + .7, h + 1.8, w / 2 - 3.4)])
            quad(k, top, [(x + 2.2, h + 3.6, w / 2), (x + 3.7, h + 1.8, w / 2), (x + 3.7, h + 1.8, w / 2 - 3.4), (x + 2.2, h + 3.6, w / 2 - 3.4)])
    R = keep
    return k


def lantern():
    k = Kit(M)
    k.shape('iron', *spun([(.16, 0), (.16, .3), (.07, .5), (.05, 2.7), (.12, 2.8)], 7)).shape('lamp', *repeat(*spun([(.12, 0), (.22, .5), (.10, .62)], 6), [(0, 2.8, 0)])).shape('iron', *repeat(*spun([(.26, 0), (.10, .22), (.02, .4)], 6), [(0, 3.4, 0)]))
    return k.mesh('lantern')


# ---- where it all stands ---------------------------------------------------------------------------------------------------------
def heroes():
    # the church and the round library stand on the hill, over the roofs of the college
    put(great_church().mesh('church'), 24, 6.5, -246, math.radians(-24), .94, layer='spires')
    put(round_library().mesh('rotunda'), -46, 6.0, -262, 0, layer='spires')
    put(clock_tower().mesh('clock'), 0, 0, -152, 0, layer='spires')
    k = 0.36e5
    for x, y, z, w, r in ((-46, 11, -240, 16, 2), (-62, 11, -246, 10, 2), (-30, 11, -246, 10, 2), (-46, 31.5, -246, 5, 1), (-46, 39, -240, 9, 2), (24, 12, -232, 12, 2), (40, 12, -226, 12, 2), (14, 35, -238, 9, 1.5), (22, 41, -236, 6, 1), (0, 4, -142, 7, 1), (4.5, 23, -143, 2.6, 1), (-4.5, 23, -143, 2.6, 1)):
        fire(x, y, z, w * k, (1, .66, .34), r)


def ground():
    V = np.array([(-1500, -.05, 60), (1500, -.05, 60), (1500, -.05, -2600), (-1500, -.05, -2600)], float)
    put(mesh('land', [(V, np.array([(0, 1, 2, 3)]), M['land'], {})]), 0, 0, 0)
    # hills round the town, a few farms' lights on them
    x = np.linspace(-1900, 1900, 160)
    for z, h, s in ((-1500, 46, 1), (-2100, 88, 2)):
        r = np.random.default_rng(s)
        y = h * (.55 + .25 * np.sin(x / 310 + s) + .20 * np.sin(x / 137 + 2 * s) + .10 * np.sin(x / 61 + s * 5))
        A = np.stack([x, y, 0 * x + z], 1)
        B = np.stack([x, 0 * x - 5, 0 * x + z + 380], 1)
        i = np.arange(len(x) - 1)
        put(mesh('hill', [(np.concatenate([A, B]), np.stack([i, i + len(x), i + len(x) + 1, i + 1], 1), M['land'], {'smooth': True})]), 0, 0, 0)
        k = Kit(M)
        for _ in range(60):
            u, t = r.uniform(-1500, 1500), r.uniform(.25, .9)
            Y = np.interp(u, x, y) * (1 - t) - 5 * t
            k.add('glow', (u - .9, u + .9, Y, Y + 1.5, z + 380 * t, z + 380 * t + 1))
        put(k.mesh('farms'), 0, 0, 0)


def garden():
    """under the window: a square of lawns with a sundial, a path of lamps, limes along the walls"""
    k = Kit(M)
    k.add('gravel', (-46, 46, -.02, .02, -92, 10), (-3.4, 3.4, -.02, .04, -150, -92)).add('pale', (-3.7, -3.4, 0, .12, -146, -98), (3.4, 3.7, 0, .12, -146, -98))
    for sx in (-1, 1):
        for a, b in ((-20, -50), (-54, -86)):
            x0, x1 = sorted((sx * 2.4, sx * 31))
            k.add('lawn', (x0, x1, .02, .12, b, a)).add('pale', (x0 - .15, x1 + .15, .0, .10, b - .15, a + .15))
            k.add('hedge', (x0 + .6, x1 - .6, .1, .8, b + .5, b + 1.3), (x0 + .6, x1 - .6, .1, .8, a - 1.3, a - .5))
    k.shape('pale', *repeat(*spun([(1.7, 0), (1.7, .3), (1.2, .35), (1.2, .6), (.35, .7), (.25, 1.4), (.55, 1.7), (.55, 1.9)], 12), [(0, 0, -52)]), smooth=False).shape('gold', *repeat(*spun([(.02, 0), (.3, .2), (.02, .6)], 6), [(0, 1.9, -52)]))
    put(k.mesh('garden'), 0, 0, 0, layer='near')
    L = lantern()
    P = [(s * 3.0, 0, z) for s in (-1, 1) for z in (-22, -36, -49, -56, -70, -85)] + [(s * 33.5, 0, z) for s in (-1, 1) for z in (-24, -48, -72)]
    many(L, P, 0.0, layer='near')
    T = [W.tree('lime%d' % i, 40 + i, M, M['leaf'], 4.6, 5.2, .95, 1.4) for i in range(3)]
    for i in range(3):
        Q = [(s * (27.5 + R.uniform(-1, 1)), 0, z + R.uniform(-1.5, 1.5)) for s in (-1, 1) for z in (-26, -38, -62, -76)][i::3]
        many(T[i], Q, R.random(len(Q)) * 6, R.uniform(.85, 1.15, len(Q)), layer='near')
    return T


def town():
    # the college round the garden
    put(hall(62, 9, 10.5, 3).mesh('west'), -43, 0, -52, math.pi / 2, layer='near')
    put(hall(62, 9, 10.5, 4).mesh('east'), 43, 0, -52, -math.pi / 2, layer='near')
    put(hall(28, 7.4, 8.2, 5).mesh('north'), -29, 0, -96, 0, layer='near')
    put(hall(30, 7.4, 8.2, 6).mesh('north2'), 27, 0, -96, 0, layer='near')
    k = Kit(M)                                                     # the gate between them, and a low wall
    k.add('stone', (-14.5, -2.4, 0, 5.4, -97, -95.6), (2.4, 11.5, 0, 5.4, -97, -95.6))
    battlement(k, -14.5, -2.4, 5.4, -97, -95.6)
    battlement(k, 2.4, 11.5, 5.4, -97, -95.6)
    for s in (-1, 1):
        k.add('stone', (s * 3.2 - .8, s * 3.2 + .8, 0, 7.0, -97.2, -95.4))
        k.shape('lamp', *repeat(*spun([(.05, 0), (.42, .4), (.42, .8), (.05, 1.2)], 9), [(s * 3.2, 7.0, -96.3)]))
    put(k.mesh('gate'), 0, 0, 0, layer='near')
    c = [chapel(34, 9, 14).mesh('chapel'), chapel(26, 8.5, 12, False).mesh('chapel2')]
    put(c[0], 52, 0, -138, math.radians(-12), layer='near')
    put(c[1], -56, 0, -142, math.radians(16), layer='near')
    put(c[1], 118, 0, -236, math.radians(-40))
    put(c[0], -128, 0, -236, math.radians(34))
    # bell towers here and there, two with spires
    for i, (x, z, w, h, sp) in enumerate(((-88, -176, 7.0, 24, 0), (84, -196, 7.2, 27, 16), (-19, -330, 8.4, 34, 0), (72, -330, 7.4, 26, 22), (-118, -330, 8.0, 30, 20), (140, -330, 7.6, 32, 0), (-196, -270, 7.4, 26, 18), (206, -250, 7.0, 25, 0), (4, -470, 8.4, 34, 26), (-70, -500, 8.6, 38, 0), (110, -520, 9.0, 36, 28))):
        k = Kit(M)
        tower(k, w, h, storeys=4, top=w * .75)
        if sp:
            cone(k, 'lead' if i % 2 else 'pale', 0, h, 0, w * .42, sp, 8, TAU / 16, .06)
            k.add('gold', (-.6, .6, h + sp + .5, h + sp + .62, -.04, .04), (-.05, .05, h + sp - .2, h + sp + 1.5, -.05, .05))
        q = Kit(M)
        q.add('stone', (0, 20, 0, 9, -4, 4))
        for j in range(4):
            lancet(q, 2.5 + j * 5, 2.2, 4, 2.2, 5.4, 0)
        k.more += q.parts()
        q = Kit(M)
        roof(q, 20, 8, 9, 4.2, 'slate')
        k.more += turned(q.parts(), 0, (10, 0, 0))
        put(k.mesh('bells'), x, 0, z, R.uniform(-.5, .5))
    # the houses: streets that run along and across
    walls, tops = ('plaster', 'stone', 'rose', 'brick', 'plaster', 'stone'), ('slate', 'tile', 'slate', 'tile')
    H = []
    for i in range(14):
        w = float(R.uniform(7, 13))
        H.append((house(100 + i, w, float(R.uniform(7.5, 9.5)), float(R.choice([6.2, 7.0, 9.3])), walls[i % 6], tops[i % 4], float(R.uniform(.95, 1.35)), int(R.integers(1, 4))).mesh('house%d' % i), w))
    free = [(24, -246, 58), (-46, -262, 27), (0, -152, 12), (52, -138, 24), (-56, -142, 20)]
    P = [[] for _ in H]
    for row, z in enumerate((-116, -134, -168, -188, -210, -232, -286, -310, -345, -372, -405, -440, -480, -530, -590, -650, -720, -800)):
        reach = 78 + -z * .95
        x = -reach + R.uniform(0, 9)
        while x < reach:
            i = int(R.integers(0, len(H)))
            w = H[i][1]
            street = z > -150 and abs(x + w / 2) < 6 + w / 2      # one looks up it to the clock tower
            if R.random() > .12 and not street and not any(math.hypot(x + w / 2 - a, (z - b) * 1.2) < r for a, b, r in free):
                P[i].append((x + w / 2, 0, z + R.uniform(-1.5, 1.5) + 5 * math.sin(x / 40 + row), R.normal(0, .06) + .10 * math.cos(x / 40 + row) + (math.pi if row % 5 == 4 else 0)))
            x += w + (R.uniform(.05, .6) if R.random() < .82 else R.uniform(3, 8))
    for s in (-1, 1):                                              # and beside the college
        for z in np.arange(-6, -112, -11.5):
            for j in range(3):
                i = int(R.integers(0, len(H)))
                P[i].append((s * (62 + j * 19 + R.uniform(-1.5, 1.5)), 0, z + R.uniform(-1, 1), -s * math.pi / 2 + R.normal(0, .05)))
    for (me, w), Q in zip(H, P):
        Q = np.array(Q).reshape(-1, 4)
        for k, layer in ((Q[:, 2] > -150, 'near'), (Q[:, 2] <= -150, 'town')):
            many(me, Q[k, :3], Q[k, 3], layer=layer)
    print('houses', sum(map(len, P)))
    # lamps along the streets, light on the walls
    L = lantern()
    for z in (-107, -125, -178, -221, -298):
        many(L, [(x + R.uniform(-3, 3), 0, z) for x in np.arange(-170, 171, 22)], 0.0, layer='near' if z > -150 else 'town')
    many(L, [(s * 2.9, 0, z) for s in (-1, 1) for z in (-106, -118, -131)], 0.0, layer='near')
    for z in (-109, -121, -133):
        fire(0, 4.2, z, 0.7e5, (1, .60, .28), .8)
    for z in (-107, -125, -178, -221, -298):
        for x in np.arange(-150, 151, 30):
            fire(x + R.uniform(-4, 4), 4.0, z, 0.8e5, (1, .60, .28), .8)


def trees(T):
    P = [[], [], []]
    for _ in range(150):
        a, d = R.uniform(-1.25, 1.25), R.uniform(115, 620)
        x, z = math.sin(a) * d, -math.cos(a) * d
        if any(math.hypot(x - u, z - v) < q for u, v, q in ((24, -246, 40), (-46, -262, 22), (0, -152, 12))) or abs(x) < 16 and z > -160:
            continue
        P[int(R.integers(0, 3))].append((x, 0, min(z, -156)))
    for t, Q in zip(T, P):
        many(t, Q, R.random(len(Q)) * 6, R.uniform(.8, 1.5, len(Q)))


def main(out, sky, samples, scale, layers, art):
    W.begin('library', EYE, SUN, haze=(2600, (.105, .165, .330), (.20, .29, .50)))
    stuffs(art)
    heroes()
    if layers != ['spires']:
        ground()
        trees(garden())
        town()
    W.light(np.load(os.path.join(sky, 'sky.npy')) * 2.4, 1.15, (.58, .78, 1.20), .03, 8.0)
    os.makedirs(out, exist_ok=True)
    for l in layers:
        W.render(out, l, samples, scale)


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], int(a[2]), float(a[3]), a[4].split(','), a[5] if len(a) > 5 else '.')
