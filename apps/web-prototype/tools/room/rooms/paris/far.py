"""The gardens of the World's Fair of 1889 at nightfall, seen from a cafe's terrace that looks down their axis to the Eiffel Tower:
    /opt/bv/bin/python rooms/paris/far.py OUT SKY SAMPLES SCALE LAYERS ART
Two layers (far.json): tour, the tower (tour.py), and what is seen under its arches: the Trocadero across the river;
fair, the gardens with their basin, lamps and people, and the two palaces with the blue domes.
All is told in metres from the table, the garden's ground at 0, down the axis to -z."""
import math, os, sys
import numpy as np
import bpy
here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(here, '../..'), here]      # the shared kits first: this folder has a surfaces.py of its own
import folk
import sdf as S
import tour
import vista as W
from vista import material, mesh, slabs, tube, spun, TAU, Kit, arched, filled, holed, reveal, framed

U, BASE, EYE = 5.6, -15.8, (0.0, 5.5, 0.0)                # units a metre, the garden, where it is painted from
AZ, UP = math.radians(-7), math.radians(4)
SUN = np.array((math.sin(AZ) * math.cos(UP), math.sin(UP), -math.cos(AZ) * math.cos(UP)))
TOWER, PALACE = -760.0, 98.0
M = {}


def put(me, x, y, z, turn=0.0, size=1.0, lean=(0, 0), layer='fair'):
    return W.put(me, (x * U, BASE + y * U, z * U), turn, size * U, lean, layer)


def many(me, P, turn, size=1.0, tint=(1, 1, 1), layer='fair'):
    P = np.asarray(P, float).reshape(-1, 3)
    return W.scatter(me, P * U + [0, BASE, 0], turn, np.asarray(size) * U, tint, layer)


def copies(V, F, P, s=1.0):
    """one small thing at many places, as one; s: its size, one or one a place"""
    P, V, F = np.asarray(P, float).reshape(-1, 3), np.asarray(V, float), np.asarray(F)
    s = np.broadcast_to(np.asarray(s, float), (len(P),))[:, None, None]
    return (V[None] * s + P[:, None]).reshape(-1, 3), (F[None] + (np.arange(len(P)) * len(V))[:, None, None]).reshape(-1, F.shape[1])


BALL = spun([(.02, -1), (.62, -.78), (.97, -.25), (.97, .25), (.62, .78), (.02, 1)], 10)


def stuffs(art):
    m, l = material, W.lamp
    M.update({
        'iron': m('iron', (.36, .175, .075), .55, noise=.10, scale=.2), 'iron2': m('iron2', (.40, .195, .085), .6), 'deck': m('deck', (.26, .125, .075), .7), 'stone': m('stone', (.56, .50, .42), .8, noise=.12, scale=.4),
        'cream': m('cream', (.66, .56, .42), .8, noise=.10, scale=.3), 'terra': m('terra', (.50, .22, .13), .8, noise=.14, scale=.5), 'blue': m('blue', (.045, .20, .34), .45, noise=.12, scale=.6), 'tile': m('tile', (.030, .30, .40), .30, noise=.22, scale=.8),
        'white': m('white', (.72, .68, .60), .5), 'gold': m('gold', (.95, .60, .18), .32, 1), 'frame': m('frame', (.10, .20, .17), .5), 'zinc': m('zinc', (.22, .25, .29), .45, noise=.12, scale=.4), 'roofred': m('roofred', (.34, .07, .05), .7),
        'hall': l('hall', None, (2.0, 1.15, .45)), 'gas': l('gas', (4.6, 3.1, 1.45), (700, 385, 145)), 'spark': l('spark', (5.2, 3.3, 1.35), (14, 8, 2.8)), 'halls': m('halls', rough=.4, picture=os.path.join(art, 'hall.png'), lit=2.4), 'scales': m('scales', None, .28, picture=os.path.join(art, 'dome.png')), 'glowglass': l('glowglass', None, (1.6, .9, .4)),
        'bark': m('bark', (.10, .075, .055), .9), 'leaf0': m('leaf0', (.080, .150, .045), .7, noise=.2, scale=.35, thin=.15), 'leaf1': m('leaf1', (.115, .165, .045), .7, noise=.2, scale=.35, thin=.15), 'box': m('box', (.030, .070, .022), .8, noise=.3, scale=1.5),
        'plan': m('plan', None, .95, picture=os.path.join(art, 'plan.png')), 'bronze': m('bronze', (.30, .19, .09), .4, .8), 'water': m('water', (.02, .05, .07), .05), 'glowwater': l('glowwater', None, (.6, .8, 1.2)),
        'cloth': W.painted(m('cloth', None, .85)), 'skin': m('skin', (.55, .33, .24), .7), 'black': m('black', (.016, .015, .018), .4), 'straw': m('straw', (.62, .46, .24), .8), 'trouser': m('trouser', (.07, .065, .07), .9), 'petal': m('petal', None, .7, thin=.2),
        'red': m('red', (.55, .03, .04), .8, thin=.2), 'silk0': m('silk0', (.60, .025, .035), .75, thin=.25), 'silk1': m('silk1', (.74, .70, .62), .75, thin=.25), 'silk2': m('silk2', (.035, .07, .32), .75, thin=.25), 'grass': m('grass', (.045, .11, .025), .9, noise=.2, scale=2),
        'far': m('far', (.40, .33, .30), .9), 'farroof': m('farroof', (.18, .20, .25), .7), 'haze': m('haze', (.06, .085, .06), .95),
    })


# ---- under the tower and beyond it -------------------------------------------------------------------------------

