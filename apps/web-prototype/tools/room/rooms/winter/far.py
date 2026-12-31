"""St Petersburg on a moonlit winter evening, seen from a ballroom on the first floor that looks up a frozen canal to the
Church of the Savior on Spilled Blood:
    /opt/bv/bin/python rooms/winter/far.py OUT SKY SAMPLES SCALE LAYERS ART     ART holds what pictures.js drew
Two layers (far.json): church, the church alone (church.py), finer than the rest; town, the canal with its skaters, the
embankments, the palaces on both sides and the snowy park.
All is told in metres from the table, the street at 0, the ice at -1.7, up the canal to -z."""
import math, os, sys
import numpy as np
import bpy
here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(here, '../..'), here]      # the shared kits first: this folder has a surfaces.py of its own
import church
import town as T
import vista as W
from fronts import M
from vista import material, mesh, Kit

U, BASE, EYE = 5.6, -32.6, (0.0, 5.5, 0.0)                # units a metre, the street, where it is painted from
AZ, UP = math.radians(-52), math.radians(34)              # the moonlight on the snow comes from the left, higher than the moon one sees
SUN = np.array((math.sin(AZ) * math.cos(UP), math.sin(UP), -math.cos(AZ) * math.cos(UP)))
CHURCH, FACE = (1.6, -432.0), math.radians(20)
ICE, BANK, FRONTS = -1.7, 8.0, 23.0                       # the ice; from the middle to the canal's wall, to the palaces


def put(me, x, y, z, turn=0.0, size=1.0, lean=(0, 0), layer='town'):
    return W.put(me, (x * U, BASE + y * U, z * U), turn, size * U, lean, layer)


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
        'brick': m('brick', (.33, .080, .042), .85, noise=.22, scale=.6), 'white': m('white', (.76, .73, .68), .6, noise=.10, scale=.8), 'granite': m('granite', (.22, .15, .14), .6, noise=.25, scale=.9),
        'green': m('green', (.018, .22, .085), .22), 'yellow': m('yellow', (.80, .46, .045), .25), 'turq': m('turq', (.020, .31, .34), .22), 'blue': m('blue', (.020, .075, .40), .22), 'red': m('red', (.46, .030, .030), .3),
        'enamel': m('enamel', None, .20), 'gold': m('gold', (.98, .62, .17), .24, 1), 'gilt': m('gilt', (.95, .56, .14), .4, .45), 'dome': m('dome', (1.0, .60, .15), .30, .62), 'bronze': m('bronze', (.20, .12, .05), .35, 1),
        'snow': m('snow', (.80, .83, .88), .8, noise=.06, scale=.5, bump=.25), 'glow': l('glow', (1.75, .72, .16), (5.5, 2.7, .85)), 'hall': l('hall', (1.15, .47, .12), (4.0, 2.0, .7)), 'wood': m('wood', (.10, .045, .025), .7),
        'panes': m('panes', rough=.35, picture=os.path.join(art, 'panes.png'), lit=1.55), 'dark': m('dark', (.03, .03, .04), .6), 'iron': m('iron', (.018, .022, .026), .45), 'lantern': l('lantern', (4.4, 2.7, 1.05), (760, 400, 140)),
        'spark': l('spark', (5.0, 3.0, 1.0), (30, 16, 5)), 'icicle': m('icicle', (.62, .74, .84), .15, thin=.3), 'chimney': m('chimney', (.34, .20, .15), .9), 'bark': m('bark', (.07, .05, .04), .9), 'fir': m('fir', (.020, .065, .035), .8),
        'fur': m('fur', (.05, .032, .022), .95), 'fur2': m('fur2', (.34, .22, .14), .95), 'loaf': m('loaf', (.52, .26, .08), .6), 'paint': m('paint', None, .45), 'cloth': W.painted(m('cloth', None, .9)), 'skin': m('skin', (.60, .34, .25), .6),
        'black': m('black', (.018, .016, .018), .5), 'steel': m('steel', (.60, .64, .68), .25, 1), 'beast': m('beast', (.045, .045, .050), .4), 'ice': m('ice', None, .27, picture=os.path.join(art, 'ice.png')), 'street': m('street', None, .8, picture=os.path.join(art, 'street.png')),
        'rime': m('rime', (.66, .74, .86), .8, thin=.25), 'far': m('far', (.24, .24, .30), .9),
    })
    for n, c in (('ochre', (.62, .36, .085)), ('mint', (.20, .40, .32)), ('rose', (.56, .24, .20)), ('sky', (.17, .32, .50)), ('sand', (.60, .46, .27)), ('coral', (.50, .13, .075)), ('pistachio', (.36, .44, .18))):
        M[n] = m(n, c, .9, noise=.14, scale=.35)
        M[n + 'r'] = m(n + 'r', tuple(v * .92 for v in c), .9, noise=.16, scale=.4, courses=(.46, 1.3))      # the ground floor, laid in courses


