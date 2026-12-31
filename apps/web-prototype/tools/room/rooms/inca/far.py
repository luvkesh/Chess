"""Machu Picchu on a clear morning about 1450, seen from a terrace above it:
    /opt/bv/bin/python rooms/inca/far.py OUT SKY SAMPLES SCALE LAYERS
Four layers (far.json): city, the ridge with its fields, lawns and thatched houses; peak, Huayna Picchu and the mountains
behind it; east and west, the gorge of the river and the ranges beyond it, two of them under snow. The clouds that fill the
gorge are poured in afterwards (mist.py), from the distances kept beside the pictures. In metres, the eye at 0, north
at -z. The heights are the true ones, the mountains a little nearer than they are."""
import math, os, sys, time
import numpy as np
import bpy
here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(here, '../..'), here]
import vista as W
from surfaces import field, ss
from vista import BIG, FINE, TAU, heap, look, material, mesh, put, scatter, tube

f32 = np.float32
SUN = (.869, .407, .282)
R = np.random.default_rng(1450)
BAND = [field(512, 4, 7, 0, 1, 1, 160 + i).astype(f32) for i in range(6)]
RIVER = -430.0


def knots(x, X, V):
    """between the knots, without corners"""
    X, V = np.asarray(X, float), np.asarray(V, float)
    i = np.clip(np.searchsorted(X, x) - 1, 0, len(X) - 2)
    t = np.clip((x - X[i]) / (X[i + 1] - X[i]), 0, 1)
    t = t * t * (3 - 2 * t)
    return V[i] * (1 - t) + V[i + 1] * t


def crags(x, z, sizes=(2300, 1200, 620, 300, 140, 64), seed=0):
    """ridges with sharp backs, the finer ones only where the coarser stand high: 0..1"""
    wx, wz = x + 60 * look(BIG, x + seed, z, 1400), z + 60 * look(BIG, z, x + seed, 1400)
    out, w, k, tot = 0, 1.0, 1.0, 0
    for i, size in enumerate(sizes):
        n = (1 - np.minimum(np.abs(look(BAND[i], wx + 777 * i + seed, wz, size * 4)) * .85, 1)) ** 2
        out = out + n * w * k
        tot += k
        w = np.clip(n * 1.7, 0, 1)
        k *= (.55, .46, .36, .30, .26, .22)[i]
    return out / tot * 1.35


def folds(x, z, sizes=(3000, 1500, 760, 380, 190, 95), seed=0, fall=.50):
    """broad mountains: ridges and the valleys between them, about -1..1"""
    wx, wz = x + 130 * look(BIG, x + seed, z, 2600), z + 130 * look(BIG, z, x + seed, 2600)
    out, k = 0, 1.0
    for i, size in enumerate(sizes):
        v = look(BAND[i], wx + 777 * i + seed, wz, size * 4)
        out = out + k * (1 - 1.5 * np.minimum(np.sqrt(v * v + .045) - .21, 1.4))        # backs that are round, not edges
        k *= fall
    return out * .62


def steps(y, h, sharp=.16):
    """a slope cut into terraces h high: broad treads, steep faces"""
    t = y / h
    f = np.floor(t)
    return h * (f + ss(1 - sharp, 1, t - f))


# ---- the ridge: from the mountain in the south over our terrace and the city to the saddle before the peak --------------------------------
NS = [-1700, -1350, -900, -420, -160, -60, -14, 6, 40, 100, 195, 330, 450, 560, 650, 760, 1000]
CREST = [200, 290, 175, 52, 17, 5, .5, -3.2, -12, -26, -45, -47.5, -51, -58, -72, -84, -120]
HALF = [160, 120, 100, 70, 46, 24, 9, 8.5, 26, 56, 84, 96, 88, 56, 30, 24, 20]


def spine(n):
    return 10 * np.sin(n / 150) - 4


def city(x, n):
    """how much of a place is the city's level ground: 0..1"""
    return ss(170, 205, n) * ss(500, 455, n) * ss(118, 96, np.abs(x - spine(n)))


HILL = (-74.0, 300.0)                                                 # the terraced hill of the sun stone


def fields(x, n):
    """the slope before it is cut into terraces"""
    d = x - spine(n)
    drop = knots(np.maximum(np.abs(d) - knots(n, NS, HALF), 0), [0, 40, 110, 220, 420, 900], [0, 26, 112, 262, 480, 900])
    return knots(n, NS, CREST) - drop - .06 * d * (d > 0) + 2.2 * look(BIG, x, n, 260)


