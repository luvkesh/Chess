"""The fjord before the Norse Fireside on a night of northern lights, seen through the open gable of the hall:
    /opt/bv/bin/python rooms/norse/far.py OUT SKY SAMPLES SCALE LAYERS
One layer (far.json): fjord, the mountains on both its sides under the first snow, woods of spruce along the shore; to the
left a headland with a beacon; to the right, across the bay, the settlement: longhouses, a fire on the beach, boats drawn
up. The water is the game's own. In the room's units, U of them a metre, north at -z; the water is at WATER. The distances
of the mountains are a sixth of the true ones, and so are their heights."""
import math, os, sys
import numpy as np
import bpy
here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(here, '../..'), here]
import vista as W
from folk import figure
from surfaces import field, ss
from vista import BIG, FINE, TAU, heap, look, material, mesh, put, scatter, spun, tube

U, WATER, EYE, f32 = 5.6, -32.0, (0.0, 5.5, 0.0), np.float32
MOON = (-.72, .46, .52)
R = np.random.default_rng(901)
BAND = [field(512, 4, 7, 0, 1, 1, 60 + i).astype(f32) for i in range(6)]

# by bearing: where the land begins, how high the mountains stand (degrees), how wide a level strip lies at the shore
AZ = np.array([-76, -62, -50, -42, -35, -30, -24, -16, -8, 0, 7, 13, 17, 22, 28, 36, 46, 60, 76.0])
SHORE = np.array([420, 560, 760, 880, 1010, 2500, 3300, 4300, 5400, 6100, 5300, 3600, 1650, 1340, 1240, 1120, 900, 660, 480.0])
PEAK = np.array([6.0, 7.2, 8.0, 7.2, 6.0, 7.2, 6.6, 5.4, 4.6, 5.8, 4.4, 4.8, 5.4, 6.4, 7.6, 8.2, 7.2, 6.2, 5.8])
FLAT = np.array([500, 500, 420, 330, 260, 40, 30, 30, 30, 30, 30, 60, 700, 1000, 1050, 950, 800, 600, 500.0])


def smooth(az, v):
    """between the knots, without corners"""
    i = np.clip(np.searchsorted(AZ, az) - 1, 0, len(AZ) - 2)
    t = np.clip((az - AZ[i]) / (AZ[i + 1] - AZ[i]), 0, 1)
    t = t * t * (3 - 2 * t)
    return v[i] * (1 - t) + v[i + 1] * t


def crags(x, z):
    """ridges with sharp backs, the finer ones only where the coarser stand high: 0..1"""
    wx, wz = x + 420 * look(BIG, x, z, 9200), z + 420 * look(BIG, z, x, 9200)
    out, w, k, tot = 0, 1.0, 1.0, 0
    for i, size in enumerate((21000, 11500, 5600, 2600, 1150, 480)):
        n = (1 - np.minimum(np.abs(look(BAND[i], wx + 777 * i, wz, size)) * .85, 1)) ** 2
        out = out + n * w * k
        tot += k
        w = np.clip(n * 1.7, 0, 1)
        k *= (.55, .42, .30, .24, .22, .20)[i]
    return out / tot * 1.35


def land(x, z):
    x, z = np.asarray(x, float), np.asarray(z, float)
    d, az = np.hypot(x, z), np.degrees(np.arctan2(x, -z))
    jag = 1 + (.030 * look(BIG, x, z, 5200) + .012 * look(FINE, z, x, 2600)) * np.where(d > 2300, 1, 1.8)
    s = d - smooth(az, SHORE) * jag
    flat = smooth(az, FLAT)
    top = np.tan(np.radians(smooth(az, PEAK))) * 6200
    up = ss(0, 1, np.clip((s - flat * .55) / (2100 + .2 * flat), 0, 1)) ** .85
    c = crags(x, z)
    hill = top * up * (.46 + .62 * c)
    bench = np.where(s > 0, 9 * ss(0, 60, s) + 22 * ss(120, 900, s) + (3.2 * look(FINE, x, z, 420) + 7 * look(BIG, x, z, 900)) * ss(20, 260, s), -14 * ss(0, -90, s))
    rock = 26 * np.exp(-((az + 38) / 5.5) ** 2) * ss(0, 40, s) * ss(420, 120, s)                       # the headland of the beacon
    return WATER + bench + rock + hill