def tower():
    big, fine = tour.iron()
    T = dict(layer='tour')
    put(mesh('iron', [(*big, M['iron']), (*fine, M['iron2'])]), 0, 0, TOWER, **T)
    s = tour.solid()
    c = np.tile([[2.6, 1.55, .62]], (len(s['glass'][0]), 1))
    put(mesh('floors', [(*s['deck'], M['deck']), (*s['stone'], M['stone']), (*s['roof'], M['roofred']), (*s['glass'], M['hall'], {'col': c})]), 0, 0, TOWER, **T)
    P, z = tour.lamps()
    put(mesh('lamps', [(*copies(*BALL, P, z), M['spark'])]), 0, 0, TOWER, **T)
    put(mesh('beacon', [(BALL[0] * 1.25 + [0, 295.2, 0], BALL[1], M['gas'])]), 0, 0, TOWER, **T)
    V = np.array([[x, 311.6 - 3.4 * j - .5 * math.sin(x * .9) * x * .12, .9 * math.sin(x * .8)] for j in (0, 1) for x in np.linspace(0, 6.6, 13)])      # the flag
    F = np.array([[i, i + 1, i + 14, i + 13] for i in range(12)])
    put(mesh('flag', [(V, F[4 * k:4 * k + 4], M[f'silk{(2, 1, 0)[k]}'], {'smooth': True}) for k in range(3)]), 0, 0, TOWER, **T)

    def light(at, watts, colour=(1, .60, .25), r=1.5):               # what makes the iron glow from within
        l = bpy.data.lights.new('fire', 'POINT')
        l.energy, l.color, l.shadow_soft_size = watts, colour, r * U
        o = bpy.data.objects.new('fire', l)
        o.location = (at[0] * U, -(TOWER + at[2]) * U, BASE + at[1] * U)
        bpy.context.scene.collection.objects.link(o)               # (in no layer, so that no picture shows the lamp itself)
        o.visible_camera = False
    k = 1.0e6
    for sx in (-1, 1):
        for sz in (-1, 1):
            light((sx * 50, 6, sz * 50), 9 * k)
            light((sx * 38.5, 26, sz * 38.5), 5 * k)
            light((sx * 24, 60, sz * 24), 5 * k)
            light((sx * 17, 88, sz * 17), 2.4 * k)
            light((sx * 12, 119, sz * 12), 2.2 * k)
    light((0, 20, 0), 14 * k, r=5)
    light((0, 63, 0), 7 * k, r=4)
    for h, w in ((124, 3.5), (150, 2.4), (178, 1.8), (205, 1.3), (232, 1.0), (258, .8), (281, .6)):
        light((0, h, 0), w * k)

    # the Trocadero: a round hall between two slender towers, long curved wings
    k = Kit(M)
    k.shape('far', *spun([(29, 0), (29, 30), (30, 31), (30, 34), (27, 35)], 40))
    k.shape('farroof', *spun([(27, 35), (22, 44), (13, 50), (5, 52), (.1, 56)], 40))
    for s in (-1, 1):
        k.add('far', (s * 37 - 5, s * 37 + 5, 0, 68, -5, 5), (s * 37 - 6, s * 37 + 6, 60, 63, -6, 6)).shape('farroof', *spun([(6, 68), (3.4, 76), (.1, 84)], 8, ))
        k.more[-1][0][:, 0] += s * 37
        for i in range(14):
            a = .16 + i * .075
            x, z = s * (40 + 190 * math.sin(a)), 190 * (1 - math.cos(a)) * 1.2
            k.add('far', (x - 7.5, x + 7.5, 0, 17, z - 6, z + 6)).add('farroof', (x - 8, x + 8, 17, 19, z - 6.5, z + 6.5))
            k.shape('hall', np.array([(x - 5, 3, z + 6.2), (x + 5, 3, z + 6.2), (x + 5, 12, z + 6.2), (x - 5, 12, z + 6.2)], float), np.array([[0, 1, 2, 3]]), col=(1.5, .95, .42))
    for i in range(9):
        a = (i - 4) * .30
        x, z = 29.3 * math.sin(a), 29.3 * math.cos(a)
        c, d = math.cos(a) * 3, -math.sin(a) * 3
        k.shape('hall', np.array([(x - c, 10, z - d), (x + c, 10, z + d), (x + c, 26, z + d), (x - c, 26, z - d)], float), np.array([[0, 1, 2, 3]]), col=(1.7, 1.1, .5))
    put(k.mesh('trocadero'), 0, 24, -1320, **T)
    X, Z = np.linspace(-520, 520, 80), np.linspace(-1640, -1140, 10)
    put(mesh('hill', [(*W.grid(X, Z, lambda x, z: 24 * W.ss(-1150, -1260, z) + 9 * np.sin(x * .021) * W.ss(120, 300, np.abs(x)) + 6), M['haze'])]), 0, 0, 0, **T)
    r = np.random.default_rng(3)
    P = np.stack([r.uniform(-420, 420, 260), 8 + 0 * r.random(260), r.uniform(-1230, -900, 260)], 1)
    P = P[np.abs(P[:, 0]) > 20]
    many(W.tree('ft', 5, M, M['leaf0'], 5.5, 6, .8, .45), P, r.random(len(P)) * 6, r.uniform(1.2, 2.0, len(P)), layer='tour')


# ---- the two palaces ------------------------------------------------------------------------------------------------------

def lights_along(k, a, b, step, r=.20):
    a, b = np.array(a, float), np.array(b, float)
    n = max(1, round(np.linalg.norm(b - a) / step))
    k.shape('spark', *copies(*BALL, a + (b - a) * ((np.arange(n) + .5) / n)[:, None], r))


