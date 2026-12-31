"""Athens from the Painted Stoa, about 440 BC, rendered once by Blender and hung behind the hall in layers (../../vista.py):
    far.py OUT SKY [samples] [scale] [layers]      SKY: skies.py's folder
    land   the ground, the rock with its temples, the city below it, hills and sea; drawn on the ground and on the sky's foot
    near   trees, houses and people on the market place, near enough to shift against what is behind them
One unit is about half a metre out there: beyond the terrace wall everything stands smaller and nearer than it would be."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
import sdf as S
import vista as W
from surfaces import ss
from folk import hero, figure
from vista import look, BIG, FINE, material, mesh, put, slabs, tube, heap, spun, shaft, f32, TAU, cypress

EYE, G0 = (0.0, 5.5, 12.0), -26.0                       # G0: the market place, level
AZ, EL = math.radians(100), math.radians(36)
SUN = (math.sin(AZ) * math.cos(EL), math.sin(EL), -math.cos(AZ) * math.cos(EL))
RND = np.random.default_rng(12)
ROCK = (22.0, -700.0)                                   # the middle of the rock


def at(az, d):
    a = math.radians(az)
    return EYE[0] + math.sin(a) * d, EYE[2] - math.cos(a) * d


def hill(x, z, cx, cz, rx, rz, h, sharp=1.0):
    e = np.hypot((x - cx) / rx, (z - cz) / rz)
    return h * np.maximum(0, 1 - ss(0, 1, e)) ** sharp


def land(x, z):
    x, z = np.asarray(x, float), np.asarray(z, float)
    d = np.hypot(x - EYE[0], z - EYE[2])
    n, m = look(BIG, x, z, 700), look(FINE, x, z, 210)
    e = np.hypot((x - ROCK[0]) / 330, (z - ROCK[1] - 40) / 290)
    h = G0 + .10 * m
    h = h + (n * 5 + m * 1.2) * ss(330, 620, d)
    h = h + 62 * ss(1.02, .42, e) + 3.0 * m * ss(1.0, .7, e)                       # the slope below the rock
    h = h + hill(x, z, 250, -585, 130, 110, 40, .8) + hill(x, z, 236, -160, 120, 90, 15, .7)       # the Hill of Ares; the low hill of Hephaistos
    return h


def noise3(p, s):
    """three folds of soft noise, for broken rock"""
    return look(FINE, p[:, 0] + p[:, 1] * .37, p[:, 2] + p[:, 1] * .81, s)


# ---- the temple ---------------------------------------------------------------------------------------------------

def temple(M, name, nf, ns, axial, hc, d0, d1, gable, inner=True, roofed=1.0, flutes=20):
    """a Doric temple in metres, its front (nf columns) toward +z, ns columns a side. roofed: how much has its tiles yet"""
    W_, L_ = (nf - 1) * axial, (ns - 1) * axial
    parts, cols = [], []
    e = d0 * .56                                                                   # from a column's middle to the top step's edge
    P = []
    for i in range(3):
        k = e + (2 - i) * .72 + .1
        P.append((-W_ / 2 - k, W_ / 2 + k, i * .55, (i + 1) * .55, -L_ - k, k))
    V, F, U = slabs(P)
    parts.append((V, F, M['marble'], {'uv': U}))
    y0 = 1.65
    cap = .86 * hc / 10.43
    sh = shaft(d0 / 2, d1 / 2, hc - cap, 60 if flutes else 20, flutes)
    ech = spun([(d1 / 2 * .98, 0), (d1 / 2 * 1.03, .03), (d1 * .62, cap * .28), (d1 * .67, cap * .5), (d1 * .66, cap * .54)], 24)
    ring = spun([(d1 / 2 * .99, -.16 * cap), (d1 / 2 * 1.03, -.12 * cap), (d1 / 2 * 1.03, -.02 * cap), (d1 / 2, 0)], 24)
    where = [(-W_ / 2 + i * axial, 0) for i in range(nf)] + [(-W_ / 2 + i * axial, -L_) for i in range(nf)] + [(s * W_ / 2, -i * axial) for s in (-1, 1) for i in range(1, ns - 1)]
    if inner:
        n2 = nf - 2
        where += [(-W_ / 2 + (i + 1) * axial, -axial * 1.35) for i in range(n2)]
    abaci = []
    for x, z in where:
        cols.append((sh[0] + [x, y0, z], sh[1]))
        cols.append((ech[0] + [x, y0 + hc - cap, z], ech[1]))
        abaci.append((x - d1 * .69, x + d1 * .69, y0 + hc - cap * .46, y0 + hc, z - d1 * .69, z + d1 * .69))
    parts.append((*heap(cols), M['marble'], {'smooth': True}))
    parts.append((*heap([(ring[0] + [x, y0 + hc - cap, z], ring[1]) for x, z in where]), M['red'], {'smooth': True}))
    V, F, U = slabs(abaci)
    parts.append((V, F, M['marble'], {'uv': U}))
    # architrave, band, frieze with its three-grooved blocks, cornice
    y1, a = y0 + hc, d1 * .52
    ha = hc * .130
    frame = lambda y, h, k, m, t=1.0: parts.append((*(lambda s: (s[0], s[1], m, {'uv': s[2]}))(slabs([(-W_ / 2 - k, W_ / 2 + k, y, y + h, k - 2 * t, k), (-W_ / 2 - k, W_ / 2 + k, y, y + h, -L_ - k, -L_ - k + 2 * t), (-W_ / 2 - k, -W_ / 2 - k + 2 * t, y, y + h, -L_, 0), (W_ / 2 + k - 2 * t, W_ / 2 + k, y, y + h, -L_, 0)])),))
    frame(y1, ha, a, M['marble'])
    frame(y1 + ha, .12, a + .08, M['red'])
    y2 = y1 + ha + .12
    frame(y2, ha, a - .06, M['ground'])
    tri, met = [], []
    for i in range((nf - 1) * 2 + 1):
        x = -W_ / 2 + i * axial / 2
        for z, q in ((a, 1), (-L_ - a, -1)):
            for k in (-1, 0, 1):
                tri.append((x + k * .29 - .115, x + k * .29 + .115, y2, y2 + ha, *sorted((z - q * .16, z + q * .06))))
            tri.append((x - .42, x + .42, y2 + ha - .13, y2 + ha, *sorted((z - q * .16, z + q * .09))))
    for i in range((ns - 1) * 2 + 1):
        z = -i * axial / 2
        for x, q in ((W_ / 2 + a, 1), (-W_ / 2 - a, -1)):
            for k in (-1, 0, 1):
                tri.append((*sorted((x - q * .16, x + q * .06)), y2, y2 + ha, z + k * .29 - .115, z + k * .29 + .115))
            tri.append((*sorted((x - q * .16, x + q * .09)), y2 + ha - .13, y2 + ha, z - .42, z + .42))
    parts.append((*slabs(tri)[:2], M['blue']))
    # what is carved between them: pairs of fighters, small
    A, B = hero('striding', 1), hero('standing', 2)
    fig = []
    for i in range((nf - 1) * 2):
        x = -W_ / 2 + (i + .5) * axial / 2
        for s, (v, f) in ((-1, A), (1, B)):
            v = v * [s * ha * .84, ha * .84, ha * .5]
            fig.append((v + [x + s * .30, y2 + .02, a - .05], f if s > 0 else f[:, ::-1]))
    for i in range((ns - 1) * 2):
        z = -(i + .5) * axial / 2
        for s, (v, f) in ((-1, A), (1, B)):
            v = v * [s * ha * .84, ha * .84, ha * .5]
            w = np.stack([-W_ / 2 - a + .05 - v[:, 2], v[:, 1], v[:, 0]], 1)
            fig.append((w + [0, y2 + .02, z + s * .30], f if s > 0 else f[:, ::-1]))
    y3 = y2 + ha
    mut = [(x - .42, x + .42, y3, y3 + .10, *sorted((z, z + q * .85))) for x in np.arange(-W_ / 2, W_ / 2 + .1, axial / 4) for z, q in ((a, 1), (-L_ - a, -1))]
    mut += [(*sorted((x, x + q * .85)), y3, y3 + .10, z - .42, z + .42) for z in np.arange(0, -L_ - .1, -axial / 4) for x, q in ((W_ / 2 + a, 1), (-W_ / 2 - a, -1))]
    parts.append((*slabs(mut)[:2], M['blue']))
    frame(y3 + .10, .52, a + .95, M['marble'], 1.6)
    y4, hw = y3 + .62, W_ / 2 + a + .95
    # gables, their figures, the roof
    rake = gable / hw
    for z, q in ((a + .02, 1), (-L_ - a - .02, -1)):
        V = np.array([(-hw + .6, y4, z), (hw - .6, y4, z), (0, y4 + (hw - .6) * rake, z)], f32)
        parts.append((V, np.array([(0, 1, 2)] if q > 0 else [(1, 0, 2)]), M['deep']))
        for s in (-1, 1):
            t = .62
            P = np.array([(s * hw, y4 - .05, z - q * .8), (s * hw, y4 - .05, z + q * .97), (0, y4 + gable - .05, z + q * .97), (0, y4 + gable - .05, z - q * .8)])
            Q = P + [0, t, 0]
            V = np.concatenate([P, Q])
            Fs = [(0, 1, 2, 3), (7, 6, 5, 4), (1, 5, 6, 2), (3, 7, 4, 0), (0, 4, 5, 1)]
            parts.append((V, np.array(Fs if (s > 0) == (q > 0) else [f_[::-1] for f_ in Fs]), M['marble']))
            Vb = np.concatenate([P[1:3] + [0, .16, q * .02], P[1:3] + [0, .40, q * .02]])
            parts.append((Vb, np.array([(0, 1, 3, 2)]), M['gilt']))
    kinds = ['lying', 'sitting', 'sitting', 'standing', 'striding', 'standing', 'striding', 'standing', 'standing', 'sitting', 'sitting', 'lying']
    n = len(kinds)
    for i, k in enumerate(kinds):
        x = (i - (n - 1) / 2) / (n / 2) * (hw - 2.6)
        room = (gable - abs(x) * rake) * .93
        v, f = hero(k, 20 + i)
        size = max(.8, min(room / {'lying': .82, 'sitting': .97, 'standing': 1.02, 'striding': 1.06}[k], gable * .96))
        s = -1 if x < 0 else 1
        fig.append((v * [s * size, size, size] + [x, y4 + .02, a + .42], f if s > 0 else f[:, ::-1]))
    parts.append((*heap(fig), M['figure'], {'smooth': True}))
    # tiles: long ridges down the slope
    zb, zf = -L_ - a - .9, a + .9
    zb = zf - (zf - zb) * roofed
    n = int((zf - zb) / .62)
    for s in (-1, 1):
        zs = np.linspace(zf, zb, n * 4 + 1)
        up = np.tile([0, .16, .16, 0], n + 1)[:len(zs)]
        X = np.array([hw + .06, 0.0])
        V = np.stack([np.repeat(s * X, len(zs)), np.concatenate([y4 + .52 + up, y4 + gable + .56 + up]), np.tile(zs, 2)], 1)
        i = np.arange(len(zs) - 1)
        F = np.stack([i, i + 1, i + 1 + len(zs), i + len(zs)], 1)
        parts.append((V, F if s > 0 else F[:, ::-1], M['tile']))
    if roofed < 1:                                                                 # bare rafters where the tiles are still to come
        ze = -L_ - a - .9
        raf = [np.array([(s * hw, y4 + .3, z), (0, y4 + gable + .35, z)]) for s in (-1, 1) for z in np.arange(zb - .6, ze, -1.5)]
        parts.append((*heap([tube(np.linspace(q[0], q[1], 3), .16, 4) for q in raf]), M['wood']))
        parts.append((*heap([tube([(s * hw * k, y4 + .42 + gable * (1 - k), zb), (s * hw * k, y4 + .42 + gable * (1 - k), ze)], .10, 4) for s in (-1, 1) for k in (.02, .25, .5, .75, .97)]), M['wood']))
    # palmettes on the gable's points
    fan = [tube([(0, 0, 0), (math.sin(b) * .5, math.cos(b) * .6, 0), (math.sin(b) * 1.0, math.cos(b) * 1.2 - abs(b) * .2, 0)], [.10, .16, .05], 5) for b in np.linspace(-1.35, 1.35, 9)]
    v, f = heap(fan)
    for x, y, k in ((0, y4 + gable + .5, 1.5), (-hw, y4 + .5, 1.0), (hw, y4 + .5, 1.0)):
        parts.append((v * [k, k, k] + [x, y, a + .6], f, M['gilt'], {'smooth': True}))
    # the walls inside, with the painted frieze under the ceiling and the great door
    wx, wz0, wz1 = W_ / 2 - axial * .92, -axial * 2.1, -L_ + axial * 1.6
    V, F, U = slabs([(-wx, wx, y0, y2 + ha * .2, wz1, wz0)])
    parts.append((V, F, M['wall'], {'uv': U}))
    V, F, U = slabs([(-wx - .06, wx + .06, y1 + ha * .1, y1 + ha * .95, wz1 - .06, wz0 + .06)])
    parts.append((V, F, M['blue']))
    V, F, U = slabs([(-2.4, 2.4, y0, y0 + hc * .92, wz0 - .3, wz0 + .08)], .02)
    parts.append((V, F, M['bronze']))
    parts.append((*slabs([(-W_ / 2, W_ / 2, y3, y3 + .3, -L_, 0)])[:2], M['wall']))
    return mesh(name, parts), dict(w=W_, l=L_, top=y4 + gable, eaves=y4, hw=hw, y0=y0, a=a)


# ---- smaller things ------------------------------------------------------------------------------------------------

def house(M, w, d, h, rng, hip=False, porch=False):
    """whitewashed walls on a stone foot, a tiled roof, small shuttered windows; metres, its door toward +z"""
    V, F, U = slabs([(-w / 2, w / 2, 0, h, -d / 2, d / 2)], .006)
    wall = M['white'] if rng.random() < .66 else M['mud']
    parts = [(V, F, wall, {'uv': U})]
    V, F, U = slabs([(-w / 2 - .08, w / 2 + .08, -1.6, .7, -d / 2 - .08, d / 2 + .08)])
    parts.append((V, F, M['stone'], {'uv': U}))
    o, r = .55, h + min(w, d) * .5 * .46
    n = int((w + 2 * o) / .34)
    if hip:
        i0 = w / 2 - d / 2 * .8
        P = np.array([(-w / 2 - o, h, d / 2 + o), (w / 2 + o, h, d / 2 + o), (w / 2 + o, h, -d / 2 - o), (-w / 2 - o, h, -d / 2 - o), (-max(i0, .1), r, 0), (max(i0, .1), r, 0)])
        parts.append((P, np.array([(0, 1, 5, 4), (2, 3, 4, 5)]), M['roof'], {'uv': [(0, 0), (w, 0), (w - 1, 3), (1, 3)] * 2}))
        parts.append((P, np.array([(1, 2, 5), (3, 0, 4)]), M['roof'], {'uv': [(0, 0), (d, 0), (d / 2, 3)] * 2}))
    else:
        for s in (-1, 1):
            xs = np.linspace(-w / 2 - o, w / 2 + o, n * 4 + 1)
            up = np.tile([0, .13, .13, 0], n + 1)[:len(xs)]
            V = np.stack([np.tile(xs, 2), np.concatenate([h - .12 + up, r + up]), np.repeat([s * (d / 2 + o), 0], len(xs))], 1)
            i = np.arange(len(xs) - 1)
            F = np.stack([i, i + 1, i + 1 + len(xs), i + len(xs)], 1)
            parts.append((V, F if s > 0 else F[:, ::-1], M['roof']))
        G = np.array([(-w / 2, h - .02, d / 2), (-w / 2, h - .02, -d / 2), (-w / 2, r - .12, 0), (w / 2, h - .02, -d / 2), (w / 2, h - .02, d / 2), (w / 2, r - .12, 0)])
        parts.append((G, np.array([(1, 0, 2), (4, 3, 5)]), wall))
    holes, wood = [], []
    for z, q in ((d / 2, 1), (-d / 2, -1)):
        for i in range(max(1, int(w / 2.4))):
            x = -w / 2 + (i + .5) * w / max(1, int(w / 2.4))
            for y in ((h * .62,) if h < 4.2 else (h * .30, h * .76)):
                holes.append((x - .33, x + .33, y - .42, y + .42, *sorted((z - q * .2, z + q * .03))))
                for s in (-1, 1):
                    wood.append((x + s * .52 - .17, x + s * .52 + .17, y - .46, y + .46, *sorted((z, z + q * .09))))
    x = rng.uniform(-.2, .2) * w
    wood.append((x - .6, x + .6, 0, 2.2, d / 2 - .1, d / 2 + .06))
    parts += [(*slabs(holes)[:2], M['dark']), (*slabs(wood)[:2], M['shutter'] if rng.random() < .6 else M['wood'])]
    if porch:
        parts.append((*slabs([(-w / 2, w / 2, 2.5, 2.7, d / 2, d / 2 + 2.2)])[:2], M['wood']))
        parts.append((*heap([tube([(x, 0, d / 2 + 2.0), (x, 2.5, d / 2 + 2.0)], .10, 6) for x in np.linspace(-w / 2 + .2, w / 2 - .2, 4)]), M['wood']))
    return mesh('house', parts)


def guardian():
    """the bronze Athena before the temples: helmet, spear, shield and long robe; one unit high to her crest"""
    def f(p):
        a = np.arctan2(p[:, 2], p[:, 0])
        d = S.bar(p, (0, .02, 0), (0, .46, 0), .125, .085) + .006 * np.sin(a * 16)
        d = S.smin(d, S.bar(p, (0, .46, 0), (0, .70, 0), .085, .095), .04)
        d = S.smin(d, S.bar(p, (-.11, .70, 0), (.11, .70, 0), .045), .03)
        d = S.smin(d, S.bar(p, (0, .72, 0), (0, .80, .005), .035), .02)
        d = np.minimum(d, S.egg(p, (0, .845, .008), (.050, .062, .058)))
        d = np.minimum(d, S.smax(S.egg(p, (0, .865, -.004), (.062, .062, .072)), .838 - p[:, 1] - (p[:, 2] < 0) * .04, .01))
        d = np.minimum(d, np.maximum(np.abs(np.hypot(p[:, 1] - .86, p[:, 2] + .01) - .105) - .022, np.maximum(np.abs(p[:, 0]) - .010, np.minimum(.02 - p[:, 1] + .85, p[:, 2] + .02))))
        d = S.smin(d, S.bar(p, (.13, .70, 0), (.24, .55, .06), .036, .028), .02)
        d = S.smin(d, S.bar(p, (.24, .55, .06), (.23, .66, .15), .028, .022), .015)
        d = np.minimum(d, S.bar(p, (.23, .0, .16), (.23, 1.13, .15), .010))
        d = np.minimum(d, S.egg(p, (.23, 1.16, .15), (.020, .050, .010)))
        d = S.smin(d, S.bar(p, (-.13, .70, 0), (-.20, .50, .06), .036, .028), .02)
        q = p - np.array((-.21, .26, .10))
        s = np.maximum(np.hypot(q[:, 1], q[:, 2]) - .215, np.abs(q[:, 0] + .10 * (q[:, 1] ** 2 + q[:, 2] ** 2) * 4) - .010)
        return np.minimum(d, s)
    V, F, N = S.mesh(f, (-.45, -.02, -.3), (.45, 1.25, .45), .012)
    return V, F


def build():
    M = {
        'marble': material('marble', (.70, .645, .55), .55, noise=.045, scale=.35, courses=(1.2, 3.4)),
        'wall': material('wall', (.60, .54, .45), .7, noise=.05, scale=.3, courses=(.9, 2.6)),
        'figure': material('figure', (.72, .67, .58), .55, noise=.05, scale=1.2),
        'red': material('red', (.36, .055, .032), .6), 'blue': material('blue', (.030, .085, .26), .6),
        'ground': material('ground', (.40, .075, .045), .7), 'deep': material('deep', (.035, .085, .22), .7),
        'gilt': material('gilt', (.80, .50, .16), .35, 1), 'tile': material('tile', (.66, .60, .51), .6, noise=.05, scale=.6),
        'bronze': material('bronze', (.30, .17, .075), .42, 1, noise=.1, scale=.4), 'wood': material('wood', (.20, .11, .055), .8, noise=.12, scale=.9),
        'white': material('white', (.70, .645, .56), .9, noise=.07, scale=.25, vary=.10), 'mud': material('mud', (.56, .44, .31), .9, noise=.08, scale=.25, vary=.22),
        'stone': material('stone', (.44, .385, .31), .9, noise=.09, scale=.3, courses=(.7, 1.6)), 'roof': material('roof', (.41, .185, .105), .85, noise=.16, scale=.30, vary=.26),
        'dark': material('dark', (.03, .022, .018), .9), 'shutter': material('shutter', (.10, .16, .22), .8, noise=.1), 'bark': material('bark', (.17, .125, .085), .9, noise=.12, scale=.8),
        'rock': material('rock', None, .92, noise=.12, scale=.055, bump=1.1), 'earth': material('earth', None, .95, noise=.07, scale=.10, bump=.12), 'hill': material('hill', None, .95, noise=.05, scale=.012),
        'sea': material('sea', (.045, .15, .27), .35), 'cypress': material('cypress', None, .8, thin=.12), 'core': material('core', (.018, .030, .012), .95),
        'skin': material('skin', None, .8), 'cloth': material('cloth', None, .85, thin=.3), 'clay': material('clay', (.50, .22, .10), .8, noise=.08),
    }
    leafy = lambda n, c: material(n, None, .7, thin=.30) if c is None else material(n, c, .7, noise=.18, scale=.35, thin=.30)
    M['straw'], M['herb'] = material('straw', (.50, .40, .215), .9, thin=.3, vary=.2), material('herb', (.23, .245, .095), .9, thin=.3, vary=.2)
    M['olive'], M['plane'], M['bush'] = leafy('olive', (.20, .235, .125)), leafy('plane', (.12, .20, .042)), leafy('bush', (.13, .17, .055))

    # ---- the ground: a fan of rings round the eye, fine in front
    def fan(d, az):
        A, D = np.meshgrid(np.radians(az), d)
        X, Z = EYE[0] + np.sin(A) * D, EYE[2] - np.cos(A) * D
        n, m = len(az), len(d)
        i = (np.arange(m - 1)[:, None] * n + np.arange(n - 1)[None]).reshape(-1)
        return X, Z, np.stack([i, i + 1, i + n + 1, i + n], 1)
    X, Z, F = fan(np.concatenate([np.geomspace(40, 560, 300), np.geomspace(566, 1500, 160)]), np.linspace(-88, 88, 900))
    Y = land(X, Z)
    n, m, k = look(BIG, X, Z, 300), look(FINE, X, Z, 120), look(FINE, X, Z, 31)
    dry, grass, pale = np.array((.47, .375, .255)), np.array((.215, .215, .085)), np.array((.60, .52, .405))
    far = ss(210, 420, np.hypot(X, Z - 12))
    g = ss(.1, 1.3, n * .55 + m * .55 + .25 + .7 * far)
    c = dry * (1 - g[..., None]) + grass * g[..., None]
    road = path(X, Z)
    c = c * (1 - road[..., None]) + pale * road[..., None]
    c = c * (1 + .10 * k + .05 * m)[..., None]
    put(mesh('ground', [(np.stack([X, Y, Z], -1).reshape(-1, 3), F, M['earth'], {'col': c.reshape(-1, 3), 'smooth': True})]), layer='land')

    # ---- the rock: a wall of cliffs round a level top, with a wall of masonry on its edge
    th = np.linspace(0, TAU, 1500, endpoint=False)
    outline = lambda a: (1 + .055 * np.sin(a * 5 + 1) + .035 * np.sin(a * 11 + 2.2) + .020 * np.sin(a * 23 + .7) + .012 * np.sin(a * 47))
    rx, rz, top = 236.0, 124.0, 86.0
    ts = np.linspace(0, 1, 150)
    A, T = np.meshgrid(th, ts)
    lean = 1 + .13 * (1 - T) ** 1.5
    R = outline(A) * lean
    X, Z = ROCK[0] + np.cos(A) * rx * R, ROCK[1] + np.sin(A) * rz * R
    foot = 24 + 10 * np.sin(A * 3 + .5) + 6 * np.sin(A * 7)
    Y = foot + (top - foot) * T
    p = np.stack([X, Y, Z], -1).reshape(-1, 3)
    way = A * 175                                                                  # along the cliff's foot
    seen = lambda a, sx, sy, size, o=0: look(a, way * sx + o, Y * sy + o * .7, size)
    split = np.abs(seen(FINE, 1, .16, 150, 40))                                    # cracks run down between the buttresses
    ledges = seen(FINE, .25, 1, 60, 9) * .9 + seen(FINE, .8, 1, 26, 70) * .5
    crag = seen(BIG, 1, .22, 330) * 9 + split * 8 + np.abs(seen(FINE, 1, .40, 62, 15)) * 4.2 + ledges * 2.4 + np.abs(seen(FINE, 1, .8, 30, 3)) * 1.9 + seen(FINE, 1, 1, 13, 55) * .6
    crag = (crag - 7) * np.minimum(1, (1 - T) * 9) * (.35 + .65 * np.minimum(1, T * 6))
    ca, sa = np.cos(A), np.sin(A)
    X, Z = X + ca * crag, Z + sa * crag
    n_ = len(th)
    i = (np.arange(len(ts) - 1)[:, None] * n_ + np.arange(n_)[None]).reshape(-1)
    j = (np.arange(len(ts) - 1)[:, None] * n_ + (np.arange(n_)[None] + 1) % n_).reshape(-1)
    q = np.stack([X, Y, Z], -1).reshape(-1, 3)
    grey, ochre, rust, scrub = np.array((.56, .515, .435)), np.array((.56, .41, .245)), np.array((.45, .27, .155)), np.array((.17, .185, .075))
    a1, a2, a3 = (noise3(p * [1, .45, 1] + s, w) for s, w in ((5, 150), (50, 60), (90, 26)))
    c = grey + (ochre - grey) * ss(-.2, 1.4, a1)[:, None]
    c = c + (rust - c) * (ss(.5, 1.7, a2) * .6)[:, None]
    c = c * (1 + .08 * a3)[:, None] * (1 - .30 * ss(.30, .0, split.reshape(-1)))[:, None]
    ledge = ss(.55, 1.5, noise3(p * [1, 3.2, 1] + 13, 60)) * ss(.95, .55, T.reshape(-1)) + ss(.22, .02, T.reshape(-1))
    c = c + (scrub - c) * np.clip(ledge, 0, 1)[:, None] * .85
    put(mesh('rock', [(q, np.stack([i, i + n_, j + n_, j], 1), M['rock'], {'col': c, 'smooth': True})]), layer='land')
    r_ = np.linspace(0, 1, 30)
    A, Q = np.meshgrid(th[::5], r_)
    X, Z = ROCK[0] + np.cos(A) * rx * Q * outline(A), ROCK[1] + np.sin(A) * rz * Q * outline(A)
    m_ = A.shape[1]
    i = (np.arange(len(r_) - 1)[:, None] * m_ + np.arange(m_)[None]).reshape(-1)
    j = (np.arange(len(r_) - 1)[:, None] * m_ + (np.arange(m_)[None] + 1) % m_).reshape(-1)
    put(mesh('plateau', [(np.stack([X, 0 * X + top - .5, Z], -1).reshape(-1, 3), np.stack([i, i + m_, j + m_, j], 1)[:, ::-1], M['earth'], {'col': (.55, .48, .38)})]), layer='land')
    # masonry on the edge, higher and lower
    V, F, U = [], [], []
    a = th[::3]
    hx = lambda a: 8.5 + 2.0 * np.sin(a * 4) + 1.2 * np.sign(np.sin(a * 13))
    px, pz = ROCK[0] + np.cos(a) * rx * outline(a) * .998, ROCK[1] + np.sin(a) * rz * outline(a) * .998
    s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(px), np.diff(pz)))])
    ho = hx(a)
    ix, iz = ROCK[0] + (px - ROCK[0]) * .985, ROCK[1] + (pz - ROCK[1]) * .985
    N_ = len(a)
    V = np.concatenate([np.stack([px, 0 * px + top - 6, pz], 1), np.stack([px, top + ho, pz], 1), np.stack([ix, top + ho, iz], 1), np.stack([ix, 0 * px + top - 2, iz], 1)])
    i = np.arange(N_)
    j = (i + 1) % N_
    F = np.concatenate([np.stack([i + N_ * k, i + N_ * (k + 1), j + N_ * (k + 1), j + N_ * k], 1) for k in range(3)])
    su = np.append(s, s[-1] + 1)
    uv = []
    for k, (y0, y1) in enumerate(((0, 1), (1, 1.2), (1.2, 0))):
        h0, h1 = {0: 0 * ho, 1: ho + 6, 1.2: ho + 8}[y0], {1: ho + 6, 1.2: ho + 8, 0: 0 * ho}[y1]
        uv.append(np.stack([np.stack([su[i], h0], 1), np.stack([su[i], h1], 1), np.stack([su[i + 1], h1[j]], 1), np.stack([su[i + 1], h0[j]], 1)], 1).reshape(-1, 2))
    M['ram'] = material('ram', (.56, .485, .375), .85, noise=.10, scale=.10, courses=(1.7, 4.2))
    put(mesh('walls', [(V, F, M['ram'], {'uv': np.concatenate(uv)})]), layer='land')

    # ---- the Parthenon, its last tiles still to come, with a scaffold and a crane at the far end of its long side
    K = 3.95
    great, g = temple(M, 'parthenon', 8, 17, 4.29, 10.43, 1.905, 1.481, 4.2, roofed=.62)
    turn, gx, gz = math.radians(43), 6.0, -664.0
    lift = 9.0                                                                     # it stands on the highest part of the rock
    put(great, (gx, top + lift, gz), turn, K, layer='land')
    plinth = slabs([(-g['w'] / 2 - 5, g['w'] / 2 + 5, -6, .05, -g['l'] - 5, 5)])
    put(mesh('plinth', [(plinth[0], plinth[1], M['wall'], {'uv': plinth[2]})]), (gx, top + lift, gz), turn, K, layer='land')
    poles = []
    x0 = -g['hw'] - .4
    for z in np.arange(-g['l'] * .56, -g['l'] - 4, -3.2):
        for x in (x0, x0 - 2.4):
            poles.append(tube([(x, 0, z), (x + .05, g['eaves'] + 2.6, z)], .10, 5))
    for y in np.arange(2.6, g['eaves'] + 2.0, 2.7):
        for x in (x0, x0 - 2.4):
            poles.append(tube([(x, y, -g['l'] * .56 + 1), (x, y, -g['l'] - 5)], .08, 4))
        for z in np.arange(-g['l'] * .56, -g['l'] - 4, -3.2):
            poles.append(tube([(x0 + .6, y, z), (x0 - 3.0, y, z)], .07, 4))
    for i_, z in enumerate(np.arange(-g['l'] * .56, -g['l'] - 1, -6.4)):
        poles.append(tube([(x0 - 2.45, .2, z), (x0 - 2.45, g['eaves'] * .9, z - 6.2)], .07, 4))
    planks = [(x0 - 2.6, x0 + .1, y + .08, y + .18, -g['l'] - 4.6, -g['l'] * .56 + .8) for y in np.arange(2.6, g['eaves'] + 2.0, 5.4)]
    # the crane: two legs, a wheel, ropes and a block of marble in the air
    cx, cz = x0 - 9, -g['l'] * .70
    legs = [tube([(cx - 2.6, 0, cz + 1), (cx + 5.4, 23.5, cz)], .26, 6), tube([(cx + 1.0, 0, cz - 4.4), (cx + 5.4, 23.5, cz)], .26, 6), tube([(cx - 1.0, 4.4, cz + .4), (cx + 1.8, 4.4, cz - 3.4)], .22, 6), tube([(cx - 14, 0, cz), (cx + 5.4, 23.5, cz)], .06, 4), tube([(cx + 5.4, 23.4, cz), (cx + 5.5, 15.6, cz)], .06, 4), tube([(cx + 5.4, 23.4, cz), (cx - .4, 4.4, cz - .5)], .05, 4)]
    a = np.linspace(0, TAU, 17)
    legs.append(tube(np.stack([cx + .4 + 1.9 * np.cos(a), 4.4 + 1.9 * np.sin(a), 0 * a + cz - 1.5], 1), .10, 5))
    block = slabs([(cx + 4.3, cx + 6.7, 13.9, 15.3, cz - .7, cz + .7)])
    put(mesh('scaffold', [(*heap(poles + legs), M['wood']), (*slabs(planks)[:2], M['wood']), (block[0], block[1], M['marble'], {'uv': block[2]})]), (gx, top + lift, gz), turn, K, layer='land')
    # blocks and drums waiting
    rng = np.random.default_rng(5)
    bl = []
    for _ in range(46):
        x, z = rng.uniform(-150, -70), rng.uniform(-640, -600)
        w, h, d_ = rng.uniform(2.5, 5), rng.uniform(1.8, 3.4), rng.uniform(2.5, 6)
        bl.append((x - w, x + w, top - .5, top + h * 1.6, z - d_, z + d_))
    v = slabs(bl)
    put(mesh('blocks', [(v[0], v[1], M['marble'], {'uv': v[2]})]), layer='land')

    # ---- the gateway at the head of the road, its wing, and the little temple of Victory on its bastion
    gate, q = temple(M, 'gate', 6, 6, 3.7, 8.8, 1.55, 1.22, 2.9, inner=False)
    wx, wz = 176.0, -642.0
    put(gate, (wx, top - 6, wz), math.radians(20), 3.1, layer='land')
    small, q2 = temple(M, 'nike', 4, 5, 1.75, 4.1, .62, .52, 1.25, inner=False)
    put(small, (226, top - 5, -628), math.radians(14), 3.5, layer='land')
    v = slabs([(204, 248, 40, top - 5, -660, -612), (128, 150, 60, top + 16, -668, -628), (150, 206, 42, top - 6, -676, -636)], .01)
    put(mesh('bastion', [(v[0], v[1], M['ram'], {'uv': v[2]})]), layer='land')
    steps = [(150, 204, 38 + i * 2.6, 38 + (i + 1) * 2.6, -640 - i * 1.0, -588 - i * 3.2) for i in range(16)]
    v = slabs(steps)
    put(mesh('stairs', [(v[0], v[1], M['wall'], {'uv': v[2]})]), layer='land')

    # ---- the bronze Athena, and lesser shrines to the left
    v, f = guardian()
    put(mesh('athena', [(v, f, M['bronze'], {'smooth': True}), (*slabs([(-.24, .24, -.14, .0, -.20, .24), (-.29, .29, -.20, -.14, -.25, .29)])[:2], M['marble'])]), (121, top + 10, -632), math.radians(24), 48, layer='land')
    shrine, q3 = temple(M, 'shrine', 4, 6, 2.4, 5.4, .95, .76, 1.7, inner=False)
    put(shrine, (-128, top - .5, -668), math.radians(62), 3.2, layer='land')
    put(shrine, (70, top - .5, -600), math.radians(-24), 1.8, layer='land')

    # ---- far hills all round, pale, and the sea to the right with its islands
    def ridge(az0, az1, d, h, seed, c, rough=1.0):
        r = np.random.default_rng(seed)
        az = np.linspace(az0, az1, 700)
        e = 0 * az
        for k in range(1, 9):
            e = e + np.sin(np.radians(az) * k * 4.3 * r.uniform(.8, 1.2) + r.random() * 6) / k ** 1.25 * rough
        ends = ss(0, 9, az - az0) * ss(0, 9, az1 - az)
        crest = h * ends * (1 + .22 * e)
        t = np.linspace(0, 1, 26)
        A, T = np.meshgrid(az, t)
        D = d + (T - 1) * d * .34
        x, z = EYE[0] + np.sin(np.radians(A)) * D, EYE[2] - np.cos(np.radians(A)) * D
        gul = np.abs(look(BIG, x * .9, z * .9, d * .5)) * np.sin(np.pi * T) * h * .10
        y = G0 - 4 + (crest[None] + 4) * T ** 1.35 - gul * ends[None]
        i = (np.arange(25)[:, None] * 700 + np.arange(699)[None]).reshape(-1)
        col = np.array(c) * (1 + .16 * look(FINE, x, z, d * .15) + .10 * look(BIG, x, z, d * .5))[..., None]
        put(mesh('ridge', [(np.stack([x, y, z], -1).reshape(-1, 3), np.stack([i, i + 1, i + 701, i + 700], 1), M['hill'], {'col': col.reshape(-1, 3), 'smooth': True})]), layer='land')
    ridge(-88, -4, 4600, 440, 3, (.20, .23, .12), 1.25)                                   # Hymettos
    ridge(-88, -38, 3000, 200, 8, (.19, .23, .10), 1.2)
    ridge(-30, 34, 5200, 250, 5, (.24, .23, .17))
    ridge(30, 58, 5400, 170, 11, (.26, .24, .19))                                  # the islands
    ridge(55, 88, 5000, 280, 14, (.25, .23, .18), 1.2)
    ridge(24, 44, 2100, 58, 21, (.25, .235, .13))
    a = np.radians(np.linspace(14, 88, 60))
    d = np.geomspace(1450, 5900, 20)
    X, Z = EYE[0] + np.sin(a)[None] * d[:, None], EYE[2] - np.cos(a)[None] * d[:, None]
    i = (np.arange(19)[:, None] * 60 + np.arange(59)[None]).reshape(-1)
    put(mesh('sea', [(np.stack([X, 0 * X + G0 + 1.5, Z], -1).reshape(-1, 3), np.stack([i, i + 1, i + 61, i + 60], 1), M['sea'])]), layer='land')

    # ---- the city: tiled houses up the slope and away on both sides
    rng = np.random.default_rng(21)
    homes = [house(M, w, d, h, rng, hip, porch) for w, d, h, hip, porch in ((9, 7, 5.6, 0, 0), (7, 6, 3.3, 0, 1), (11, 7, 5.8, 1, 0), (6.5, 6, 5.4, 0, 0), (12, 6.5, 3.4, 0, 1), (8, 8, 3.6, 1, 0), (9.5, 6, 6.0, 0, 0), (7.5, 7, 5.6, 1, 0))]
    trees = [W.tree('olive0', 3, M, M['olive'], 3.4, 1.9, .72), W.tree('olive1', 4, M, M['olive'], 2.8, 1.6, .8), W.tree('plane0', 5, M, M['plane'], 5.6, 4.2, .72), W.tree('plane1', 6, M, M['plane'], 4.8, 3.6, .8), W.tree('bush', 7, M, M['bush'], 1.7, .4, .8)]
    tall = [cypress('cyp%d' % i, 30 + i, M, h) for i, h in enumerate((13.0, 10.5, 15.0))]
    placed = []

    def free(x, z, r):
        return all((x - a) ** 2 + (z - b) ** 2 > (r + c) ** 2 for a, b, c in placed)
    n = 0
    for _ in range(16000):
        az = rng.uniform(-80, 80)
        d = 292 + 700 * rng.random() ** 1.5
        x, z = at(az, d)
        e = math.hypot((x - ROCK[0]) / 268, (z - ROCK[1]) / 156)
        if e < 1.0 or float(path(np.array([x]), np.array([z]))[0]) > .05 or (math.hypot(x - 236, z + 160) < 105) or (az > 26 and d > 520) or (abs(az) > 45 and rng.random() < .45):
            continue
        k = 1.75 + .85 * float(ss(280, 640, d))
        r = 5.0 * k
        if not free(x, z, r * .9):
            continue
        placed.append((x, z, r * .9))
        t = rng.choice([0, math.pi / 2, math.pi, -math.pi / 2]) + rng.normal(0, .16) + math.radians(az) * -.4
        put(homes[rng.integers(8)], (x, float(land(x, z)) - .4, z), t, k * rng.uniform(.88, 1.1), layer='land')
        n += 1
        if n > 900:
            break
    print('houses', n, flush=True)
    m_ = 0
    for _ in range(2600):
        az, d = rng.uniform(-84, 84), 300 + 1100 * rng.random() ** 1.6
        x, z = at(az, d)
        e = math.hypot((x - ROCK[0]) / 246, (z - ROCK[1]) / 134)
        if e < 1.0 or float(path(np.array([x]), np.array([z]))[0]) > .05 or not free(x, z, 4):
            continue
        k = 2.3 + .9 * float(ss(280, 640, d))
        if rng.random() < .22:
            put(tall[rng.integers(3)], (x, float(land(x, z)) - .5, z), rng.random() * TAU, k * rng.uniform(.7, 1.05), layer='land')
        else:
            put(trees[rng.choice(5, p=(.36, .28, .06, .05, .25))], (x, float(land(x, z)) - .5, z), rng.random() * TAU, k * rng.uniform(.75, 1.15), layer='land')
        m_ += 1
    # green on the rock and at its foot
    for _ in range(420):
        a = rng.uniform(.05, math.pi - .05)                                        # its near side
        k = rng.uniform(1.0, 1.20)
        x, z = ROCK[0] + math.cos(a) * rx * outline(a) * k * 1.02, ROCK[1] + math.sin(a) * rz * outline(a) * k * 1.06
        y = float(land(x, z))
        put(trees[rng.choice((0, 1, 4, 4))], (x, y - .5, z), rng.random() * TAU, rng.uniform(1.6, 2.9), layer='land')
    for x, z, k in ((-172, -640, 2.6), (-160, -646, 3.0), (-96, -606, 1.5), (56, -596, 1.6), (134, -610, 2.0), (-186, -660, 2.4), (92, -604, 1.4)):
        put(tall[0], (x, top - .5, z), x, k * .8, layer='land')
    for x, z in ((-145, -622), (-110, -600), (34, -590), (86, -596), (150, -604), (20, -588)):
        put(trees[1], (x, top - .5, z), x, 2.4, layer='land')

    # ---- the temple of Hephaistos on its low hill to the right
    hx, q = temple(M, 'hephaistos', 6, 13, 2.58, 5.71, 1.02, .79, 2.3)
    put(hx, (214, float(land(236, -170)) - .5, -146), math.radians(-52), 2.15, layer='near')
    near(M, trees, tall, homes)


def path(x, z):
    """the festival road: from the left of the market place, across it, up to the gate"""
    P = np.array([(-150, -74), (-70, -150), (18, -262), (96, -372), (150, -470), (176, -560), (178, -600)], float)
    x, z = np.asarray(x, float), np.asarray(z, float)
    d = np.full(x.shape, 1e9)
    for a, b in zip(P[:-1], P[1:]):
        v = b - a
        t = np.clip(((x - a[0]) * v[0] + (z - a[1]) * v[1]) / (v @ v), 0, 1)
        d = np.minimum(d, np.hypot(x - a[0] - t * v[0], z - a[1] - t * v[1]))
    return ss(11.5, 8.5, d + 1.0 * look(FINE, x, z, 60))


def near(M, trees, tall, homes):
    """the market place below the terrace: plane trees, altars, statues, stalls, people"""
    rng = np.random.default_rng(77)
    K = 2.1
    P = lambda me, az, d, t=0.0, k=1.0: put(me, (at(az, d)[0], G0 - .05, at(az, d)[1]), t, K * k, layer='near')
    for az, d, k in ((-44, 175, 1.0), (-37, 198, .9), (-30, 165, 1.05), (-24.5, 205, .85), (-19, 188, .95), (25, 176, 1.0), (31, 200, .92), (18.5, 214, .85), (-55, 190, 1.1), (-64, 176, 1.0), (-72, 200, 1.0), (62, 178, .9), (70, 190, 1.0), (-10.5, 236, .72), (12, 244, .72), (38, 182, .85)):
        P(trees[2 + int(rng.integers(2))], az, d, rng.random() * 6, k * 1.05)
    for az, d, k in ((-14.5, 172, .95), (15.6, 178, .9), (-50, 160, 1), (47, 168, .9), (-33.5, 224, 1.0), (22, 232, .9), (57, 200, 1.1), (-78, 180, 1.1), (76, 175, 1.1), (-16.4, 178, .8), (17.4, 184, .8)):
        P(tall[int(rng.integers(3))], az, d, rng.random() * 6, k * .78)
    for az, d, k in ((-27, 152, 1), (-40, 150, 1.1), (21, 158, 1), (28, 150, 1.1), (34, 158, 1), (-22, 160, .8), (43, 150, 1.0), (-58, 152, 1.1), (54, 156, 1.2), (66, 158, 1.1), (-68, 154, 1.1)):
        P(trees[int(rng.integers(2))], az, d, rng.random() * 6, k * .95)
    for _ in range(70):
        az = rng.uniform(-80, 80)
        if abs(az) > 11:
            P(trees[4], az, rng.uniform(140, 200), rng.random() * 6, rng.uniform(.6, 1.1))
    # dry grass and stones on the open ground, thicker toward the sides
    grass = [W.tuft('grass%d' % i, 50 + i, M['straw' if i % 2 else 'herb'], 70, .9, .55, .022) for i in range(4)]
    for _ in range(5200):
        az, d = rng.uniform(-80, 80), 84 * math.exp(rng.random() * 1.1)
        x, z = at(az, d)
        if float(path(np.array([x]), np.array([z]))[0]) < .2 and float(look(BIG, x, z, 150)) + abs(az) / 60 > .15:
            put(grass[rng.integers(4)], (x, G0 - .03, z), rng.random() * 6, rng.uniform(.8, 2.0), layer='land')
    v = heap([(spun([(.0, -.1), (.5, 0), (.42, .28), (.0, .38)], 7)[0] * [rng.uniform(.5, 1.5), rng.uniform(.5, 1.2), rng.uniform(.5, 1.3)] * rng.uniform(.3, .9) + [q[0], G0, q[1]], spun([(.0, -.1), (.5, 0), (.42, .28), (.0, .38)], 7)[1]) for q in (at(rng.uniform(-70, 70), 84 * math.exp(rng.random() * 1.1)) for _ in range(900))])
    put(mesh('stones', [(*v, M['stone'])]), layer='land')
    # houses at the sides
    for i, (az, d, t) in enumerate(((-48, 214, .5), (-60, 210, .7), (-41, 226, .3), (-68, 224, .8), (-76, 214, .9), (52, 220, -.5), (66, 214, -.7), (75, 220, -.9), (-53, 236, .4))):
        P(homes[i % 8], az, d, t, .98)
    # an altar with its low wall, and the ten heroes in bronze on their long base
    v = slabs([(-2.2, 2.2, 0, .3, -2.2, 2.2), (-1.9, 1.9, .3, .55, -1.9, 1.9), (-1.0, 1.0, .55, 1.6, -.8, .8), (-1.15, 1.15, 1.6, 1.8, -.95, .95)])
    P(mesh('altar', [(v[0], v[1], M['marble'], {'uv': v[2]})]), 5.6, 196, .5)
    v = slabs([(-8, 8, 0, 1.5, -.9, .9), (-8.2, 8.2, 1.5, 1.8, -1.1, 1.1)])
    folk = [(*hero(('standing', 'striding', 'standing')[i % 3], 60 + i), (-7.2 + i * 1.6)) for i in range(10)]
    b = heap([(a * 2.0 + [x, 1.8, 0], f) for a, f, x in folk])
    P(mesh('heroes', [(v[0], v[1], M['marble'], {'uv': v[2]}), (*b, M['bronze'], {'smooth': True})]), -7.6, 214, .32)
    # a round shrine and a fountain house
    pil = heap([(shaft(.24, .20, 3.2, 14, 0, 4)[0] + [math.cos(a) * 2.1, .6, math.sin(a) * 2.1], shaft(.24, .20, 3.2, 14, 0, 4)[1]) for a in np.arange(8) / 8 * TAU])
    P(mesh('tholos', [(*spun([(3.0, 0), (3.0, .3), (2.7, .3), (2.7, .6), (0, .6)], 32), M['marble']), (*pil, M['marble'], {'smooth': True}), (*spun([(1.2, .6), (1.2, 3.8)], 24), M['wall'], {'smooth': True}), (*spun([(2.5, 3.8), (2.6, 4.4), (2.8, 4.5), (2.8, 4.7), (.1, 6.4), (.0, 6.9)], 32), M['roof'])]), 10.2, 222, 0, 1.15)
    # stalls with awnings
    for az, d, t, c in ((-12.4, 188, .3, (.62, .10, .05)), (-9.6, 180, .5, (.72, .62, .42)), (8.6, 176, -.4, (.10, .22, .42)), (13.4, 196, -.3, (.66, .50, .20)), (-17.6, 208, .2, (.10, .22, .42)), (20, 190, -.6, (.62, .10, .05))):
        X, Y = np.meshgrid(np.linspace(-1.8, 1.8, 13), np.linspace(0, 1, 6))
        va = np.stack([X, 2.9 - .75 * Y - .22 * np.sin(np.pi * (X / 3.6 + .5)) * np.sin(np.pi * Y), -1 + 2.6 * Y], -1).reshape(-1, 3)
        i = (np.arange(5)[:, None] * 13 + np.arange(12)[None]).reshape(-1)
        col = np.where((np.floor((X + 1.8) / .45).astype(int) % 2 == 0).reshape(-1, 1), np.array(c), (.74, .68, .56))
        goods = heap([(spun([(.02, 0), (.30, .1), (.36, .4), (.22, .7), (.24, .8)], 9)[0] + [x_, .95, .4], spun([(.02, 0), (.30, .1), (.36, .4), (.22, .7), (.24, .8)], 9)[1]) for x_ in np.linspace(-1.2, 1.2, 5)])
        v = slabs([(-1.6, 1.6, 0, .95, 0, .8)])
        P(mesh('stall', [(va, np.stack([i, i + 13, i + 14, i + 1], 1), M['cloth'], {'col': col, 'smooth': True}), (*heap([tube([(sx * 1.75, 0, z_), (sx * 1.75, h_, z_)], .05, 5) for sx in (-1, 1) for z_, h_ in ((-1, 2.9), (1.55, 2.15))]), M['wood']), (v[0], v[1], M['wood']), (*goods, M['clay'], {'smooth': True})]), az, d, t, 1.1)
    # people
    robes = [(.74, .69, .58), (.70, .62, .47), (.52, .12, .07), (.13, .24, .40), (.76, .72, .64), (.60, .42, .16), (.36, .40, .20)]
    crowd = [figure(k, robes[i % 7], 90 + i) for i, k in enumerate(['standing', 'striding', 'standing', 'striding', 'standing', 'standing', 'striding', 'standing', 'sitting', 'standing', 'striding', 'standing', 'standing', 'striding'])]
    crowd = [mesh('man%d' % i, [(v, f, M['skin'], {'col': c, 'smooth': True})]) for i, (v, f, c) in enumerate(crowd)]
    spots = [(-12.0, 184), (-11.5, 183), (-9.0, 176), (-8.6, 177), (-6.0, 204), (-5.2, 206), (-3.0, 190), (-2.6, 189), (-2.1, 191), (.6, 214), (1.1, 215), (3.8, 192), (4.4, 190), (6.6, 191), (7.4, 171), (8.0, 170), (8.9, 172), (12.8, 190), (13.8, 191), (-.8, 176), (-14.6, 200), (-16.8, 203), (10.0, 206), (11.0, 208), (-4.0, 226), (-3.4, 227), (3.0, 232), (15, 172), (-20, 176), (18.4, 186), (-24, 182), (23, 170), (-7.2, 168), (5.4, 178), (1.8, 184)]
    for i, (az, d) in enumerate(spots):
        P(crowd[i % len(crowd)], az, d, rng.random() * TAU, 1.0)


def main(out, sky, samples=48, scale=1.0, layers=('land', 'near')):
    W.begin('athens', EYE, SUN, haze=(5600, (.50, .74, 1.12), (.92, 1.0, 1.12)))
    build()
    W.light(os.path.join(sky, 'sky.npy'), 5.4, (1, .85, .65), .012, 3.0)
    os.makedirs(out, exist_ok=True)
    for l in layers:
        W.render(out, l, samples, scale)


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], int(a[2]) if len(a) > 2 else 48, float(a[3]) if len(a) > 3 else 1.0, a[4].split(',') if len(a) > 4 else ('land', 'near'))