def savior():
    x, z = CHURCH
    put(church.build(FACE), x, 0, z, FACE, layer='church')
    k = 1.5e5                                                       # lamps of a feast at its foot and on its roofs
    c, s = math.cos(FACE), math.sin(FACE)
    at = lambda u, y, v, w, **o: fire(x + u * c + v * s, y, z - u * s + v * c, w * k, (1, .66, .34), **o)
    for u, w in ((-34, 9), (-10, 10), (12, 11), (32, 8)):
        at(u, 5, 44, w, r=2)
    at(-46, 5, 22, 9, r=2)
    for u, y, v, w in ((-3, 30, 19, 2.6), (16, 28, 20, 2.2), (-19, 30, 14, 2.6), (-30, 29, 8, 2.4), (0, 45, 11, 2.0), (-8, 45, 6, 1.6), (9, 46, 5, 1.6), (28, 20, 14, 1.8), (-28, 46, 15, 5.0), (-14, 46, 15, 5.0), (-21, 66, 16, 3.0), (3, 64, 9, 1.6), (-6, 64, 6, 1.2)):
        at(u, y, v, w, r=1)
    for px, py, pz, w, h, tone in ((58, 62, 95, 60, 70, (.95, .58, .28)), (-70, 70, 70, 60, 80, (.32, .48, .85))):      # two great soft lights for the gold and the enamel to shine in
        a = math.atan2(px, pz)
        V = np.array([(-w / 2, -h / 2, 0), (-w / 2, h / 2, 0), (w / 2, h / 2, 0), (w / 2, -h / 2, 0)])
        o = put(mesh('card', [(V, np.array([(0, 1, 2, 3)]), W.lamp('card', tone, tone))]), x + px, py, z + pz, a, layer='both')
        W.WHERE['both'].objects.unlink(o)
        bpy.context.scene.collection.objects.link(o)
        o.visible_camera = False


def sheet(name, stuff, x0, x1, z0, z1, y, long, flip=False):
    """level ground that wears a picture across its width, `long` metres of it at a time; flip: its left at x1"""
    n = max(1, math.ceil((z1 - z0) / long))
    Z = np.linspace(z1, z0, n + 1)
    V = np.concatenate([[(x0, y, z), (x1, y, z)] for z in Z])
    F = np.array([(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)])
    a, b = (1, 0) if flip else (0, 1)
    put(mesh(name, [(V, F, M[stuff], {'uv': np.array([(a, 0), (b, 0), (b, 1), (a, 1)] * n)})]), 0, 0, 0)