def bay(seed=0, w=12.0, h=20.0):
    """one arch of iron and glass between two piers, looking to +z"""
    k, L = Kit(M), arched(9.0, 15.2, 10.7)
    V, F, U_ = holed(-w / 2, w / 2, h - 2.2, L, 0)
    k.shape('cream', V, F, smooth=False)
    k.shape('cream', *reveal(L, -1.2, 0), smooth=False)
    k.shape('blue', *framed(L, .85, 0, .16), smooth=False)
    k.shape('gold', *framed(arched(10.9, 16.15, 10.7), .14, 0, .22), smooth=False)
    V, F = filled(L, -1.1, .2)
    k.shape('halls', V, F, smooth=False, uv=np.stack([(seed + .03 + .94 * (V[:, 0] / 9 + .5)) / 4, .01 + .98 * V[:, 1] / 15.2], 1)[F].reshape(-1, 2))
    for x in (-3.0, -1.5, 0, 1.5, 3.0):                             # its iron bars
        top = 10.7 + 4.5 * math.sqrt(max(0, 1 - (x / 4.5) ** 2))
        k.add('frame', (x - (.11 if x else .16), x + (.11 if x else .16), 0, top, -1.08, -.86))
    k.add('frame', *[(-4.5, 4.5, y, y + .16, -1.08, -.88) for y in (3.4, 6.6, 9.4, 10.9)])
    for r in (1.6, 3.1):
        a = np.linspace(0, math.pi, 13)
        k.shape('frame', *tube(np.stack([r * np.cos(a), 10.9 + r * np.sin(a), 0 * a - .98], 1), .09, 5))
    for s in (1,):                                                  # (the other pier is its neighbour's)
        x = s * w / 2
        k.add('cream', (x - 1.05, x + 1.05, 0, h - 2.2, 0, .55), (x - 1.25, x + 1.25, 0, 1.6, 0, .75), (x - 1.2, x + 1.2, h - 3.6, h - 2.2, 0, .72)).add('terra', (x - .70, x + .70, 2.4, 8.2, .5, .62), (x - .70, x + .70, 9.4, h - 4.2, .5, .62)).add('gold', (x - .34, x + .34, 8.5, 9.1, .5, .72))
    k.add('cream', (-w / 2, w / 2, h - 2.2, h - 1.4, -.4, .9), (-w / 2, w / 2, h - 1.4, h - .5, -.4, .45), (-w / 2, w / 2, h - .5, h, -.6, 1.25)).add('blue', (-w / 2, w / 2, h - 1.35, h - .6, .4, .52))
    k.add('cream', *[(-w / 2 + .25 + i * .8, -w / 2 + .6 + i * .8, h - .9, h - .5, .4, 1.0) for i in range(15)])
    k.add('white', *[(-w / 2 + .4 + i * .75, -w / 2 + .62 + i * .75, h, h + 1.1, -.1, .12) for i in range(15)], (-w / 2, w / 2, h + 1.1, h + 1.3, -.2, .25))
    lights_along(k, (-w / 2, h + .15, 1.2), (w / 2, h + .15, 1.2), .9, .17)
    k.add('zinc', (-w / 2, w / 2, h, h + 3.4, -14, -5)).add('zinc', (-w / 2, w / 2, h + 3.4, h + 5.4, -12, -8))
    return k.mesh(f'bay{seed}')


def flag(seed):
    """a long pennant on a staff, three colours"""
    r = np.random.default_rng(seed)
    k = Kit(M)
    k.add('white', (-.07, .07, 0, 9.0, -.07, .07)).shape('gold', *copies(*BALL, [(0, 9.1, 0)], .16))
    n, a = 15, r.random() * 6
    t = np.linspace(0, 1, n + 1)
    V = np.concatenate([np.stack([t * 4.4, 8.8 - h * 2.5 - t ** 1.4 * .9 + .10 * np.sin(t * 9 + a), .34 * np.sin(t * 8 + a + h) * t], 1) for h in (0, .5, 1)])
    for i in range(3):
        k.shape(f'silk{2 - i}', V, np.array([[(j + 1) * (n + 1) + c, (j + 1) * (n + 1) + c + 1, j * (n + 1) + c + 1, j * (n + 1) + c] for j in (0, 1) for c in range(5 * i, 5 * i + 5)]))
    return k.mesh(f'flag{seed}')


def dome(r=16.5, y=24.0):
    """a drum with windows, a ribbed dome of blue and turquoise tiles, a gilt lantern"""
    k = Kit(M)
    k.shape('cream', *spun([(r + 1.4, y - 6), (r + 1.4, y), (r + .6, y + .3), (r, y + .6), (r, y + 7), (r + .9, y + 7.4), (r + .9, y + 8.4), (r - .2, y + 8.6)], 64), smooth=False)
    for i in range(16):
        a = i / 16 * TAU
        c, s = math.cos(a), math.sin(a)
        L = arched(3.6, 5.6, 3.8, n=8)
        V, F = filled(L, r + .06)
        R = lambda V: np.stack([V[:, 0] * c + V[:, 2] * s, V[:, 1] + y + 1.0, -V[:, 0] * s + V[:, 2] * c], 1)
        k.shape('hall', R(V), F, col=(2.0, 1.25, .55), smooth=False)
        V, F = framed(L, .45, r, r + .35)
        k.shape('gold', R(V), F, smooth=False)
    q = np.linspace(0, 1.44, 22)
    out = lambda e: ((r - .4) * np.cos(e) ** .86, y + 8.6 + r * 1.10 * np.sin(e))
    x, h = out(q)
    n = 96
    a = np.arange(n + 1) / n * TAU
    V = np.stack([np.outer(x, np.cos(a)), np.repeat(h[:, None], n + 1, 1), np.outer(x, np.sin(a))], -1).reshape(-1, 3)
    j, i = np.meshgrid(np.arange(len(q) - 1), np.arange(n), indexing='ij')
    F = np.stack([j * (n + 1) + i, (j + 1) * (n + 1) + i, (j + 1) * (n + 1) + i + 1, j * (n + 1) + i + 1], -1).reshape(-1, 4)
    u = np.arange(n + 1) / 12.0 + .5
    k.shape('scales', V, F, uv=np.stack([np.tile(u, len(q)), np.repeat(1 - np.arange(len(q)) / (len(q) - 1) * .999, n + 1)], 1)[F].reshape(-1, 2))
    for i in range(8):
        a = (i + .0) / 8 * TAU
        P = np.stack([(x + .25) * math.cos(a), h, (x + .25) * math.sin(a)], 1)
        k.shape('gold', *tube(P, .30, 6))
        k.shape('spark', *copies(*BALL, P[1:-1:1] * [1.01, 1, 1.01] + [0, .1, 0], .20))
    Y = h[-1]
    k.shape('cream', *spun([(3.0, Y - .5), (3.0, Y + 1.2), (2.4, Y + 1.4), (2.4, Y + 5.4), (3.1, Y + 5.8), (3.0, Y + 6.4)], 20), smooth=False)
    k.shape('gold', *spun([(2.8, Y + 6.4), (2.4, Y + 8.2), (1.2, Y + 9.6), (.35, Y + 10.6), (.25, Y + 13), (.02, Y + 14.5)], 16))
    for i in range(8):
        a = i / 8 * TAU
        c, s = math.cos(a), math.sin(a)
        V, F = filled(arched(1.1, 3.6, 2.9, n=6), 2.46)
        k.shape('hall', np.stack([V[:, 0] * c + V[:, 2] * s, V[:, 1] + Y + 1.6, -V[:, 0] * s + V[:, 2] * c], 1), F, col=(2.4, 1.6, .7), smooth=False)
    a = np.arange(56) / 56 * TAU
    k.shape('spark', *copies(*BALL, np.stack([(r + 1.0) * np.cos(a), 0 * a + y + 8.6, (r + 1.0) * np.sin(a)], 1), .20))
    return k.mesh('dome')