def ridge(x, n):
    d = x - spine(n)
    a, half = np.abs(d), knots(n, NS, HALF)
    c = knots(n, NS, CREST)
    out = np.maximum(a - half, 0)
    drop = knots(out, [0, 40, 110, 220, 420, 900], [0, 26, 112, 262, 480, 900])
    rough = ss(10, 90, out)
    y = c - drop + rough * (26 * (crags(x, n, (620, 300, 140, 70, 36, 18), 40) - .42) + 3 * look(FINE, x, n, 160))
    # fields: the flanks near the crest are cut into terraces, and so is all that falls from us to the city
    lie = fields(x, n)
    cut = ss(74, 46, out) * ss(480, 430, n) * ss(-150, -90, n)
    y = y * (1 - cut) + steps(lie, 3.1) * cut
    # the city: long level strips one below the other, falling to the east; three lawns in their middle
    k = city(x, n)
    strip = -44.5 - 2.6 * np.floor(np.clip((d - 24) / 13.5 + 1, 0, 6)) + 3.0 * np.floor(np.clip((-d - 26) / 15 + 1, 0, 3)) + 1.7 * np.floor(np.clip((n - 236) / 44, 0, 4)) - 2.6
    y = y * (1 - k) + strip * k
    r = np.hypot((x - HILL[0]) / 1.0, (n - HILL[1]) / 1.45)
    y = np.maximum(y, steps(-21.5 - 1.02 * np.maximum(r - 9, 0), 3.3, .2) * ss(62, 50, r) + -200 * ss(50, 62, r))
    return y


def horn(x, n, at, top, P, seed, squash=(1.0, 1.0), lean=0.0, rough=1.0):
    """a steep peak: how far it has fallen (P) at each distance from its summit, flutes and ledges on its flanks"""
    dx, dn = x - at[0], n - at[1]
    a = np.arctan2(dn, dx)
    r = np.hypot(dx * np.where(dx > 0, squash[0], squash[1]), dn)
    u, v = np.cos(a) * 38 + seed, np.sin(a) * 38
    r = r * (1 + .10 * look(BIG, u, v + r * .35, 190) + .07 * look(FINE, u, v + r * .5, 230))
    y = top - np.interp(r, *P)
    flute = look(BAND[1], u, v + r * .16, 60) * .6 + look(BAND[2], u, v + r * .25, 26) * .4
    k = ss(16, 60, r) * rough
    y = y + k * (7 * flute + 20 * (crags(x + lean * y, n, (330, 160, 80, 40, 20, 10), seed) - .40)) + 1.2 * look(FINE, x, n, 60) * ss(5, 20, r)
    return y


HUAYNA, HUCHUY = (84.0, 1000.0), (-92.0, 872.0)
STEEP = ([0, 14, 30, 50, 84, 122, 170, 235, 340, 520], [0, 3, 14, 44, 100, 168, 240, 312, 420, 640])
KNOB = ([0, 8, 22, 46, 80, 130, 210, 340], [0, 3, 18, 62, 118, 186, 290, 450])

# by bearing: where the far side of the gorge begins to rise, how high the mountains there stand (degrees)
AZ = [-180, -160, -140, -120, -100, -80, -62, -45, -30, -15, 0, 15, 30, 45, 60, 75, 90, 105, 120, 140, 160, 180]
FOOT = [9000, 5200, 2300, 1250, 1050, 980, 1050, 1250, 1500, 1750, 1850, 1750, 1500, 1250, 1100, 1000, 1050, 1200, 1400, 2300, 5200, 9000]
PEAK = [5.0, 5.0, 5.6, 5.4, 4.2, 4.6, 7.6, 8.4, 6.6, 5.6, 5.2, 6.4, 8.6, 9.2, 7.4, 5.2, 4.6, 6.2, 5.0, 4.6, 5.0, 5.0]


def beyond(x, n):
    d, az = np.hypot(x, n), np.degrees(np.arctan2(x, n))
    s = d - knots(az, AZ, FOOT) * (1 + .05 * look(BIG, x, n, 1500))
    top = np.tan(np.radians(knots(az, AZ, PEAK))) * 3300 - RIVER
    up = ss(0, 1, np.clip(s / 2300, 0, 1)) ** .62
    c = folds(x, n)
    return RIVER + top * up * (.80 + .24 * c) + 17 * folds(x, n, (300, 150, 80, 40, 20, 10), 9) * ss(0, 160, s)


def putucusi(x, n):
    """the round mountain across the river in the east"""
    return horn(x, n, (1010.0, 150.0), 22, ([0, 40, 100, 180, 290, 420, 640], [0, 6, 40, 112, 236, 390, 640]), 33, rough=.8)