def ground(m):
    a = np.radians(np.linspace(-77, 77, 1900))
    d = np.concatenate([np.geomspace(380, 2400, 300), np.geomspace(2408, 8700, 420)])
    X, Z = np.sin(a)[None] * d[:, None], -np.cos(a)[None] * d[:, None]
    Y = np.maximum(land(X, Z), WATER - .25)
    n = len(a)
    P = np.stack([X, Y, Z], -1)
    du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0)
    N = np.cross(du, dv)
    N /= np.linalg.norm(N, axis=-1, keepdims=True)
    N *= np.sign(N[..., 1:2])
    steep = 1 - N[..., 1]
    up = Y - WATER
    n1, n2, n3 = look(FINE, X + .8 * Y, Z + .5 * Y, 1500), look(FINE, Z + .9 * Y, X + .6 * Y, 420), look(FINE, X + 1.1 * Y, Z + .7 * Y, 120)
    rock = np.array((.060, .062, .072)) * (1 + .30 * n2 + .20 * n3)[..., None]
    snow = np.array((.70, .76, .86)) * (1 + .05 * n2)[..., None]
    k = ss(.60, .34, steep + .10 * n2 + .05 * n3) * ss(18, 150, up + 40 * n1 + 14 * n2)
    c = rock * (1 - k)[..., None] + snow * k[..., None]
    wood = ss(330, 170, up + 60 * n1 + 24 * n2) * ss(4, 12, up) * ss(-.2, .5, n1 + .5 * n2 + 1.0 * ss(2200, 3400, np.hypot(X, Z))) * ss(1900, 2700, np.hypot(X, Z))      # far off, a wood is only a colour
    fir = np.array((.018, .026, .028)) * (1 + .5 * n3)[..., None] + np.array((.10, .115, .14)) * ss(.6, 1.8, n3 + .4 * n2)[..., None]
    c = c * (1 - wood)[..., None] + fir * wood[..., None]
    meadow = ss(70, 20, up) * ss(2600, 2200, np.hypot(X, Z))                                            # by the water: frosted grass, stones
    grass = np.array((.115, .115, .070)) * (1 + .2 * n3)[..., None] * (1 - ss(-.5, .9, n2 + .5 * n3) * .7)[..., None] + snow * (ss(-.5, .9, n2 + .5 * n3) * .62)[..., None]
    c = c * (1 - meadow)[..., None] + grass * meadow[..., None]
    beach = ss(7.5, 3.0, up + 1.4 * n3)
    c = c * (1 - beach)[..., None] + np.array((.075, .075, .080)) * (1 + .35 * n3)[..., None] * beach[..., None]
    i = (np.arange(len(d) - 1)[:, None] * n + np.arange(n - 1)[None]).reshape(-1)
    keep = (Y.reshape(-1)[np.stack([i, i + 1, i + n + 1, i + n], 1)] > WATER).any(1)                # nothing under the water: that is the game's
    i = i[keep]
    put(mesh('land', [(P.reshape(-1, 3), np.stack([i, i + 1, i + n + 1, i + n], 1), m['land'], {'col': c.reshape(-1, 3), 'smooth': True})]))


# ---- trees ------------------------------------------------------------------------------------------------------------------
def spruce(name, seed, m, h, r):
    """tiers of drooping boughs round a stem, snow on some of them"""
    g = np.random.default_rng(seed)
    V, F, C, at = [], [], [], 0
    tiers = 15
    for j in range(tiers):
        t = j / (tiers - 1)
        y, l, n = h * (.10 + .88 * t), r * (1 - t) ** .82 * g.uniform(.88, 1.1) + .02 * h, int(11 - 5 * t)
        for i in range(n):
            a = TAU * (i + .5 * (j % 2)) / n + g.normal(0, .12)
            q = l * g.uniform(.82, 1.12)
            u, w = np.array([math.cos(a), 0, math.sin(a)]), np.array([-math.sin(a), 0, math.cos(a)])
            o = np.array([0, y, 0])
            b = q * .30
            pts = [o + [0, h * .020, 0], o + u * q * .55 + w * b - [0, q * .22, 0], o + u * q * .60 - [0, q * .10, 0], o + u * q * .55 - w * b - [0, q * .22, 0], o + u * q - [0, q * .46, 0]]
            V += pts
            F += [(at, at + 1, at + 2), (at, at + 2, at + 3), (at + 1, at + 4, at + 2), (at + 2, at + 4, at + 3)]
            s = g.random() < .55
            base = np.array((.022, .036, .030)) * g.uniform(.7, 1.4)
            top = np.array((.50, .56, .66)) if s else base * 1.6
            C += [base, base, top, base, top * .8]
            at += 5
    V.append([0, h, 0])
    return mesh(name, [(np.array(V[:-1]), np.array(F), m['fir'], {'col': np.array(C)}), (*tube([(0, -2, 0), (0, h * .3, 0)], [h * .016, h * .012], 5), m['bark'])])