def porch():
    """the tall middle of a palace: one great arch with statues beside it"""
    k, L, w, h = Kit(M), arched(17.0, 23.0, 14.5, n=36), 40.0, 27.0
    V, F, _ = holed(-w / 2, w / 2, h, L, 0)
    k.shape('cream', V, F, smooth=False)
    k.shape('cream', *reveal(L, -2.5, 0), smooth=False)
    k.shape('blue', *framed(L, 1.6, 0, .25), smooth=False)
    k.shape('gold', *framed(arched(20.4, 24.7, 14.5, n=36), .30, 0, .45), smooth=False)
    V, F = filled(L, -2.4, .2)
    k.shape('halls', V, F, smooth=False, uv=np.stack([(1 + .03 + .94 * (V[:, 0] / 17 + .5)) / 4, .01 + .98 * V[:, 1] / 23], 1)[F].reshape(-1, 2))
    for x in np.arange(-7, 7.1, 1.75):
        k.add('frame', (x - .14, x + .14, 0, 14.5 + 8.5 * math.sqrt(max(0, 1 - (x / 8.5) ** 2)), -2.3, -2.0))
    k.add('frame', *[(-8.5, 8.5, y, y + .22, -2.3, -2.0) for y in (4.5, 9.0, 14.5)])
    a = np.linspace(0, math.pi, 25)
    for r in (3.0, 5.8):
        k.shape('frame', *tube(np.stack([r * np.cos(a), 14.6 + r * np.sin(a), 0 * a - 2.1], 1), .14, 5))
    for s in (-1, 1):
        k.add('cream', (s * 16 - 3, s * 16 + 3, 0, h, 0, 1.2), (s * 16 - 3.4, s * 16 + 3.4, 0, 2.4, 0, 1.7)).add('terra', (s * 16 - 1.9, s * 16 + 1.9, 10.4, 22.5, 1.1, 1.35))
        L2 = arched(3.6, 6.8, 5.0, n=10)
        V, F = filled(L2, 1.24)
        k.shape('blue', V + [s * 16, 2.8, 0], F, smooth=False)
        V, F = framed(L2, .35, 1.2, 1.6)
        k.shape('gold', V + [s * 16, 2.8, 0], F, smooth=False)
        V, F = folk.hero('standing', 5 + s)
        k.shape('white', V * 4.6 + [s * 16, 3.3, 1.7], F)
    k.add('cream', (-w / 2 - .6, w / 2 + .6, h, h + 1.0, -3, 1.6), (-w / 2, w / 2, h + 1, h + 2.6, -3, 1.0), (-w / 2 - .9, w / 2 + .9, h + 2.6, h + 3.4, -3, 2.0)).add('blue', (-w / 2, w / 2, h + 1.1, h + 2.5, .9, 1.06)).add('gold', *[(-19 + i * 2.0, -18.2 + i * 2.0, h + 1.3, h + 2.3, 1.0, 1.16) for i in range(20)])
    lights_along(k, (-w / 2, h + 3.6, 1.9), (w / 2, h + 3.6, 1.9), .9, .19)
    a = np.linspace(.06, math.pi - .06, 44)
    k.shape('spark', *copies(*BALL, np.stack([10.9 * np.cos(a), 14.5 + 10.9 * np.sin(a), 0 * a + .55], 1), .17))
    k.add('zinc', (-w / 2, w / 2, 0, h + 2, -30, -3))
    return k.mesh('porch')


def palace(side):
    turn = -side * math.pi / 2                                       # its front looks to the axis
    b, z0, zm = [bay(i) for i in range(4)], -64.0, -212.0
    n = 0
    for z in np.arange(z0, -430, -12.0):
        if abs(z - zm) > 25:
            put(b[(n + (side > 0) * 2) % 4], side * PALACE, 0, z, turn)
            n += 1
            if n % 2 == 0:
                put(flag(n % 5), side * (PALACE - 1.2), 21, z + 6, turn + .5 * side, 1.0)
    put(porch(), side * (PALACE - 4), 0, zm, turn)
    put(dome(), side * (PALACE + 14), 0, zm)
    k = Kit(M)                                                       # the pavilion at the near end
    for z in (z0 + 15.5, -442.0):
        x = side * (PALACE + 4)
        e = Kit(M)
        e.add('cream', (-9.5, 9.5, 0, 25, -9.5, 9.5), (-10.4, 10.4, 25, 26.4, -10.4, 10.4)).add('terra', *[(s * 7.6 - 1.0, s * 7.6 + 1.0, 3, 21, 9.4, 9.7) for s in (-1, 1)])
        L = arched(8.4, 17.0, 12.8)
        V, F = filled(L, 9.56, .3)
        e.shape('halls', V, F, smooth=False, uv=np.stack([(2 + .03 + .94 * (V[:, 0] / 8.4 + .5)) / 4, .01 + .98 * V[:, 1] / 17], 1)[F].reshape(-1, 2))
        e.shape('blue', *framed(L, 1.0, 9.5, 9.9), smooth=False)
        e.add('frame', *[(v - .12, v + .12, 0, 16.5, 9.55, 9.8) for v in (-2.6, -1.3, 0, 1.3, 2.6)], *[(-4.2, 4.2, y, y + .18, 9.55, 9.8) for y in (4, 8, 12.8)])
        q = np.linspace(0, 1.35, 12)
        V = np.concatenate([np.array([(sx * 9.4 * math.cos(a) ** .8, 26.4 + 11 * math.sin(a), sz * 9.4 * math.cos(a) ** .8) for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))]) for a in q])
        e.shape('tile', V, np.array([[4 * j + i, 4 * j + (i + 1) % 4, 4 * j + 4 + (i + 1) % 4, 4 * j + 4 + i] for j in range(11) for i in range(4)]), smooth=False)
        for i in range(4):
            e.shape('gold', *tube(V[i::4], .28, 6))
        e.shape('gold', *spun([(2.4, 36.6), (2.2, 38), (.5, 39), (.2, 43), (.02, 44)], 12))
        for s in (-1, 1):
            lights_along(e, (s * 10.4, 26.6, -10.4), (s * 10.4, 26.6, 10.4), .9, .19)
            lights_along(e, (-10.4, 26.6, s * 10.4), (10.4, 26.6, s * 10.4), .9, .19)
        put(e.mesh('end'), x, 0, z, turn)