def canal():
    end = -392.0
    sheet('ice', 'ice', -BANK, BANK, end, -13, ICE, 64)
    k = Kit(M)
    for s in (-1, 1):
        q = lambda a, b: (min(s * a, s * b), max(s * a, s * b))
        k.add('granite', (*q(BANK, BANK + .7), ICE - .3, .02, end, -13), (*q(BANK - .06, BANK + .72), .02, .16, end, -13))
        k.add('granite', *[(*q(BANK - .10, BANK + .1), ICE - .3, .02, z - .35, z + .35) for z in np.arange(-24, end, -16)])
        T.snow(k, -.1, .1, 0, 0, .1)
        for z in (-132.0, -236.0):                           # steps down to the ice
            k.add('granite', *[(*q(BANK - 1.7, BANK), ICE - .1, ICE + .28 * (i + 1), z - .45 * i - 2.8, z - .45 * i) for i in range(6)])
        sheet('street', 'street', *q(BANK + .7, FRONTS), end - 90, 4, 0, 57.6, flip=s < 0)
        k.add('snow', (*q(BANK + .02, BANK + .62), .16, .24, end, -13))
    k.add('granite', (-BANK, BANK, ICE - .3, .16, end - .7, end), (-BANK - .7, BANK + .7, ICE - .3, .02, -13, -11))
    put(k.mesh('walls'), 0, 0, 0)
    V = np.array([(-900, -.06, 60), (900, -.06, 60), (900, -.06, -1500), (-900, -.06, -1500)], float)
    F = np.array([(0, 1, 2, 3)])
    L = [(V[[0, 0, 0, 0]] * 0 + np.array([(x0, -.06, z0), (x1, -.06, z0), (x1, -.06, z1), (x0, -.06, z1)], float), F, M['snow'], {}) for x0, x1, z0, z1 in ((-900, -BANK - .6, 60, -1500), (BANK + .6, 900, 60, -1500), (-BANK - .7, BANK + .7, 60, -12), (-BANK - .7, BANK + .7, end - .5, -1500))]
    put(mesh('snowfield', L), 0, 0, 0)
    r, l = T.rail(), T.lamp()
    Z = np.arange(-14, end, -2.0)
    for s in (-1, 1):
        many(r, np.stack([0 * Z + s * (BANK + .32), 0 * Z + .16, Z], 1), math.pi / 2)
        Z2 = np.arange(-19, end - 40, -20.0)
        many(l, np.stack([0 * Z2 + s * 9.8, 0 * Z2, Z2 - (6 if s > 0 else 0)], 1), 0.0)