def snow(x, n, az0, high, wide, seed, d0=7600.0):
    """a summit under ice at the end of the world: its height in degrees"""
    d, az = np.hypot(x, n), np.degrees(np.arctan2(x, n)) - az0
    top = math.tan(math.radians(high)) * d0
    u = np.abs(az) / wide
    prof = np.interp(u, [0, .10, .24, .36, .52, .74, 1.0, 1.3], [1.0, .84, .62, .66, .50, .36, .20, -.2])
    c = crags(x * 1.0, n, (2600, 1300, 700, 360, 190, 90), seed)
    e = np.abs(d - d0) / 1500
    return top * (prof - .52 * e) + (c - .45) * 620 * np.clip(.25 + u, 0, 1)


def land(x, z):
    x, n = np.asarray(x, float), -np.asarray(z, float)
    y = np.maximum(ridge(x, n), RIVER)
    y = np.maximum(y, horn(x, n, HUAYNA, 178, STEEP, 5, (1.10, .96)))
    y = np.maximum(y, horn(x, n, (58.0, 1012.0), 150, KNOB, 61))                # the lower tooth of its summit
    y = np.maximum(y, horn(x, n, (4.0, 1040.0), 66, KNOB, 51))                  # its shoulder
    y = np.maximum(y, horn(x, n, HUCHUY, 10, KNOB, 71))
    y = np.maximum(y, putucusi(x, n))
    y = np.maximum(y, beyond(x, n))
    y = np.maximum(y, snow(x, n, 79, 11.6, 20, 700))
    y = np.maximum(y, np.maximum(snow(x, n, -94, 7.2, 17, 1300), snow(x, n, -116, 6.0, 15, 2100)))
    d = np.hypot(x, n)
    k = ss(95, 45, d) * ss(-30, 0, n + .35 * np.abs(x))                          # nothing near rises before the game's own ground
    return y * (1 - k) + np.minimum(y, -.315 * d) * k


def ground(m, az, d, name):
    a = np.radians(az)
    X, Z = np.sin(a)[None] * d[:, None], -np.cos(a)[None] * d[:, None]
    Y = land(X, Z)
    n = len(a)
    P = np.stack([X, Y, Z], -1)
    du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0)
    N = np.cross(du, dv)
    N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-9
    N *= np.sign(N[..., 1:2])
    flat, D = N[..., 1], np.hypot(X, Z)
    n1, n2, n3 = look(FINE, X + .8 * Y, Z + .5 * Y, 900), look(FINE, Z + .9 * Y, X + .6 * Y, 230), look(FINE, X + 1.1 * Y, Z + .7 * Y, 60)
    v = lambda *c: np.array(c)
    rock = v(.215, .205, .185) * (1 + .22 * n2 + .20 * n3)[..., None] * (1 - .45 * ss(.1, 1.3, look(FINE, X * 3 + Z * 3, Y * .5, 90)))[..., None]      # granite, dark where water runs
    moss = v(.070, .098, .030) * (1 + .30 * n3 + .2 * n2)[..., None]
    wood = v(.034, .064, .018) * (1 + .35 * n3 + .25 * n2)[..., None] + v(.020, .018, .002) * ss(-.3, 1.2, n1)[..., None]
    grass = v(.115, .185, .036) * (1 + .12 * n3 + .10 * n2)[..., None] + v(.045, .030, .004) * ss(-.2, 1.4, n1 + .5 * n2)[..., None]
    c = wood * ss(.34, .50, flat + .06 * n3)[..., None] + (moss * .45 + rock * .55) * (1 - ss(.34, .50, flat + .06 * n3))[..., None]
    bare = ss(.40, .30, flat + .07 * n2 + .05 * n3)
    c = c * (1 - bare)[..., None] + rock * bare[..., None]
    # the fields and the city's lawns; their faces are walls of stone
    q, nn = X - spine(-Z), -Z
    tended = ss(80, 50, np.abs(q) - knots(nn, NS, HALF)) * ss(500, 460, nn) * ss(-170, -110, nn)
    wall = v(.225, .205, .170) * (1 + .20 * n3 + .1 * n2)[..., None]
    u = 1000 + fields(X, nn) / 3.1
    lip = ss(.10, .06, u - np.floor(u)) * (1 - city(X, nn))
    walled = np.maximum(1 - ss(.62, .80, flat), lip)[..., None]
    field_ = grass * (1 - walled) + wall * walled
    c = c * (1 - tended)[..., None] + field_ * tended[..., None]
    paths = city(X, nn) * ss(.55, 1.0, look(FINE, X * 1.4, Z * 1.4, 70) + .35 * n2)
    c = c * (1 - .55 * paths)[..., None] + v(.30, .265, .20) * (.55 * paths)[..., None]
    # ice on what stands farthest and highest
    ice = ss(5600, 6200, D) * ss(.10, .34, flat + .10 * n2 + .08 * n3) * ss(90, 330, Y + 110 * n1 + 40 * n2)
    c = c * (1 - ice)[..., None] + v(.80, .86, .95) * (1 + .04 * n2)[..., None] * ice[..., None]
    i = (np.arange(len(d) - 1)[:, None] * n + np.arange(n - 1)[None]).reshape(-1)
    return mesh(name, [(P.reshape(-1, 3), np.stack([i, i + 1, i + n + 1, i + n], 1), m['land'], {'col': np.clip(c, .004, .95).reshape(-1, 3), 'smooth': True})])