def grove(kinds, n, az, reach, clear, size=(.75, 1.15)):
    """trees sown over the land where `clear` allows them"""
    a, k = R.uniform(*az, n), R.uniform(0, 1, n)
    s = smooth(a, SHORE)
    d = s + reach[0] + (reach[1] - reach[0]) * k
    x, z = np.sin(np.radians(a)) * d, -np.cos(np.radians(a)) * d
    ok = (look(FINE, x, z, 1100) + .6 * look(FINE, z, x, 420) > -.25) & np.array([clear(p, q) for p, q in zip(x, z)])
    x, z = x[ok], z[ok]
    i = R.integers(0, len(kinds), len(x))
    for j, me in enumerate(kinds):
        q = i == j
        scatter(me, np.stack([x[q], land(x[q], z[q]) - 1.5, z[q]], 1), R.uniform(0, TAU, q.sum()), R.uniform(*size, q.sum()), layer='both')


# ---- houses -----------------------------------------------------------------------------------------------------------------
def longhouse(name, m, L, wide=34.0, wall=11.0, high=36.0, door=0):
    """walls that bulge like a ship's side, a turf roof whose ridge rises to its middle, crossed boards with beasts' heads on both
    gables; it lies along x, its door in the long side at +z"""
    t = np.linspace(-1, 1, 25)
    ridge = lambda q: high * (.86 + .14 * (1 - q * q))
    half = lambda q: wide / 2 * (.74 + .26 * (1 - q * q))
    X = t * L / 2
    P = []
    g = np.random.default_rng(int(L * 7))
    for s in (-1, 1):
        rows = []
        for k in np.linspace(0, 1, 9):                                                                          # from the eaves to the ridge, a little hollow, snow lying on the turf in patches
            rows.append(np.stack([X, (wall * .72) * (1 - k) + ridge(t) * k - 2.0 * math.sin(math.pi * k), s * (half(t) + 4.0) * (1 - k)], 1))
        V = np.concatenate(rows)
        i = (np.arange(8)[:, None] * 25 + np.arange(24)[None]).reshape(-1)
        f = np.stack([i, i + 1, i + 26, i + 25], 1)
        k = np.repeat(np.linspace(0, 1, 9), 25)
        white = ss(.25, -.55, look(FINE, V[:, 0] + g.uniform(0, 400), k * 60 + s * 40, 170) + .9 * k - .3)[:, None]
        V = V + np.stack([0 * k, g.normal(0, .35, len(k)) + 1.1 * white[:, 0], 0 * k], 1)
        P.append((V, f if s > 0 else f[:, ::-1], m['turf'], {'smooth': True, 'col': np.array((.055, .058, .036)) * (1 - white) + np.array((.60, .66, .76)) * white}))
        foot = np.stack([X * .985, np.full(25, -6.0), s * half(t)], 1)
        head = np.stack([X * .985, np.full(25, wall), s * half(t)], 1)
        i = np.arange(24)
        f = np.stack([i, i + 1, i + 26, i + 25], 1)
        P.append((np.concatenate([foot, head]), f if s > 0 else f[:, ::-1], m['plank'], {'uv': np.stack([np.stack([i / 24, 0 * i], 1), np.stack([(i + 1) / 24, 0 * i], 1), np.stack([(i + 1) / 24, 0 * i + 1], 1), np.stack([i / 24, 0 * i + 1], 1)], 1)}))
        for q in np.linspace(-.92, .92, 13):                                                                # props that lean against the wall
            P.append((*tube([(q * L / 2, -4, s * (half(q) + 5.0)), (q * L / 2, wall * .86, s * (half(q) + .8))], .8, 5), m['wood']))
    for e in (-1, 1):
        x, a, b = e * L / 2 * .985, half(1.0), ridge(1.0)
        P.append((np.array([(x, -6, -a), (x, -6, a), (x, wall, a), (x, b, 0), (x, wall, -a), (x, wall, 0)]), np.array([(0, 1, 2, 5), (0, 5, 4, 4), (2, 3, 5, 5), (5, 3, 4, 4)]), m['plank']))
        for s in (-1, 1):                                                                                     # the crossed boards
            p0, p1 = np.array([e * (L / 2 + 1.5), wall * .62, s * (a + 5)]), np.array([e * (L / 2 + 1.5), b + 7.5, -s * 5.5])
            P.append((*tube([p0, p1, p1 + (e * 1.5, 2.2, -s * .6), p1 + (e * 3.4, 1.2, -s * 2.4)], [.9, .9, .9, .5], 5), m['wood']))
        P.append((np.array([(x + e * .4, wall + 2.5, -2.4), (x + e * .4, wall + 2.5, 2.4), (x + e * .4, wall + 8.5, 0), (x + e * .4, wall + 2.5, 0)]), np.array([(0, 1, 2, 3)]), m['glow']))
    dx = door * L / 2                                                                                         # the door, light behind it, and two posts
    zf = half(door) + 1.0
    P.append((np.array([(dx - 3.6, -1, zf), (dx + 3.6, -1, zf), (dx + 3.6, 10.0, zf), (dx - 3.6, 10.0, zf)]), np.array([(0, 1, 2, 3)]), m['glow']))
    for s in (-1, 1):
        P.append((*tube([(dx + s * 4.6, -2, zf + 1.5), (dx + s * 4.6, 13.5, zf + 1.5)], .9, 6), m['wood']))
    P.append((np.array([(dx - 6.5, 11.4, zf + 6), (dx + 6.5, 11.4, zf + 6), (dx + 6.5, 14.4, zf - 2), (dx - 6.5, 14.4, zf - 2)]), np.array([(0, 1, 2, 3)]), m['turf']))
    # the smoke hole's glow
    P.append((np.array([(-5, ridge(0) + .4, -2.2), (5, ridge(0) + .4, -2.2), (5, ridge(0) + .4, 2.2), (-5, ridge(0) + .4, 2.2)]), np.array([(0, 1, 2, 3)]), m['glow']))
    return mesh(name, P)