def town(art):
    P = T.palace
    left = [P(28, 'mint', 21, 9, (5.2, 5.8, 4.8, 0), 2, 5, pediment=True), P(21, 'ochre', 24, 7, (4.8, 5.2, 4.2, 2.9)), P(25, 'coral', 25, 8, (5.0, 5.6, 4.6, 0), 2, arch=True), P(19, 'sky', 28, 6, (4.6, 4.9, 4.2, 3.0)),
            P(24, 'sand', 31, 8, (5.0, 5.4, 4.4, 0), 1, 3, pediment=True), P(21, 'rose', 34, 7, (4.7, 5.0, 4.2, 2.8), 0), P(26, 'mint', 35, 8, (5.0, 5.6, 4.6, 0), 0), P(22, 'ochre', 38, 7, (4.7, 5.0, 4.2, 2.9), 0), P(24, 'coral', 41, 8, order=0, arch=True), P(22, 'sky', 44, 7, (4.7, 5.0, 4.2, 3.0), 0), P(26, 'ochre', 45, 8, order=0)]
    right = [P(27, 'ochre', 51, 9, (5.2, 5.8, 4.6, 0), 2, 3, pediment=True, arch=True), P(22, 'sky', 54, 7, (4.8, 5.2, 4.3, 2.9)), P(20, 'rose', 55, 6, (4.8, 5.2, 4.4, 0), 1, arch=True), P(26, 'mint', 58, 8, (5.0, 5.5, 4.4, 2.6), 2), P(22, 'sand', 61, 7, (4.7, 5.1, 4.2, 0), 1),
             P(23, 'coral', 64, 7, (4.8, 5.2, 4.3, 2.9), 0), P(24, 'pistachio', 65, 8, order=0, arch=True), P(21, 'ochre', 68, 7, (4.7, 5.0, 4.2, 2.8), 0), P(24, 'mint', 71, 8, order=0), P(22, 'rose', 74, 7, (4.7, 5.0, 4.1, 2.7), 0)]
    for s in (-1, 1):                                               # lamps at the houses' feet that one does not see themselves
        for z in np.arange(-6, -258, -12.5):
            fire(s * 19.4, 3.2, z - (4 if s > 0 else 0), 3.4e4, (1, .60, .28), .6)
    wide = ((28, 21, 25, 19, 24, 21, 26, 22, 24, 22, 26), (27, 22, 20, 26, 22, 23, 24, 21, 24, 22))
    ends = []
    for s, L, w in ((-1, left, wide[0]), (1, right, wide[1])):
        z = 3.0
        for i, (k, b) in enumerate(zip(L, w)):
            z -= b / 2
            put(k.mesh('palace'), s * FRONTS, 0, z, -s * math.pi / 2)
            z -= b / 2 + (9 if i in (5,) else .02)
        ends.append(z)
    # behind the canal's end: the square, the park with its white trees on the right, low roofs and trees far off
    r = np.random.default_rng(4)
    rime = [W.tree('rime%d' % i, 70 + i, M, M['rime'], 4.2, 5.0, .95, 1.5) for i in range(3)]
    X = np.concatenate([r.uniform(26, 90, 60), r.uniform(-120, -34, 50), r.uniform(-260, 260, 130)])
    Z = np.concatenate([r.uniform(-400, ends[1] - 12, 60), r.uniform(-470, ends[0] - 25, 50), r.uniform(-640, -475, 130)])
    j = r.integers(0, 3, len(X))
    for i in range(3):
        many(rime[i], np.stack([X, 0 * X, Z], 1)[j == i], r.random((j == i).sum()) * 6, r.uniform(.9, 1.7, (j == i).sum()))
    k = Kit(M)
    for i in range(60):
        x, z, w, h = r.uniform(-420, 420), r.uniform(-1150, -700), r.uniform(14, 34), r.uniform(12, 24)
        k.add('far', (x - w / 2, x + w / 2, 0, h, z - 8, z)).add('snow', (x - w / 2 - .5, x + w / 2 + .5, h, h + 2, z - 8.5, z + .5))
        for _ in range(7):
            a, y = x + r.uniform(-w / 2 + 1, w / 2 - 1), r.uniform(3, h - 2)
            k.add('glow', (a - .6, a + .6, y - .9, y + .9, z, z + .1))
    put(k.mesh('roofs'), 0, 0, 0)
    f = T.rail(4.0)                                                 # the park's railing
    Z = np.arange(ends[1] - 4, -470, -4.0)
    many(f, np.stack([0 * Z + 24.0, 0 * Z, Z], 1), math.pi / 2, 1.9)