# ---- the cloud forest ---------------------------------------------------------------------------------------------------------
def crown(name, seed, m, r=1.0):
    """a tree seen from far: a few leafy heads, light on top"""
    g = np.random.default_rng(seed)
    from mathutils.noise import noise
    from mathutils import Vector
    import bmesh
    parts = []
    for j in range(4):
        b = bmesh.new()
        bmesh.ops.create_icosphere(b, subdivisions=2, radius=1)
        V = np.array([v.co[:] for v in b.verts])
        F = np.array([[v.index for v in f.verts] for f in b.faces])
        b.free()
        s = g.uniform(.45, .72) if j else .74
        V = V * (1 + .42 * np.array([noise(Vector(p * 2.6 + j * 7 + seed)) for p in V]))[:, None]
        a = g.uniform(0, TAU)
        V = V * [s, s * .82, s] + (np.array([math.cos(a) * .52, g.uniform(-.05, .42), math.sin(a) * .52]) if j else np.zeros(3)) + [0, .55, 0]
        parts.append((V * r, F))
    V, F = heap(parts)
    k = .62 + .62 * ss(-.1, 1.5, V[:, 1] / r)
    return mesh(name, [(V, F, m, {'col': np.repeat(k[:, None], 3, 1), 'smooth': True})])


def woods(kinds, n, box, tall, ok=lambda x, n: True, layer='both', steep=.36):
    """n trees thrown over a sector (bearing from, to, distance from, to); those stay that find a hold"""
    a, d = np.radians(R.uniform(box[0], box[1], n)), np.sqrt(R.uniform(box[2] ** 2, box[3] ** 2, n))
    x, z = np.sin(a) * d, -np.cos(a) * d
    y = land(x, z)
    e = 2.5
    gx, gz = (land(x + e, z) - y) / e, (land(x, z + e) - y) / e
    flat = 1 / np.sqrt(1 + gx * gx + gz * gz)
    keep = (flat + .05 * look(FINE, x, z, 90) > steep) & (y > RIVER + 4) & ok(x, -z) & (look(FINE, x + 90, z, 260) + .5 * look(FINE, z, x, 90) > -1.1)
    x, y, z = x[keep], y[keep], z[keep]
    i = R.integers(0, len(kinds), len(x))
    for j, me in enumerate(kinds):
        q = i == j
        s = tall * R.uniform(.55, 1.25, q.sum()) ** 1.0
        t = R.uniform(.72, 1.28, (q.sum(), 1)) * np.array([[1, 1, 1]]) * (1 + R.normal(0, .10, (q.sum(), 3)))
        scatter(me, np.stack([x[q], y[q] - .25 * s, z[q]], 1), R.uniform(0, TAU, q.sum()), s, t, layer=layer)
    return len(x)