# ---- the gardens --------------------------------------------------------------------------------------------------------------

def person(P, turn, seed):
    """visitors in their evening clothes: tall hats and frock coats, bustles, feathered hats and parasols, children"""
    r = np.random.default_rng(seed)
    P, turn = np.asarray(P, float).reshape(-1, 3), np.broadcast_to(turn, (len(P),))
    man, robe = np.array(((.022, .020, .026), (.045, .040, .05), (.09, .065, .045), (.12, .115, .13), (.05, .06, .09))), np.array(((.34, .035, .06), (.62, .48, .43), (.07, .10, .22), (.70, .64, .55), (.27, .17, .30), (.14, .24, .20), (.52, .28, .25), (.46, .36, .20), (.30, .33, .40), (.62, .56, .48)))
    kind = r.choice(4, len(P), p=(.42, .30, .20, .08))
    for j in range(4):
        on = kind == j
        if not on.any():
            continue
        tall = .64 if j == 3 else 1.0
        q = folk.person(arms=(('down', 'fold'), ('fold', 'down'), ('down', 'hold'), ('down', 'down'))[j], long=j in (1, 2), hair=('short', 'bun', 'bun', 'bun')[j], seed=60 + j, cell=.030)
        c = (man if j == 0 else robe)[r.integers(0, len(man if j == 0 else robe), on.sum())] * r.uniform(.8, 1.2, (on.sum(), 1))
        v, f = q['cloth']
        v = np.array(v)
        if j in (1, 2):                                            # a narrow waist, the skirt gathered up behind
            low = np.clip((1.0 - v[:, 1]) / .9, 0, 1)
            v[:, 0] *= 1 + low * .45
            v[:, 2] = v[:, 2] * (1 + low * .45) - .16 * np.exp(-((v[:, 1] - .86) / .14) ** 2) * (v[:, 2] < 0) - .06 * low * (v[:, 2] < 0)
        many(mesh('robe', [(v, f, M['cloth'], {'smooth': True})]), P[on], turn[on], tall, c)
        V, F = q['skin']
        legs = V[F].mean(1)[:, 1] < .62
        head = q['hair'][0].mean(0)
        parts = [(V, F[~legs], M['skin'], {'smooth': True}), (*q['hair'], M['bark'], {'smooth': True})] + ([(V * [1.25, 1, 1.25], F[legs], M['trouser'], {'smooth': True})] if legs.any() and j == 0 else [(V, F[legs], M['silk1'], {'smooth': True})] if legs.any() else [])
        hat = [(.19, 0), (.20, .012), (.10, .018), (.095, .10), (.10, .205), (.09, .21), (.01, .21)] if j == 0 else [(.24, .02), (.245, .035), (.11, .035), (.10, .10), (.07, .13), (.01, .135)]
        V, F = spun([(.02, .0), *hat], 16)
        parts.append((V + head + [0, .055, -.005], F, M['black' if j in (0, 2) else 'straw'], {'smooth': False}))
        if j in (1, 2):
            V, F = BALL
            parts.append((V * [.06, .05, .07] + head + [.09, .15, 0], F, M['red' if j == 1 else 'silk1'], {'smooth': True}))
        many(mesh('rest', parts), P[on], turn[on], tall)
        if j == 2:                                                 # a parasol
            a = np.linspace(0, TAU, 17)
            V = np.concatenate([[[0, 2.32, 0]], np.stack([.52 * np.cos(a), 2.08 + .02 * np.abs(np.sin(a * 4)), .52 * np.sin(a)], 1)])
            many(mesh('parasol', [(V + [.18, 0, .12], np.array([[0, i, i + 1] for i in range(1, 17)]), M['cloth'])]), P[on], turn[on], 1.0, robe[r.integers(0, len(robe), on.sum())])
            many(mesh('staff', [(*slabs([(.17, .19, 1.0, 2.3, .11, .13)])[:2], M['bark'])]), P[on], turn[on])


def candelabrum(globes=3):
    """a lamp post of cast iron with milk white globes"""
    k = Kit(M)
    k.shape('frame', *spun([(.34, 0), (.34, .30), (.24, .42), (.26, .9), (.13, 1.1), (.09, 1.6), (.075, 3.0), (.12, 3.1), (.06, 3.25), (.05, 3.9)], 10))
    P = [(0, 4.15, 0)]
    if globes > 1:
        for i in range(globes - 1):
            a = i / (globes - 1) * TAU
            c, s = math.cos(a), math.sin(a)
            k.shape('frame', *tube([(0, 3.05, 0), (c * .35, 2.95, s * .35), (c * .62, 3.15, s * .62), (c * .62, 3.4, s * .62)], .035, 6))
            P.append((c * .62, 3.60, s * .62))
    k.shape('gas', *copies(*BALL, P, .19))
    return k.mesh('candelabrum')