def boat(m, L=62.0):
    t = np.linspace(-1, 1, 21)
    rows = [np.stack([t * L / 2 * (.90 + .10 * abs(w)), 6.0 * abs(w) ** 1.6 + 9.0 * np.abs(t) ** 3.2, w * 5.6 * np.sqrt(np.clip(1 - np.abs(t) ** 2.4, 0, 1))], 1) for w in (-1, -.8, -.5, 0, .5, .8, 1)]
    H = np.concatenate(rows)
    i = (np.arange(6)[:, None] * 21 + np.arange(20)[None]).reshape(-1)
    return mesh('boat', [(H, np.stack([i, i + 21, i + 22, i + 1], 1), m['hull'], {'smooth': True}), (*tube([(0, 2, 0), (0, 44, 0)], .8, 6), m['wood'])])


def smoke(m, x, y, z, h, w, lean):
    """a plume, drawn out by the wind"""
    a, b = np.linspace(-1, 1, 9), np.linspace(0, 1, 15)
    S, T = np.meshgrid(a, b)
    X = x + S * w * (.18 + .82 * T ** .8) + lean * T ** 1.4
    V = np.stack([X, y + T * h, np.full(X.shape, z)], -1).reshape(-1, 3)
    i = (np.arange(14)[:, None] * 9 + np.arange(8)[None]).reshape(-1)
    f = np.stack([i, i + 1, i + 10, i + 9], 1)
    uv = np.stack([(S + 1) / 2, T], -1).reshape(-1, 2)[f]
    put(mesh('smoke', [(V, f, m['smoke'], {'uv': uv})]))