# ---- the houses ---------------------------------------------------------------------------------------------------------------
def house(name, m, L, D, high, roof, doors, seed):
    """walls that lean inward, gables, a steep roof of thatch; its ridge runs along z. doors: how many openings each long side has"""
    g = np.random.default_rng(seed)
    V, F, U = [], [], []

    def quad(a, b, c, d, w, h):
        k = len(V)
        V.extend([a, b, c, d])
        F.append((k, k + 1, k + 2, k + 3))
        U.extend([(0, 0), (w, 0), (w, h), (0, h)])
    b, x, z = .10 * high, D / 2, L / 2
    C = [(-x, z), (x, z), (x, -z), (-x, -z)]
    for i in range(4):
        (x0, z0), (x1, z1) = C[i], C[(i + 1) % 4]
        w = L if i % 2 else D
        quad((x0, -2, z0), (x1, -2, z1), (x1 * (1 - b / x), high, z1 * (1 - b / z)), (x0 * (1 - b / x), high, z0 * (1 - b / z)), w, high + 2)
    walls = (np.array(V), np.array(F), m['wall'], {'uv': np.array(U)})
    tx, tz, top = x - b, z - b, high + roof
    gab = []
    for q in (1, -1):
        gab.append(np.array([(-tx * q, high, tz * q), (tx * q, high, tz * q), (0, top - .5, tz * q * .96)]))
    G = np.concatenate(gab)
    gable = (G, np.arange(6).reshape(2, 3), m['wall'], {'uv': np.array([(0, 0), (D, 0), (D / 2, roof)] * 2)})
    dark = []
    n = doors
    for q in (1, -1):                                               # trapezoid doors and windows, a hand before the wall
        for i in range(n):
            zc, w, h, y0 = (i + .5) / n * L * .86 - L * .43, .62, 1.9, 0
            if i % 2 == 1 and n > 2:
                w, h, y0 = .42, .8, 1.0
            f = lambda y: q * (x - b * (y / high) + .03)
            dark.append([(f(y0), y0, zc + w * q), (f(y0), y0, zc - w * q), (f(y0 + h), y0 + h, zc - w * q * .8), (f(y0 + h), y0 + h, zc + w * q * .8)])
        fz = q * (z - b * .4 + .04)
        dark.append([(-.4 * q, high * .95, fz), (.4 * q, high * .95, fz), (.32 * q, high * .95 + .85, fz * .985), (-.32 * q, high * .95 + .85, fz * .985)])
        dark.append([(-.55 * q, 0, q * (z + .03)), (.55 * q, 0, q * (z + .03)), (.44 * q, 1.9, q * (z - b * .55 + .03)), (-.44 * q, 1.9, q * (z - b * .55 + .03))])
    K = np.array(dark).reshape(-1, 3)
    holes = (K, np.arange(len(K)).reshape(-1, 4), m['dark'])
    # the roof: two thick mats, sagging a little, their lower edge ragged
    nz, nt, T, P = 14, 6, [], []
    over, eave = .55, .45
    for q in (1, -1):
        A = []
        for i in range(nz + 1):
            zz = (i / nz * 2 - 1) * (z + over)
            for j in range(nt + 1):
                t = j / nt
                sag = -.10 * math.sin(math.pi * t) - .05 * math.sin(math.pi * i / nz)
                rag = g.normal(0, .05) * (1 - t) + g.normal(0, .025)
                xx = (tx + eave) * (1 - t)
                yy = high - eave * roof / tx * .9 + (roof + eave * roof / tx * .9) * t + sag + rag + .16
                A.append((q * xx, yy, zz))
        k = len(T)
        T += A
        for i in range(nz):
            for j in range(nt):
                f = (k + i * (nt + 1) + j, k + i * (nt + 1) + j + 1, k + (i + 1) * (nt + 1) + j + 1, k + (i + 1) * (nt + 1) + j)
                P.append(f if q > 0 else f[::-1])
        e0 = len(T)                                                # its thickness at the eaves and gables
        for i in range(nz + 1):
            a = A[i * (nt + 1)]
            T.append((a[0] - q * .16, a[1] - .34, a[2]))
        for i in range(nz):
            f = (k + i * (nt + 1), k + (i + 1) * (nt + 1), e0 + i + 1, e0 + i)
            P.append(f if q > 0 else f[::-1])
        for end in (0, nz):
            e1 = len(T)
            for j in range(nt + 1):
                a = A[end * (nt + 1) + j]
                T.append((a[0] * .96, a[1] - .42, a[2]))
            for j in range(nt):
                f = (k + end * (nt + 1) + j, e1 + j, e1 + j + 1, k + end * (nt + 1) + j + 1)
                P.append(f if (q > 0) == (end == 0) else f[::-1])
    T = np.array(T)
    shade = .82 + .30 * ss(high - 1, top, T[:, 1]) + g.normal(0, .05, len(T))
    return mesh(name, [walls, gable, holes, (T, np.array(P), m['thatch'], {'col': np.repeat(shade[:, None], 3, 1)})])