def bandstand():
    k = Kit(M)
    k.shape('stone', *spun([(4.6, 0), (4.6, 1.2), (4.8, 1.25), (4.8, 1.4), (.1, 1.4)], 8), smooth=False)
    a = np.arange(8) / 8 * TAU
    for i in range(8):
        c, s = math.cos(a[i]), math.sin(a[i])
        k.shape('white', *copies(*spun([(.13, 0), (.13, .3), (.07, .4), (.065, 3.4), (.16, 3.6)], 8), [(4.35 * c, 1.4, 4.35 * s)]))
        c2, s2 = math.cos(a[i] + TAU / 8), math.sin(a[i] + TAU / 8)
        for t in (.35, 1.0):
            k.shape('white', *tube([(4.35 * c, 1.4 + t, 4.35 * s), (4.35 * c2, 1.4 + t, 4.35 * s2)], .035, 4))
        q = np.linspace(0, math.pi, 9)
        A, B = np.array([4.35 * c, 0, 4.35 * s]), np.array([4.35 * c2, 0, 4.35 * s2])
        k.shape('white', *tube(np.stack([A + (B - A) * (1 - math.cos(v)) / 2 + [0, 4.4 + .55 * math.sin(v), 0] for v in q]), .05, 5))
        k.shape('gas', *copies(*BALL, [(A + (B - A) * t + [0, 5.15, 0]) for t in (.2, .5, .8)], .10))
        for j, st in enumerate(('silk0', 'silk1')):                # its roof in red and white
            d0, d1 = a[i] + TAU / 16 * j, a[i] + TAU / 16 * (j + 1)
            V = np.array([[r * math.cos(d), y, r * math.sin(d)] for r, y in ((5.2, 5.0), (3.4, 6.0), (1.7, 7.5), (.25, 9.0)) for d in (d0, d1)])
            k.shape(st, V, np.array([[2 * n, 2 * n + 1, 2 * n + 3, 2 * n + 2] for n in range(3)]), smooth=False)
    k.shape('gold', *spun([(.3, 8.9), (.45, 9.3), (.2, 9.6), (.06, 10.4), (.02, 11.0)], 10))
    return k.mesh('bandstand')


def carousel():
    k = Kit(M)
    R = 6.0
    k.shape('stone', *spun([(R + .3, 0), (R + .3, .35), (R, .42), (.1, .42)], 48), smooth=False)
    k.shape('glowglass', *spun([(1.7, .42), (1.7, 4.6)], 12), col=(1.7, 1.1, .6), smooth=False)
    for i in range(12):
        a = i / 12 * TAU
        k.shape('gold', *copies(*spun([(.10, .42), (.10, 4.7)], 6), [(1.72 * math.cos(a), 0, 1.72 * math.sin(a))]))
    for i in range(24):
        for r0, y0, r1, y1, s in ((.2, 7.4, R + .5, 5.0, ('silk0', 'silk1')[i % 2]), (R + .5, 5.0, R + .5, 4.25 if i % 2 else 4.4, ('silk2', 'gold')[i % 2])):
            d = [(i + j) / 24 * TAU for j in (0, 1)]
            V = np.array([[r * math.cos(q), y, r * math.sin(q)] for r, y in ((r0, y0), (r1, y1)) for q in d])
            k.shape(s, V, np.array([[0, 1, 3, 2]]), smooth=False)
    a = np.arange(60) / 60 * TAU
    k.shape('gas', *copies(*BALL, np.stack([(R + .56) * np.cos(a), 0 * a + 5.05, (R + .56) * np.sin(a)], 1), .085))
    k.shape('gold', *spun([(.35, 7.3), (.5, 7.9), (.15, 8.3), (.05, 9.2)], 10))
    k.add('gas', *[(-.6, .6, 4.55, 4.7, -.6, .6)])
    V, F, _ = S.mesh(folk.horse, (-.35, .1, -1.15), (.35, 1.75, 1.2), .035)
    for i in range(16):
        a, r = i / 16 * TAU, 4.0 if i % 2 else 5.2
        y = .30 + .25 * math.sin(i * 2.1)
        c, s = math.cos(a), math.sin(a)
        Q = np.stack([V[:, 0] * c - V[:, 2] * s, V[:, 1] + y, V[:, 0] * s + V[:, 2] * c], 1) + [r * c, 0, r * s]
        k.shape(('silk1', 'bronze', 'black', 'white')[i % 4], Q, F)
        k.shape('gold', *copies(*spun([(.035, .42), (.035, 4.9)], 6), [(r * c, 0, r * s)]))
        q = np.stack([np.abs(V[:, 0]) * 1.0, V[:, 1], V[:, 2]], 1)
        on = (np.abs(q[F].mean(1)[:, 2] + .02) < .24) & (q[F].mean(1)[:, 1] > .92)
        k.shape(('silk0', 'silk2', 'red', 'tile')[i % 4], Q + np.stack([0 * V[:, 0], 0 * V[:, 0] + .02, 0 * V[:, 0]], 1), F[on])
    return k.mesh('carousel')