def plume(name, col, most):
    m = bpy.data.materials.new(name)
    N, k = W.links(m)
    N.remove(N['Principled BSDF'])

    def op(o, *q):
        e = N.new('ShaderNodeMath')
        e.operation = o
        for i, v in enumerate(q):
            if isinstance(v, (int, float)):
                e.inputs[i].default_value = v
            else:
                k.new(v, e.inputs[i])
        return e.outputs[0]
    uv, xyz, n = N.new('ShaderNodeTexCoord').outputs['UV'], N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeTexNoise')
    k.new(uv, xyz.inputs[0])
    k.new(uv, n.inputs['Vector'])
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = 5.0, 5
    x, y = op('SUBTRACT', op('MULTIPLY', xyz.outputs[0], 2.0), 1.0), xyz.outputs[1]
    a = op('MULTIPLY', op('MULTIPLY', op('SUBTRACT', 1.0, op('MULTIPLY', x, x)), op('POWER', op('MAXIMUM', op('SUBTRACT', 1.0, y), 0.0), 1.1)), op('MINIMUM', op('MAXIMUM', op('MULTIPLY', op('SUBTRACT', n.outputs['Fac'], .30), 3.0), 0.0), 1.0))
    e, warm = N.new('ShaderNodeEmission'), N.new('ShaderNodeMix')
    warm.data_type = 'RGBA'
    k.new(op('POWER', op('SUBTRACT', 1.0, y), 5.0), warm.inputs['Factor'])
    warm.inputs['A'].default_value, warm.inputs['B'].default_value = (*col, 1), (.62, .26, .09, 1)
    k.new(warm.outputs['Result'], e.inputs['Color'])
    lp, t, mx = N.new('ShaderNodeLightPath'), N.new('ShaderNodeBsdfTransparent'), N.new('ShaderNodeMixShader')
    k.new(op('MULTIPLY', op('MULTIPLY', a, most), lp.outputs['Is Camera Ray']), mx.inputs['Fac'])
    k.new(t.outputs[0], mx.inputs[1])
    k.new(e.outputs[0], mx.inputs[2])
    k.new(mx.outputs[0], N['Material Output'].inputs['Surface'])
    return m


def spot(az, d):
    a = math.radians(az)
    return math.sin(a) * d, -math.cos(a) * d