def runs(name, m, lines, high, thick, sink=1.2):
    """free-standing walls along lines on the ground [(x, north), ...]"""
    V, F, U = [], [], []
    for L in lines:
        L = np.array(L, float)
        for a, b in zip(L[:-1], L[1:]):
            n = max(1, int(np.hypot(*(b - a)) / 3.2))
            for i in range(n):
                p, q = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
                y = float(max(land(np.array([p[0], q[0]]), np.array([-p[1], -q[1]]))))
                d = (q - p) / np.hypot(*(q - p))
                e, l = np.array([-d[1], d[0]]) * thick / 2, np.hypot(*(q - p))
                P = [p - e, q - e, q + e, p + e]
                k = len(V)
                V += [(c[0], y - sink, -c[1]) for c in P] + [(p[0] + (c[0] - p[0]) * .8, y + high, -(p[1] + (c[1] - p[1]) * .8)) if j in (0, 3) else (q[0] + (c[0] - q[0]) * .8, y + high, -(q[1] + (c[1] - q[1]) * .8)) for j, c in enumerate(P)]
                for j in range(4):
                    w = l if j % 2 == 0 else thick
                    o = len(V)
                    V += [V[k + j], V[k + (j + 1) % 4], V[k + 4 + (j + 1) % 4], V[k + 4 + j]]
                    U += [(i * l, 0), (i * l + w, 0), (i * l + w, high + sink), (i * l, high + sink)]
                    F.append((o, o + 1, o + 2, o + 3))
                o = len(V)
                V += [V[k + 4], V[k + 5], V[k + 6], V[k + 7]]
                U += [(i * l, 0), (i * l + l, 0), (i * l + l, thick), (i * l, thick)]
                F.append((o, o + 1, o + 2, o + 3))
    # corners of the quads only
    V, U = np.array(V), np.array(U)
    keep = np.unique(np.array(F))
    back = np.zeros(len(V), int)
    back[keep] = np.arange(len(keep))
    return mesh(name, [(V[keep], back[np.array(F)], m['wall'], {'uv': U})])