def garden(art):
    r = np.random.default_rng(8)
    X0, X1, Z0, Z1 = -180, 180, -700, 60                          # as plan.js draws it
    V = np.array([(X0, 0, Z1), (X1, 0, Z1), (X1, 0, Z0), (X0, 0, Z0)], float)
    put(mesh('ground', [(V, np.array([[0, 1, 2, 3]]), M['plan'], {'uv': [(0, 0), (1, 0), (1, 1), (0, 1)]})]), 0, 0, 0)
    V = np.array([(-2000, -.05, -300), (2000, -.05, -300), (2000, -.05, -1160), (-2000, -.05, -1160)], float)
    put(mesh('ground2', [(V, np.array([[0, 1, 2, 3]]), M['haze'])]), 0, 0, 0)
    # low hedges round the lawns, flowers inside them
    for s in (-1, 1):
        e = Kit(M)
        for x0, x1, z0, z1 in ((34, 62, -58, -28), (34, 62, -132, -72), (34, 62, -250, -146), (34, 62, -400, -264), (0, 14, -160, -86), (0, 14, -250, -174), (0, 14, -400, -264)):
            for a, b, c, d in ((x0, x1, z0, z0 + .5), (x0, x1, z1 - .5, z1), (x0, x0 + .5, z0, z1), (x1 - .5, x1, z0, z1)):
                if not (x0 == 0 and a == 0 and b == .5):
                    e.add('box', (min(s * a, s * b), max(s * a, s * b), 0, .45, c, d))
        put(e.mesh('hedges'), 0, 0, 0)
    col = np.array(((.75, .05, .07), (.85, .80, .72), (.80, .42, .06), (.62, .16, .42), (.20, .16, .60)))
    P, C = [], []
    for s in (-1, 1):
        for x0, x1, z0, z1 in ((34, 62, -58, -28), (34, 62, -132, -72), (0, 14, -160, -86)):
            for k, (a, b) in enumerate(((1.1, 0), (2.0, 1), (2.9, 2))):
                n = int(((x1 - x0) + (z1 - z0)) * 2 * 5)
                t = r.random(n) * 2 * ((x1 - x0) + (z1 - z0))
                w, h = x1 - x0 - 2 * a, z1 - z0 - 2 * a
                x = np.where(t < w, x0 + a + t, np.where(t < w + h, x1 - a, np.where(t < 2 * w + h, x1 - a - (t - w - h), x0 + a)))
                z = np.where(t < w, z0 + a, np.where(t < w + h, z0 + a + t - w, np.where(t < 2 * w + h, z1 - a, z1 - a - (t - 2 * w - h))))
                ok = t < 2 * (w + h)
                P.append(np.stack([s * (x + r.normal(0, .16, n)), 0 * x + r.uniform(.22, .42, n), z + r.normal(0, .16, n)], 1)[ok])
                C.append(np.tile(col[(b + (0 if x0 else 2)) % 5], (ok.sum(), 1)) * r.uniform(.7, 1.2, (ok.sum(), 1)))
    P, C = np.concatenate(P), np.concatenate(C)
    M['petals'] = W.painted(material('petals', None, .7, thin=.2))
    many(mesh('flower', [(*spun([(.02, -.06), (.11, .02), (.10, .07), (.02, .09)], 6), M['petals'])]), P, r.random(len(P)) * 6, r.uniform(.8, 1.5, len(P)), C)
    many(W.tuft('green', 3, M['leaf0'], 26, .30, .36, .035), P[::2] * [1, 0, 1], r.random(len(P[::2])) * 6, 1.0)
    # the great basin in the axis, a shell of bronze held up by figures
    k = Kit(M)
    k.shape('stone', *spun([(11.6, 0), (11.6, .55), (11.8, .62), (11.8, .82), (10.9, .82), (10.8, .1)], 72), smooth=False)
    n = 72
    a = np.arange(n) / n * TAU
    rr = np.linspace(0, 10.85, 15)
    V = np.stack([np.outer(rr, np.cos(a)), 0 * np.outer(rr, a) + .62, np.outer(rr, np.sin(a))], -1).reshape(-1, 3)
    d = np.hypot(V[:, 0], V[:, 2])
    glow = np.exp(-((d - 7.2) / 1.6) ** 2)[:, None] * np.array([.30, .85, 1.5]) + np.exp(-(d / 3.4) ** 2)[:, None] * np.array([1.6, .85, .40]) + np.array([.02, .05, .09])
    F = np.array([[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(14) for j in range(n)])
    k.shape('glowwater', V, F, col=glow)
    k.shape('stone', *spun([(2.6, .2), (2.6, 1.0), (1.9, 1.2), (1.5, 1.8), (1.5, 2.0)], 24)).shape('bronze', *spun([(.7, 2.0), (.55, 3.4), (.9, 3.7), (2.6, 4.2), (3.1, 4.6), (3.0, 4.75), (.4, 4.5), (.35, 5.6), (.5, 5.8), (1.3, 6.1), (1.45, 6.3), (.2, 6.25), (.12, 7.0)], 32))
    for i in range(4):
        q = i / 4 * TAU + .5
        V, F = folk.hero(('sitting', 'standing')[i % 2], i)
        c, s = math.cos(q), math.sin(q)
        V = V * 2.3
        k.shape('gold', np.stack([V[:, 0] * c + V[:, 2] * s, V[:, 1] + 1.1, -V[:, 0] * s + V[:, 2] * c], 1) + [1.9 * s, 0, 1.9 * c], F)
    put(k.mesh('basin'), 0, 0, -60)
    # lamps on both sides of the walks, garlands of small lanterns between them
    c3, c1 = candelabrum(4), candelabrum(1)
    Z = [-17, -30, -43, -78, -92, -106, -120, -134, -150, -166, -182, -200, -220, -242, -266, -292, -320, -350, -382, -416, -450, -486, -524, -562, -600, -640]
    for s in (-1, 1):
        for z in Z:
            put(c3, s * 19.5, 0, z, .4)
        for z in (-24, -66, -100, -138, -180, -258, -330):
            put(c1, s * 31.5, 0, z)
            put(c1, s * 66, 0, z)
    a = np.arange(8) / 8 * TAU + .39
    for q in a:
        put(c1, 17.5 * math.cos(q), 0, -60 + 17.5 * math.sin(q))
    G, H = [], []
    for s in (-1, 1):
        for z0, z1 in zip(Z[:-1], Z[1:]):
            if abs(z1 - z0) < 34:
                t = np.linspace(.06, .94, 11)
                G.append(np.stack([0 * t + s * 19.5, 3.7 - 1.25 * 4 * t * (1 - t), z0 + (z1 - z0) * t], 1))
                H.append(np.tile([[4.6, 3.0, 1.3], [4.4, .7, .35], [1.0, 1.9, 4.2], [4.6, 3.4, 2.4]], (3, 1))[:11])
                put(mesh('string', [(*tube(np.stack([0 * t + s * 19.5, 3.84 - 1.25 * 4 * t * (1 - t), z0 + (z1 - z0) * t], 1), .012, 4), M['black'])]), 0, 0, 0)
    G, H = np.concatenate(G), np.concatenate(H)
    M['lampion'] = W.lamp('lampion', None, (.5, .35, .2))
    V, F = copies(*BALL, G, .105)
    put(mesh('lampions', [(V, F, M['lampion'], {'col': np.repeat(H, len(BALL[0]), 0)})]), 0, 0, 0)
    # trees
    L = [W.tree(f't{i}', 20 + i, M, M[f'leaf{i % 2}'], 4.6, 4.4, .82, 1.5) for i in range(3)]
    far = [W.tree(f'u{i}', 40 + i, M, M[f'leaf{i % 2}'], 4.0, 3.6, .85, .8) for i in range(2)]
    for s in (-1, 1):
        for i, (x, z, k) in enumerate(((27, -4, 1.5), (39, -13, 1.6), (52, -20, 1.45), (30, 12, 1.6), (46, 4, 1.6), (62, -6, 1.7), (40, 24, 1.6), (70, -30, 1.4), (80, -14, 1.7), (76, 18, 1.8), (56, 34, 1.8))):
            put(L[(i + (s > 0)) % 3], s * x, 0, z, i * 1.7 + s, k)
        Q = np.stack([s * r.uniform(88, 150, 60), 0 * r.random(60), r.uniform(-34, 100, 60)], 1)       # a belt of trees behind the terrace
        for j in (0, 1):
            many(far[j], Q[j::2], r.random(30) * 6, r.uniform(1.2, 1.9, 30))
        P = np.array([(s * (24.5 + r.normal(0, .3)), 0, z) for z in np.arange(-140, -690, -11.0)] + [(s * (71 + r.normal(0, .5)), 0, z) for z in np.arange(-44, -690, -13.0)])
        for j in (0, 1):
            many(far[j], P[j::2], r.random(len(P[j::2])) * 6, r.uniform(.95, 1.2, len(P[j::2])))
    k = Kit(M)                                                       # box trees cut to cones and balls
    for s in (-1, 1):
        for z in (-29.5, -56.5, -73.5, -100, -130.5, -147, -190, -248):
            for x in (35.5, 60.5):
                k.shape('box', *copies(*spun([(.85, 0), (.95, .3), (.62, 1.4), (.30, 2.3), (.03, 2.9)], 14), [(s * x, .1, z)]))
        for z in (-87.5, -120, -160, -204, -248):
            k.shape('box', *copies(*spun([(.1, 0), (.8, .25), (1.05, .9), (.8, 1.55), (.1, 1.85)], 14), [(s * 12.5, .1, z)]))
    put(k.mesh('topiary'), 0, 0, 0)
    for s in (-1, 1):                                                # statues on their pedestals
        for i, z in enumerate((-36, -50, -92, -114, -164, -218)):
            k = Kit(M)
            k.add('stone', (-.75, .75, 0, .4, -.75, .75), (-.55, .55, .4, 1.9, -.55, .55), (-.7, .7, 1.9, 2.1, -.7, .7))
            V, F = folk.hero(('standing', 'striding', 'sitting')[i % 3], i + 10 * (s > 0))
            k.shape('gold' if i % 2 else 'white', V * 2.4 + [0, 2.1, 0], F)
            put(k.mesh('statue'), s * 29.5, 0, z, -s * 1.2)
    put(bandstand(), -47, 0, -43, .2, 1.25)
    put(carousel(), 48, 0, -44, .1, 1.35)
    # people: along the walks, round the basin, before the bandstand and the carousel
    P, T = [], []

    def crowd(n, x0, x1, z0, z1, way=None):
        x, z = r.uniform(x0, x1, n), r.uniform(z0, z1, n)
        P.append(np.stack([x, 0 * x + .02, z], 1))
        T.append(r.choice([0, math.pi], n) + r.normal(0, .4, n) if way is None else way(x, z) + r.normal(0, .35, n))
    for s in (-1, 1):
        crowd(34, *sorted((s * 20.5, s * 30.5)), -58, -10)
        crowd(60, *sorted((s * 15.5, s * 30.5)), -160, -76)
        crowd(60, *sorted((s * 15.5, s * 31)), -390, -160)
        crowd(40, *sorted((s * 15.5, s * 31)), -650, -390)
        crowd(34, *sorted((s * 64, s * 90)), -190, -50)
    crowd(20, -16, 16, -36, -12)
    q = r.random(46) * TAU
    d = r.uniform(12.6, 16.5, 46)
    P.append(np.stack([d * np.cos(q), 0 * q + .02, -60 + d * np.sin(q)], 1))
    T.append(np.arctan2(-np.cos(q), -np.sin(q)) + r.normal(0, .5, 46))
    for cx, cz, lo, hi, n in ((-47, -43, 7.5, 12, 34), (48, -44, 9.5, 13, 34)):
        q, d = r.random(n) * TAU, r.uniform(lo, hi, n)
        P.append(np.stack([cx + d * np.cos(q), 0 * q + .02, cz + d * np.sin(q)], 1))
        T.append(np.arctan2(-np.cos(q), -np.sin(q)) + r.normal(0, .4, n))
    person(np.concatenate(P), np.concatenate(T), 4)


def build(art):
    stuffs(art)
    tower()
    for s in (-1, 1):
        palace(s)
    garden(art)


def main(out, sky, samples, scale, layers, art):
    W.begin('paris', EYE, SUN, haze=(2600 * U, (.30, .30, .46), (1.05, .60, .42)))
    build(art)
    W.light(np.load(os.path.join(sky, 'sky.npy')) * 2.6, 1.1, (1.25, .62, .40), .12, 8.0)
    os.makedirs(out, exist_ok=True)
    for l in layers:
        W.render(out, l, samples, scale)


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], int(a[2]), float(a[3]), a[4].split(','), a[5])