def build():
    q = material
    m = {
        'land': q('land', None, .95, noise=.18, scale=.02, bump=.5), 'fir': q('fir', None, .9), 'bark': q('bark', (.05, .035, .025), .95), 'wood': q('wood', (.075, .045, .026), .8), 'hull': q('hull', (.11, .060, .030), .7),
        'plank': q('plank', (.095, .058, .034), .85, noise=.35, scale=.5), 'turf': q('turf', None, .95, noise=.30, scale=.25, bump=.4), 'stone': q('stone', (.16, .16, .17), .9, noise=.3, scale=.2, bump=.4),
        'glow': W.lamp('glow', (3.4, 1.45, .36), (70, 27, 6.4)), 'flame': W.lamp('flame', None, (150, 56, 10)), 'smoke': plume('smoke', (.10, .125, .15), .62), 'cloth': q('cloth', None, .9),
    }
    ground(m)
    kinds = [spruce('spruce%d' % i, 30 + i, m, h, r) for i, (h, r) in enumerate(((92, 17), (76, 15), (108, 19), (60, 13)))]
    # the settlement, across the bay on the right
    town = [(18.2, 1960, 112, 1.15, .1), (20.6, 1640, 140, -.30, -.2), (24.4, 1720, 176, .10, 0), (28.7, 1500, 120, 1.28, .2), (31.9, 1640, 132, .35, -.3), (35.0, 1440, 112, -1.05, .1), (38.6, 1500, 128, .25, 0), (43.0, 1330, 104, -.20, .2)]
    at = [spot(a, d) for a, d, *_ in town]
    for i, (a, d, L, turn, door) in enumerate(town):
        x, z = at[i]
        me = longhouse('house%d' % i, m, L, high=36 if i != 2 else 50, wide=34 if i != 2 else 44, door=door)
        put(me, (x, float(land(x, z)) + .5, z), turn + math.radians(-a))
        smoke(m, x, float(land(x, z)) + 34, z - 4, R.uniform(120, 175), R.uniform(20, 28), R.uniform(45, 80))
    blaze = W.blaze('blaze', m['flame'], 5)
    # torches along the shore, a great fire on the beach and people round it
    fire = spot(24.8, 1335)
    fy = float(land(*fire))
    put(blaze, (fire[0], fy, fire[1]), 0, (15, 24, 15))
    smoke(m, fire[0], fy + 14, fire[1] - 3, 190, 24, 90)
    small = W.blaze('small', m['flame'], 9, 4)
    for a, d in [(19.2, 1600), (21.4, 1420), (22.7, 1390), (26.6, 1350), (28.4, 1330), (30.2, 1330), (33.2, 1300), (36.6, 1240), (40.5, 1180), (23.2, 1700), (28.9, 1690)]:
        x, z = spot(a, d)
        y = float(land(x, z))
        put(mesh('post', [(*tube([(0, -2, 0), (0, 12, 0)], .5, 5), m['wood'])]), (x, y, z))
        put(small, (x, y + 11.5, z), 0, (4.4, 6.4, 4.4))
    for i in range(15):
        a = i / 15 * TAU + R.uniform(-.2, .2)
        x, z = fire[0] + math.cos(a) * R.uniform(24, 34), fire[1] + math.sin(a) * R.uniform(20, 30)
        c = [(.22, .05, .04), (.10, .13, .20), (.25, .19, .10), (.07, .10, .06), (.32, .30, .26)][i % 5]
        V, F = spun([(3.0, 0), (2.7, 3.2), (2.1, 6.4), (1.9, 7.8), (.9, 8.3), (1.15, 9.2), (.1, 10.2)], 9)
        put(mesh('man', [(V * (1, 1, .8), F, m['cloth'], {'smooth': True, 'col': np.where(V[:, 1:2] > 8.2, np.array((.42, .27, .18)), np.array(c))})]), (x, float(land(x, z)), z), R.uniform(0, TAU), R.uniform(.92, 1.08))
    b = boat(m)
    for a, d, t in ((21.9, 1352, .9), (23.3, 1345, 1.1), (29.3, 1290, 1.9), (31.1, 1262, 2.2)):
        x, z = spot(a, d)
        put(b, (x, max(float(land(x, z)), WATER) + .3, z), t, 1.0, (.06, 0))
    # the landing stage, and a ship at it
    x, z = spot(26.2, 1240)
    P = [(*W.slabs([(-5, 5, 8, 9.5, -60, 40)])[:2], m['wood'])] + [(*tube([(s * 4.5, -14, k), (s * 4.5, 10.5, k)], .9, 5), m['wood']) for s in (-1, 1) for k in range(-55, 45, 16)]
    put(mesh('stage', P), (x, WATER, z), math.radians(-26))
    # the beacon on its headland to the left
    x, z = spot(-37.5, 1120)
    y = float(land(x, z))
    V, F = spun([(14, -4), (12.5, 5), (9.5, 11), (7, 15), (.1, 15.5)], 9)
    put(mesh('cairn', [(V, F, m['stone'])]), (x, y, z))
    put(blaze, (x, y + 14.5, z), 1, (12, 25, 12))
    smoke(m, x, y + 30, z - 3, 210, 26, 120)
    # woods: on both shores, not where the houses stand
    free = lambda px, pz: all(math.hypot(px - x0, pz - z0) > 108 for x0, z0 in at) and math.hypot(px - fire[0], pz - fire[1]) > 150 and math.hypot(px - x, pz - z) > 95
    grove(kinds, 1500, (13.5, 74), (330, 1500), free)
    grove(kinds, 260, (15, 44), (150, 420), lambda px, pz: free(px, pz) and R.random() < .55, (.55, .95))
    grove(kinds, 1500, (-75, -31), (30, 1300), free, (.62, 1.1))
    grove(kinds, 500, (-33, -20), (20, 800), free, (.6, .9))


def main(out, sky, samples, scale, layers):
    W.begin('norse', EYE, MOON, haze=(9500, (.055, .125, .150), (.055, .125, .150)))
    build()
    W.light(np.load(os.path.join(sky, 'sky.npy')) * 1.25, 1.10, (.74, .88, 1.16), .02, 6.0)
    os.makedirs(out, exist_ok=True)
    for l in layers:
        W.render(out, l, samples, scale)


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], int(a[2]), float(a[3]), a[4].split(','))