def ball(at, r, n=8):
    t, p = np.meshgrid(np.linspace(0, math.pi, n // 2 + 2), np.arange(n) / n * TAU, indexing='ij')
    V = np.stack([np.sin(t) * np.cos(p), np.cos(t), np.sin(t) * np.sin(p)], -1).reshape(-1, 3) * r + at
    F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(n // 2 + 1) for j in range(n)]
    return V, np.array(F)


def life(m):
    """who is about on the lawns: people in striped tunics, llamas grazing"""
    g = np.random.default_rng(7)
    tones = [(.42, .035, .03), (.62, .52, .36), (.06, .10, .26), (.52, .26, .05), (.30, .05, .12)]
    folk_ = []
    for i, c in enumerate(tones):
        P = [ball((0, .52, 0), (.24, .55, .20)), ball((0, .98, 0), (.27, .34, .19)), ball((.22, .86, .04), (.09, .30, .10)), ball((-.22, .86, .04), (.09, .30, .10)), ball((0, 1.50, 0), (.13, .16, .14))]
        col = [c, c, c, c, (.10, .05, .03)]
        V, F = heap(P)
        C = np.concatenate([np.tile(np.array(k), (len(p[0]), 1)) for p, k in zip(P, col)])
        band = (np.abs(V[:, 1] - .62) < .10)
        C[band] = (.66, .56, .40) if i != 1 else (.40, .04, .03)
        folk_.append(mesh('folk%d' % i, [(V, F, m['cloth'], {'col': C, 'smooth': True})]))
    beasts = []
    for i, c in enumerate([(.72, .66, .54), (.30, .16, .075), (.56, .40, .24), (.10, .07, .05)]):
        P = [ball((0, .98, 0), (.30, .33, .62), 10), ball((0, 1.42, .58), (.12, .48, .14)), ball((0, 1.86, .70), (.10, .11, .20))] + [ball((x, .38, z), (.085, .42, .09)) for x in (-.17, .17) for z in (-.42, .42)]
        V, F = heap(P)
        beasts.append(mesh('llama%d' % i, [(V, F, m['cloth'], {'col': np.tile(np.array(c), (len(V), 1)), 'smooth': True})]))

    def stand(me, x, north, turn, size=1.0):
        put(me, (x, float(land(np.array([x]), np.array([-north]))[0]) - .02, -north), turn, size, layer='city')
    for x, north, n in ((-8, 214, 3), (6, 246, 4), (-14, 262, 2), (14, 300, 5), (2, 352, 3), (-18, 398, 4), (12, 420, 3), (20, 226, 2), (-22, 318, 3)):
        for i in range(n):
            stand(folk_[int(g.integers(5))], x + g.normal(0, 1.7), north + g.normal(0, 1.9), g.uniform(0, TAU), g.uniform(.94, 1.12))
    for x, north, n in ((-4, 228, 5), (12, 270, 4), (-12, 290, 6), (4, 330, 4), (-6, 372, 5)):
        for i in range(n):
            stand(beasts[int(g.integers(4))], x + g.normal(0, 3.4), north + g.normal(0, 3.4), g.uniform(0, TAU), g.uniform(.85, 1.12))


def town(m):
    kinds = [house('h%d' % i, m, *q, 90 + i) for i, q in enumerate([(9.5, 6.4, 3.0, 4.6, 3), (7.5, 6.0, 2.8, 4.3, 2), (12.5, 7.4, 3.3, 5.4, 3), (6.0, 5.2, 2.6, 3.9, 1), (15.0, 7.8, 3.6, 5.6, 5), (8.5, 7.0, 4.6, 5.0, 3)])]
    n = 0

    def stand(x, north, kind, turn=0.0, size=1.0):
        nonlocal n
        y = float(land(np.array([x]), np.array([-north]))[0])
        put(kinds[kind], (x, y - .15, -north), turn + R.normal(0, .02), size, layer='city')
        n += 1
    # the eastern quarter: rows on every strip, courts between them
    for i, off in enumerate((31, 44.5, 58, 71.5, 85, 97)):
        north = 206 + 5 * (i % 3)
        while north < 452:
            k = int(R.choice([0, 1, 2, 3, 5], p=[.30, .22, .20, .16, .12]))
            L = (9.5, 7.5, 12.5, 6.0, 15.0, 8.5)[k]
            if R.random() < .80 and not (i == 0 and 300 < north < 330):
                stand(spine(north) + off + R.normal(0, .3), north + L / 2, k, 0 if R.random() < .5 else math.pi, R.uniform(.94, 1.06))
            north += L + R.choice([1.8, 2.6, 6.5], p=[.45, .35, .20])
    # the western one: halls and temples round the holy place, stores along the slope
    for i, off in enumerate((-33, -48, -63, -78)):
        north = 204 + 4 * i
        while north < (262, 250, 246, 240)[i]:
            k = int(R.choice([0, 1, 2, 5]))
            L = (9.5, 7.5, 12.5, 6.0, 15.0, 8.5)[k]
            stand(spine(north) + off, north + L / 2, k, math.pi / 2 if R.random() < .35 else 0)
            north += L + R.choice([2.2, 5.5])
    for x, north, k, t in ((-40, 352, 4, 0), (-52, 356, 2, 0), (-41, 380, 0, 0), (-54, 384, 1, 0), (-40, 404, 2, 0), (-16, 440, 4, math.pi / 2), (8, 446, 2, math.pi / 2), (26, 470, 0, .4), (6, 482, 1, -.3), (HILL[0], HILL[1] - 6, 3, 0)):
        stand(x, north, k, t)
    # stores on the terraces of the near slope, and the watch-house above the way
    for x, north in ((44, 96), (56, 104), (68, 112), (80, 122), (-58, 118), (-66, 134), (52, 150), (64, 160), (30, 176)):
        stand(x, north, int(R.choice([1, 3])), math.pi / 2 * (x > 0))
    # walls: along the lawns and the strips, round the courts, the town's own wall with its one gate in the south
    s_ = lambda north, off: (spine(north) + off, north)
    lines = [[s_(v, off) for v in np.arange(204, 452, 8)] for off in (25.5, 39.0, 52.5, 66.0, 79.5, 93.0)] + [[s_(v, off) for v in np.arange(204, 300, 8)] for off in (-27.5, -42.0, -57.0)] + [[s_(v, -27.5) for v in np.arange(340, 440, 8)]]
    put(runs('walls', m, lines, .75, .8), (0, 0, 0), layer='city')
    courts = []
    for off, a, b in ((32, 232, 262), (45, 268, 306), (59, 222, 246), (32, 338, 372), (45, 388, 420), (59, 330, 360), (72, 262, 290)):
        courts.append([s_(a, off - 5.2), s_(a, off + 5.2)])
        courts.append([s_(b, off - 5.2), s_(b, off + 5.2)])
    courts += [[s_(202, -96), s_(200, -60), s_(199, -30), s_(199, -7)], [s_(199, -2), s_(199, 24), s_(200, 60), s_(204, 98)]]
    put(runs('courts', m, courts, 2.5, .9), (0, 0, 0), layer='city')
    return n


def main():
    t0 = time.time()
    say = lambda *w: print(*w, 'after %d s' % (time.time() - t0), flush=True)
    out, sky, samples, scale, layers = sys.argv[1], sys.argv[2], int(sys.argv[3]), float(sys.argv[4]), sys.argv[5:]
    os.makedirs(out, exist_ok=True)
    W.begin('inca', (0, 0, 0), SUN, haze=(9500, (.46, .60, .86), (1.15, 1.02, .86)))
    m = {'land': material('land', None, .95, noise=.14, scale=.11, bump=.9), 'wall': material('wall', (.33, .305, .262), .92, noise=.16, scale=.9, bump=.10, courses=(.42, .74)), 'dark': material('dark', (.016, .013, .010), 1.0),
         'thatch': material('thatch', (.44, .285, .105), .95, noise=.26, scale=2.6, bump=.16, vary=.22)}
    m['cloth'], m['bark'] = material('cloth', None, .9), material('bark', (.16, .11, .07), .95, noise=.2, scale=3.0)
    leaf, leaf_ = [], []
    for i, c in enumerate(((.052, .095, .024), (.040, .074, .022), (.078, .110, .026), (.045, .088, .036))):
        q = material('leaf%d' % i, None, .8, noise=.22, scale=1.2, bump=.10, thin=.10)
        # the light of a crown (its corners) times its kind's green
        N, k = W.links(q)
        a = next(x for x in N if x.bl_idname == 'ShaderNodeAttribute')
        mul = N.new('ShaderNodeVectorMath')
        mul.operation = 'MULTIPLY'
        own = N.new('ShaderNodeAttribute')
        own.attribute_type, own.attribute_name = 'INSTANCER', 'tint'
        sc = N.new('ShaderNodeVectorMath')
        sc.operation = 'MULTIPLY'
        sc.inputs[1].default_value = c
        k.new(own.outputs['Color'], sc.inputs[0])
        k.new(sc.outputs[0], mul.inputs[1])
        to = [l.to_socket for l in a.outputs['Color'].links]
        k.new(a.outputs['Color'], mul.inputs[0])
        for s in to:
            k.new(mul.outputs[0], s)
        leaf_.append(q)
        leaf.append(crown('c%d' % i, 11 + i, q))
    want = lambda *n: any(l in n for l in layers)
    if want('city', 'peak'):
        az = np.linspace(-66, 66, 2300)
        put(ground(m, az, np.concatenate([np.geomspace(22, 60, 70), np.arange(60.5, 330, .62), np.geomspace(330.5, 760, 320)]), 'near'), layer='city')
        d = np.concatenate([np.geomspace(752, 860, 60), np.arange(861.5, 1130, 1.5), np.geomspace(1133, 8900, 420)])
        put(ground(m, np.linspace(-66, 66, 2000), d, 'far'), layer='peak')
        wild = lambda x, n: (np.abs(x - spine(n)) > knots(n, NS, HALF) + 46) | (n > 500) & (np.abs(x) > 6)
        say('trees', woods(leaf, 60000, (-64, 64, 60, 745), 4.2, wild, 'city'), woods(leaf, 42000, (-16, 20, 760, 1180), 4.6, layer='peak', steep=.33), woods(leaf, 90000, (-64, 64, 900, 2900), 7.5, layer='peak', steep=.40))
        say('houses', town(m))
        life(m)
        one = crown('pisonay', 5, leaf_[1], 1.0)                                # the one tree of the great lawn
        g = np.random.default_rng(3)
        a, r = g.uniform(0, TAU, 26), np.sqrt(g.random(26)) * 3.7
        y0 = float(land(np.array([9.0]), np.array([-318.0]))[0])
        scatter(one, np.stack([9 + np.cos(a) * r, y0 + 3.0 + 1.9 * np.sqrt(np.maximum(0, 1 - (r / 3.9) ** 2)) + g.normal(0, .3, 26), -318 + np.sin(a) * r], 1), g.uniform(0, TAU, 26), g.uniform(1.0, 1.7, 26), g.uniform(.85, 1.25, (26, 1)) * np.array([[1.2, 1.15, .85]]), layer='city')
        put(mesh('trunk', [(*tube([(9, y0 - .5, -318), (9.3, y0 + 1.6, -318.2), (8.8, y0 + 3.6, -317.8)], .42), m['bark'])]), layer='city')
    for side, (a, b) in (('east', (58, 184)), ('west', (-184, -58))):
        if want(side):
            d = np.concatenate([np.geomspace(14, 700, 330), np.geomspace(703, 1500, 260), np.geomspace(1505, 8900, 420)])
            put(ground(m, np.linspace(a, b, 1700), d, side), layer=side)
            say('trees', woods(leaf, 60000, (a, b, 45, 900), 4.4, lambda x, n: np.abs(x - spine(n)) > knots(n, NS, HALF) + 40, side), woods(leaf, 100000, (a, b, 700, 2700), 7.5, layer=side, steep=.40))
    W.light(sky + '/sky.npy', 9.6, (1, .82, .62), .03)
    for l in layers:
        W.render(out, l, samples, scale)
        W.render(out, l, 1, scale, far=True)
        say(l)


main()