def life(art):
    r = np.random.default_rng(12)
    beast = T.griffin(os.path.join(art, 'griffin.part'))
    put(T.bridge(beast), 0, .16, -86)
    F = [T.fir(9, 1, 150), T.fir(7, 2, 110), T.fir(8, 3)]
    for i, x, z, k in ((0, 18.6, -46, 1.0), (1, 19.6, -80, 1.1), (1, -18.8, -58, 1.15), (0, -19.4, -96, 1.0), (0, 13, -398, 1.6), (1, -14, -396, 1.7), (2, 30, -398, 1.5), (2, 36, -390, 1.8), (2, -34, -392, 1.7), (0, 19, -140, 1.05), (1, -19, -150, 1.1), (2, 20, -210, 1.1), (0, -19.5, -232, 1.1)):
        put(F[i], x, 0, z, r.random() * 6, k)
    for i, (x, z, t) in enumerate(((17.6, -52.5, -1), (17.4, -58, -1), (17.6, -63.5, -1), (17.5, -69, -1), (17.6, -74.5, -1), (-17.6, -66, 1), (-17.4, -71.5, 1), (-17.6, -77, 1), (17.5, -104, -1), (17.5, -110, -1), (-17.5, -112, 1), (-17.5, -118, 1))):
        put(T.stall(i, ('red', 'blue', 'green')[i % 3]), x, 0, z, t * math.pi / 2 + r.normal(0, .05))
    S = [T.sleigh(0), T.sleigh(1, 'blue', ((.05, .04, .04), (.10, .05, .03), (.05, .04, .04))), T.sleigh(2, 'green', ((.62, .60, .56), (.60, .57, .52), (.62, .60, .56)))]
    for i, x, z, t in ((0, 18.3, -31, 0.04), (1, -18.4, -37, math.pi), (2, -18.2, -90, math.pi - .05), (1, 18.2, -91, .05), (0, -18.0, -140, math.pi), (2, 17.8, -165, 0), (1, 8, -402, 1.2), (0, -9, -401, -1.4)):      # (the lane at x 13 stays free: a troika of the game's own drives there)
        put(S[i], x, 0, z, t)
    many(T.lamp(), [(-5, 0, -398), (9, 0, -399), (21, 0, -397), (-20, 0, -399)], 0.0)
    P, H = [], []

    def crowd(n, x0, x1, z0, z1, way=None):
        x, z = r.uniform(x0, x1, n), r.uniform(z0, z1, n)
        P.append(np.stack([x, 0 * x + .02, z], 1))
        H.append((r.choice([0, math.pi], n) if way is None else np.full(n, way)) + r.normal(0, .45, n))
    for s in (-1, 1):
        q = lambda a, b: sorted((s * a, s * b))
        crowd(26, *q(9.2, 11.6), -130, -18)
        crowd(34, *q(18.6, 21.8), -140, -16)
        crowd(50, *q(9.2, 12.0), -385, -130)
        crowd(50, *q(18.0, 21.8), -330, -140)
        crowd(22, *q(14.6, 16.4), -78, -50, s * math.pi / 2)         # before the booths
        crowd(9, *q(14.6, 16.2), -120, -102, s * math.pi / 2)
    crowd(70, -26, 34, -404, -393)
    crowd(7, -7.5, 7.5, -86.9, -85.1)
    P[-1][:, 1] = .75 + .5 * (1 - (P[-1][:, 0] / 9.6) ** 2)
    T.people(many, np.concatenate(P), np.concatenate(H), 5)
    n = 74                                                          # the skaters go round with the clock's hands, in twos and alone
    z, x = -20 - 330 * r.random(n) ** 1.7, r.uniform(-6.4, 6.4, n)
    t = np.where(x > 0, 0.0, math.pi) + r.normal(0, .5, n)
    pair = r.random(n) < .3
    x, z, t = np.concatenate([x, x[pair] + .7]), np.concatenate([z, z[pair] + .1]), np.concatenate([t, t[pair]])
    free = (z < -50) | (z > -26)                                    # between them the game's own skaters go round
    x, z, t = x[free], z[free], t[free]
    T.people(many, np.stack([x, 0 * x + ICE + .02, z], 1), t, 8, skate=True)


def build(art, layers):
    stuffs(art)
    savior()
    if layers != ['church']:
        canal()
        town(art)
        life(art)


def main(out, sky, samples, scale, layers, art):
    W.begin('winter', EYE, SUN, haze=(5200, (.10, .17, .34), (.16, .24, .42)))
    build(art, layers)
    W.light(np.load(os.path.join(sky, 'sky.npy')) * 2.7, 1.25, (.62, .80, 1.18), .03, 8.0)
    os.makedirs(out, exist_ok=True)
    for l in layers:
        W.render(out, l, samples, scale)


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], int(a[2]), float(a[3]), a[4].split(','), a[5])
