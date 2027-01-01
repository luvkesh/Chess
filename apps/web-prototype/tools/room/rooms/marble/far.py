"""The garden round the marble hall on a summer's noon, seen through its glass and between its columns:
    /opt/bv/bin/python rooms/marble/far.py OUT SKY SAMPLES SCALE LAYERS PARTS     PARTS holds the folders of modelled parts
Layers (far.json): front, the wood of evergreen oaks behind the Winged Victory with an avenue on either side of her, a
round temple at the end of the left one, the great fountain in the right; west, the parterre of clipped box, the lake, the
villa and its village on the other shore; east, the rest of the garden behind our back.
All is told in metres from the table, the garden's ground at 0; the hall stands a little higher, on a terrace."""
import json, math, os, struct, sys
import numpy as np
import bpy
here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(here, '../..')]
import sdf as S
import vista as W
from surfaces import ss
from vista import BIG, FINE, TAU, Kit, f32, heap, look, material, mesh, shaft, slabs, spun, tube

U, BASE, EYE = 5.5, -10.6, (0.0, 5.5, 0.0)
SUN = np.array((.50, .72, .48))
R = np.random.default_rng(1789)
LAKE = -2.6


def put(me, x, y, z, turn=0.0, size=1.0, layer='both', lean=(0, 0)):
    s = tuple(q * U for q in size) if isinstance(size, tuple) else size * U
    return W.put(me, (x * U, BASE + y * U, z * U), turn, s, lean, layer=layer)


def many(me, P, turn, size=1.0, tint=(1, 1, 1), layer='both'):
    P = np.asarray(P, float).reshape(-1, 3)
    return W.scatter(me, P * U + [0, BASE, 0], turn, np.asarray(size) * U, tint, layer)


def spot(az, d):
    a = np.radians(az)
    return np.sin(a) * d, -np.cos(a) * d


# ---- the land -------------------------------------------------------------------------------------------------------
AZ = np.array([-180, -150, -125, -100, -75, -58, -40, -22, 0, 22, 45, 75, 110, 150, 180.0])
AT = np.array([0, 84, 96, 128, 260, 520, 900, 1500, 2400, 3600, 5600, 9000.0])
UPS = np.array([                                              # how high it lies at each distance, for each direction
    [0, 0, 0, 0, 2, 8, 24, 60, 130, 260, 420, 500], [0, 0, -.4, 0, 0, 4, 20, 70, 190, 330, 520, 640], [0, 0, -1.7, -3.4, -6, -9, -9, 40, 260, 470, 760, 900],
    [0, 0, -1.7, -3.4, -6, -9, -9, 30, 210, 520, 980, 1180], [0, 0, -1.7, -3.4, -6, -9, -8, 60, 290, 430, 700, 860], [0, 0, -.4, 0, -5, -6, 12, 90, 210, 330, 620, 900],
    [0, 0, 0, 0, 1, 10, 34, 80, 170, 330, 640, 960], [0, 0, 0, 0, 4, 22, 40, 74, 190, 420, 760, 1020], [0, 0, 0, 0, 3, 14, 30, 66, 150, 360, 700, 900],
    [0, 0, 0, 0, 2, 10, 36, 96, 220, 380, 560, 740], [0, 0, 0, 0, 2, 12, 40, 90, 200, 330, 520, 640], [0, 0, 0, 0, 2, 12, 36, 80, 160, 280, 420, 520],
    [0, 0, 0, 0, 2, 10, 30, 70, 140, 250, 400, 480], [0, 0, 0, 0, 2, 9, 26, 62, 130, 240, 400, 480], [0, 0, 0, 0, 2, 8, 24, 60, 130, 260, 420, 500.0]], float)
LEVEL = [(-84, 1080, 11.0, 60, 150), (-104, 1090, 7.0, 95, 210)]                 # where the villa and its village stand: how high above the lake, how wide


def land(x, z):
    x, z = np.asarray(x, float), np.asarray(z, float)
    d, a = np.hypot(x, z), np.degrees(np.arctan2(x, -z))
    i = np.clip(np.searchsorted(AZ, a, side='right') - 1, 0, len(AZ) - 2)
    t = (a - AZ[i]) / (AZ[i + 1] - AZ[i])
    t = t * t * (3 - 2 * t)
    col = np.stack([np.interp(d, AT, UPS[k]) for k in range(len(AZ))])
    h = np.take_along_axis(col, i[None], 0)[0] * (1 - t) + np.take_along_axis(col, i[None] + 1, 0)[0] * t
    k = ss(300, 1600, d)
    h = h + (look(BIG, x, z, 1900) * 26 + look(BIG, z, x, 760) * 11 + look(FINE, x, z, 900) * 8) * k * np.minimum(1 + d / 2600, 3.2) * ss(-20, 60, h)
    for az, r, up, w0, w1 in LEVEL:
        X, Z = spot(az, r)
        k = ss(w1, w0, np.hypot(x - X, z - Z))
        h = h * (1 - k) + (LAKE + up + .10 * (d - r)) * k
    return h + look(FINE, x, z, 60) * .10 * ss(100, 200, d)


def ground(m):
    a = np.radians(np.linspace(-180, 180, 901))
    d = np.concatenate([np.linspace(6, 130, 170), np.geomspace(131, 8800, 190)])
    X, Z = np.sin(a)[None] * d[:, None], -np.cos(a)[None] * d[:, None]
    Y = land(X, Z)
    n = len(a)
    i = (np.arange(len(d) - 1)[:, None] * n + np.arange(n - 1)[None]).reshape(-1)
    r = np.hypot(X, Z)
    n1, n2, n3 = look(BIG, X, Z, 140), look(FINE, X, Z, 40), look(FINE, Z, X, 11)
    lawn = np.array((.078, .148, .030)) * (1 + .16 * n1 + .10 * n2 + .08 * n3)[..., None]
    lawn = lawn * (1 + .10 * np.sign(np.sin(X * math.pi / 3.0)) * ss(170, 90, r))[..., None]                  # mown in stripes
    hay = np.array((.23, .22, .080)) * (1 + .15 * n2)[..., None]
    q = ss(.1, 1.2, look(BIG, X, Z, 620) + .4 * n1)[..., None] * ss(160, 420, r)[..., None] * .75
    c = lawn * (1 - q) + hay * q
    wood = ss(-.1, .5, look(BIG, X, Z, 1500) + .3 * look(BIG, Z, X, 420) + ss(900, 2600, r) * .5)[..., None] * ss(420, 900, r)[..., None]      # far woods are drawn, not planted
    c = c * (1 - wood) + np.array((.034, .066, .022)) * (1 + .35 * look(FINE, X, Z, 130) + .3 * look(FINE, X, Z, 47))[..., None] * wood
    rock = ss(520, 900, Y + 60 * n1)[..., None]
    c = c * (1 - rock) + np.array((.30, .28, .25)) * rock
    g = np.zeros(X.shape)                                                      # gravel: the walks
    for w in WALKS(X, Z):
        g = np.maximum(g, w)
    c = c * (1 - g[..., None]) + np.array((.56, .49, .37)) * (1 + .05 * n3)[..., None] * g[..., None]
    beach = (ss(LAKE + 1.6, LAKE + .2, Y) * ss(100, 130, r))[..., None]
    c = c * (1 - beach) + np.array((.36, .32, .24)) * beach
    put(mesh('land', [(np.stack([X, Y, Z], -1).reshape(-1, 3), np.stack([i, i + 1, i + n + 1, i + n], 1), m['land'], {'col': c.reshape(-1, 3), 'smooth': True})]), 0, 0, 0)
    a = np.radians(np.linspace(-178, -40, 90))
    r2 = np.geomspace(88, 2400, 60)
    V = np.stack([np.sin(a)[None] * r2[:, None], np.full((60, 90), LAKE), -np.cos(a)[None] * r2[:, None]], -1).reshape(-1, 3)
    i = (np.arange(59)[:, None] * 90 + np.arange(89)[None]).reshape(-1)
    put(mesh('lake', [(V, np.stack([i, i + 1, i + 91, i + 90], 1), m['lake'])]), 0, 0, 0)


AV = math.radians(15)                                           # two avenues part from the hall like the toes of a goose, this far from north
P0, P1, PX0, PX1 = -30.0, 26.0, -84.0, -14.0                    # the parterre in the west


def lane(x, z, s):
    """how far along and across the left (-1) or right (1) avenue"""
    return x * s * math.sin(AV) - z * math.cos(AV), x * math.cos(AV) + z * s * math.sin(AV)


def on(s, a, c):
    """the place `a` along it, `c` across"""
    return s * a * math.sin(AV) + c * math.cos(AV), -a * math.cos(AV) + s * c * math.sin(AV)


FOUNT, SHRINE = 104.0, 236.0                                    # how far the great fountain is on the right, the temple on the left


def WALKS(x, z):
    e = .25
    way = lambda s, end: (lambda a, c: ss(9, 9.5, a) * ss(end, end - .5, a) * ss(3.4 + e, 3.4 - e, np.abs(c)))(*lane(x, z, s))
    box = lambda x0, x1, z0, z1: ss(x0 - e, x0 + e, x) * ss(x1 + e, x1 - e, x) * ss(z0 - e, z0 + e, z) * ss(z1 + e, z1 - e, z)
    ring = lambda cx, cz, r0, r1: ss(r0 - e, r0 + e, np.hypot(x - cx, z - cz)) * ss(r1 + e, r1 - e, np.hypot(x - cx, z - cz))
    return [way(-1, SHRINE - 20), way(1, 420), box(-90, 90, -20, -13.5), box(-90, 90, 29, 34), box(-7, 7, -20, 34) * 0, box(PX0 - 4, PX0, P0, P1), box(-20, 20, 14, 60),
            box(-92, PX1, -4.0, 0.0), ring(-46, -2, 0, 13), ring(*on(1, FOUNT, 0), 0, 17), ring(*on(-1, SHRINE, 0), 0, 27), box(PX1 - 1, -8, -14, 34), box(-22, -18, 30, 120), box(18, 22, 30, 120)]


# ---- what grows -----------------------------------------------------------------------------------------------------
def leaves(heads, n, w, squash, seed, lo, hi, top=.45):
    """clumps of leaves: heads (centre, radius); each leaf a crooked triangle"""
    rng = np.random.default_rng(seed)
    V, C = [], []
    for c, s in heads:
        d = rng.normal(0, 1, (n, 3))
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        p = np.asarray(c) + d * (s * rng.uniform(.55, 1.06, n) ** .55)[:, None] * [1, squash, 1]
        a, b = rng.normal(0, 1, (n, 3)), rng.normal(0, 1, (n, 3))
        V.append(np.stack([p + a * w, p + b * w, p - a * w * .8 - b * w * .5], 1).reshape(-1, 3))
        C.append(np.repeat((1 + top * d[:, 1]) * rng.uniform(.82, 1.18, n), 3))
    V, C = np.concatenate(V), np.concatenate(C)
    t = np.array(lo)[None] + (np.array(hi) - np.array(lo))[None] * ss(V[:, 1].min(), V[:, 1].max(), V[:, 1])[:, None]
    return V, np.arange(len(V)).reshape(-1, 3), t * C[:, None]


def pine(name, seed, m, h, r):
    """a stone pine: a bare trunk that forks high up under a flat dark parasol"""
    rng = np.random.default_rng(seed)
    b = rng.normal(0, .05 * h, 2)
    top = np.array((b[0], h * .70, b[1]))
    P = [tube([(0, -.3, 0), (b[0] * .3, h * .3, b[1] * .2), top], [h * .030, h * .024, h * .018], 8)]
    heads = []
    for i in range(15):
        a, q = i * 2.4 + rng.random() * .5, math.sqrt((i + .4) / 15)
        c = np.array((b[0] + math.cos(a) * q * r * .80, h * (.90 - .07 * q * q) + rng.normal(0, .012 * h), b[1] + math.sin(a) * q * r * .80))
        heads.append((c, r * rng.uniform(.26, .36)))
        P.append(tube([top, (top + c) / 2 + [0, -.03 * h, 0], c], [h * .013, h * .008, h * .004], 5))
    V, F, C = leaves(heads, 760, .016 * r + .06, .50, seed, (.020, .040, .012), (.072, .118, .030))
    return mesh(name, [(V, F, m['leaf'], {'col': C}), (*heap(P), m['pinebark'], {'smooth': True})])


def oak(name, seed, m, h, r, lo=(.026, .046, .016), hi=(.082, .122, .036), n=900):
    """an evergreen oak: dark, dense, down to the hedge at its foot"""
    rng = np.random.default_rng(seed)
    heads = [((0, h * .48, 0), r * .74)]
    for i in range(16):
        a, q = i * 2.4 + rng.random() * .6, math.sqrt((i + .4) / 16)
        heads.append(((math.cos(a) * r * .72 * q, h * (.40 + .42 * (1 - q * q) + rng.normal(0, .03)), math.sin(a) * r * .72 * q), r * rng.uniform(.34, .48)))
    V, F, C = leaves(heads, n, .055 * r ** .5, h / r * .55, seed, lo, hi)
    return mesh(name, [(V, F, m['leaf'], {'col': C}), (*tube([(0, -.4, 0), (.1, h * .3, 0), (0, h * .6, .1)], [.36, .30, .2], 7), m['bark'], {'smooth': True})])


def flame(name, seed, m, h, r):
    """a cypress: a dark flame, its twigs all pointing up, with clefts that run up it"""
    rng = np.random.default_rng(seed)
    n = 11000
    t, a = rng.random(n) ** .85, rng.random(n) * TAU
    q = r * np.minimum(1, (t / .10 + .25)) * np.clip(1 - t ** 2.1, 0, 1) ** .62
    cleft = .5 + .5 * np.sin(a * 5 + 2.2 * np.sin(t * 5 + seed) + 1.3 * np.sin(a * 2 + t * 9))
    lump = .5 + .5 * np.sin(a * 3 + seed + t * 17 + 2 * np.sin(a * 2 + t * 6))
    q = q * (.74 + .20 * cleft + .10 * lump) * (1 - .22 * rng.random(n) ** 2)
    p = np.stack([np.cos(a) * q, .05 * h + t * h * .95, np.sin(a) * q], 1)
    b = a + rng.normal(0, .9, n)
    u = np.stack([np.cos(a) * .34, np.full(n, 1.0), np.sin(a) * .34], 1) * (h * .030 * rng.uniform(.7, 1.4, n))[:, None]
    s = np.stack([-np.sin(b), 0 * a, np.cos(b)], 1) * h * .0085
    V = np.stack([p - s, p + s, p + u], 1).reshape(-1, 3)
    c = (.55 + .55 * cleft * (.6 + .4 * lump)) * rng.uniform(.75, 1.3, n) * (.85 + .25 * t)
    C = np.repeat(c, 3)[:, None] * np.array((.040, .075, .026))
    core = [(r * k * .74, h * y) for k, y in ((.35, .05), (.85, .10), (.92, .3), (.86, .5), (.68, .7), (.42, .86), (.12, .97))]
    return mesh(name, [(V, np.arange(3 * n).reshape(-1, 3), m['cypress'], {'col': C}), (*spun(core, 14), m['core'], {'smooth': True}), (*tube([(0, -.3, 0), (0, h * .10, 0)], h * .016, 7), m['bark'])])


def ribbon(line, w, h, closed=False, y0=0.0):
    """a clipped hedge along a line of (x, z): two sides and a flat top, a little narrower above"""
    P = np.asarray(line, float)
    t = np.roll(P, -1, 0) - np.roll(P, 1, 0) if closed else np.gradient(P, axis=0)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-6)
    n = np.stack([-t[:, 1], t[:, 0]], 1)
    k = len(P)
    rows = [P + n * w / 2, P + n * w * .45, P - n * w * .45, P - n * w / 2]
    ys = [y0, y0 + h, y0 + h, y0]
    V = np.concatenate([np.stack([q[:, 0], np.full(k, y), q[:, 1]], 1) for q, y in zip(rows, ys)])
    i = np.arange(k if closed else k - 1)
    j = (i + 1) % k
    F = [np.stack([a * k + i, a * k + j, (a + 1) * k + j, (a + 1) * k + i], 1) for a in range(3)]
    if not closed:
        F.append(np.array([(0, k, 2 * k, 3 * k), (k - 1, 4 * k - 1, 3 * k - 1, 2 * k - 1)]))
    return V, np.concatenate(F)


def curl(x, z, r, a0, turns, n=40):
    """a scroll that winds up"""
    t = np.linspace(0, 1, n)
    q = r * (1 - .86 * t)
    a = a0 + turns * TAU * t
    return np.stack([x + np.cos(a) * q, z + np.sin(a) * q], 1)


def parterre(m):
    """clipped box in scrolls on coloured gravel, four squares of it round the fountain, flowers in the borders, cones of yew at the corners"""
    H, B, Y = [], [], []
    for x0, x1 in ((PX0 + 1, -60.5), (-31.5, PX1 - 2)):
        for z0, z1 in ((P0 + 1, -5.5), (1.5, P1 - 1)):
            cx, cz, sx, sz = (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2
            rim = lambda k: np.array([(cx - sx + k, cz - sz + k), (cx + sx - k, cz - sz + k), (cx + sx - k, cz + sz - k), (cx - sx + k, cz + sz - k), (cx - sx + k, cz - sz + k)])
            fine = lambda P: np.concatenate([np.linspace(P[i], P[i + 1], 12)[:-1] for i in range(4)] + [P[:1] * 0 + P[4:5]])
            H += [ribbon(fine(rim(.3)), .55, .62), ribbon(fine(rim(2.3)), .42, .48)]
            B.append((cx - sx + 2.6, cx + sx - 2.6, .02, .05, cz - sz + 2.6, cz + sz - 2.6))
            for i, (a, b) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
                px, pz = cx + a * sx * .42, cz + b * sz * .42
                H.append(ribbon(curl(px, pz, min(sx, sz) * .36, math.atan2(-b, -a) + .4, 1.6 * a * b), .38, .42))
                H.append(ribbon(curl(px + a * sx * .26, pz + b * sz * .24, min(sx, sz) * .17, math.atan2(b, a), -1.3 * a * b), .34, .40))
                Y.append((cx + a * (sx - 1.3), cz + b * (sz - 1.3)))
            H.append(ribbon([(cx + math.cos(t) * 1.7, cz + math.sin(t) * 1.7) for t in np.linspace(0, TAU, 24)], .4, .5))
            Y.append((cx, cz))
            k = 7000                                          # flowers between the two hedges
            u, s = R.uniform(0, 4, k), R.normal(1.3, .28, k)
            e = np.floor(u).astype(int)
            f = u - e
            px = np.select([e == 0, e == 1, e == 2, e == 3], [cx - sx + f * 2 * sx, cx + sx - s, cx + sx - f * 2 * sx, cx - sx + s])
            pz = np.select([e == 0, e == 1, e == 2, e == 3], [cz - sz + s, cz - sz + f * 2 * sz, cz + sz - s, cz + sz - f * 2 * sz])
            col = np.array(((.72, .70, .66), (.62, .30, .42), (.30, .20, .55), (.72, .52, .08)))[(np.floor(u * 9).astype(int)) % 4]
            many(m['rose'], np.stack([px, .26 + .16 * R.random(k), pz], 1), 0 * u, R.uniform(.05, .10, k), col)
    put(mesh('box', [(*heap(H), m['box'])]), 0, 0, 0)
    put(mesh('beds', [(*slabs(B)[:2], m['pink'])]), 0, 0, 0)
    cone = mesh('yew', [(*spun([(0, -.05), (.92, 0), (.86, .5), (.55, 1.8), (.20, 3.0), (0, 3.3)], 20), m['yew'], {'smooth': True})])
    for i, (x, z) in enumerate(Y):
        put(cone, x, 0, z, i, .92)


# ---- what is built --------------------------------------------------------------------------------------------------
def read(f):
    b = open(f, 'rb').read()
    n = struct.unpack('<I', b[4:8])[0]
    J, base = json.loads(b[8:8 + n]), 8 + n
    t = lambda a, d: np.frombuffer(b, d, a[1], base + a[0])
    V, F, at = [], [], 0
    for g in J['groups']:
        v = t(g['pos'], '<f4').reshape(-1, 3)
        V.append(v)
        F.append(t(g['idx'], '<u4').reshape(-1, 3).astype(np.int64) + at)
        at += len(v)
    return np.concatenate(V), np.concatenate(F)


def temple(m, n=10, r=4.6, h=6.6):
    """a round temple: three steps, columns, a dome with a ball on it"""
    P = [spun([(0, -2.0), (r + 2.0, -2.0), (r + 2.0, .25), (r + 1.55, .25), (r + 1.55, .5), (r + 1.1, .5), (r + 1.1, .75), (0, .75)], 48)]
    for i in range(n):
        a = i / n * TAU
        v, f, *_ = shaft(.40, .34, h, 24, 12, 4)
        P.append((np.asarray(v) + [math.cos(a) * r, .95, math.sin(a) * r], f))
        for y, q, e in ((.75, .56, .2), (.95 + h, .50, .35)):
            v, f = spun([(0, 0), (q, 0), (q * 1.05, e), (0, e)], 14)
            P.append((v + [math.cos(a) * r, y, math.sin(a) * r], f))
    y = 1.3 + h
    P.append(spun([(r - .55, y), (r + .6, y), (r + .6, y + .8), (r + 1.0, y + .85), (r + 1.0, y + 1.15), (r + .3, y + 1.2), (r + .2, y + 1.8)] + [(math.cos(t) * (r + .2), y + 1.8 + math.sin(t) * (r - .5)) for t in np.linspace(.05, 1.50, 12)] + [(.18, y + 1.3 + r), (.45, y + 1.7 + r), (.35, y + 2.2 + r), (0, y + 2.4 + r)], 48))
    P.append(spun([(r - .55, y + 1.0), (r - .55, y)], 48))
    return mesh('temple', [(*heap(P), m['marble'])])


def fountain(m, r, tiers, jet, ring):
    """basins one above the other, and the water: one tall jet, a ring of bows"""
    P = [spun([(r + .55, 0), (r + .55, .62), (r + .30, .78), (r + .02, .74), (r, .40)], 64)]
    q, y = r, .5
    for w, h in tiers:
        P.append(spun([(w * .16, y - .3), (w * .20, y + h * .5), (w * .13, y + h * .8), (w * .30, y + h * .88), (w * .86, y + h * 1.0), (w, y + h * 1.10), (w * .96, y + h * 1.13), (w * .8, y + h * 1.06), (0, y + h * 1.04)], 32))
        y += h * 1.05
    WT = []
    rng = np.random.default_rng(7)
    drops = lambda c, s: WT.append((np.stack([c - s[:, None] * [1, 0, 0], c + s[:, None] * [1, 0, 0], c + s[:, None] * [0, 2.2, 0]], 1).reshape(-1, 3), np.arange(3 * len(c)).reshape(-1, 3)))
    k = 5200
    t = rng.random(k) ** .7
    a = rng.random(k) * TAU
    w = .05 * jet * (.12 + 1.1 * t ** 2) * np.sqrt(rng.random(k))
    fall = rng.random(k) < .55
    hy = np.where(fall, y + jet * (1 - .75 * t ** 2 * rng.random(k)), y + jet * t)
    w = np.where(fall, .075 * jet * (.3 + 1.0 * (1 - (hy - y) / jet)) * np.sqrt(rng.random(k)), w * .45)
    drops(np.stack([np.cos(a) * w, hy, np.sin(a) * w], 1), .018 * jet ** .5 * rng.uniform(.5, 1.5, k))
    for i in range(ring):
        b = i / ring * TAU
        k = 420
        t = rng.random(k)
        x = r * (.92 - .62 * t)
        yy = .5 + 4 * t * (1 - t) * r * .42 + .35 * t
        c = np.stack([np.cos(b) * x, yy, np.sin(b) * x], 1) + rng.normal(0, .02 + .05 * t[:, None], (k, 3))
        drops(c, .035 * rng.uniform(.5, 1.4, k))
    return mesh('fountain', [(*heap(P), m['marble'], {'smooth': False}), (*spun([(0, .5), (r, .5)], 64), m['pool']), (*heap(WT), m['drops'])])


def balustrade(m, x0, x1, step=.42, pier=3.6):
    """along x, a metre high"""
    P = [slabs([(x0, x1, 0, .22, -.20, .20), (x0, x1, .82, 1.0, -.22, .22)])[:2]]
    n = max(1, round((x1 - x0) / pier))
    piers = np.linspace(x0, x1, n + 1)
    P.append(slabs([(p - .24, p + .24, 0, 1.06, -.25, .25) for p in piers])[:2])
    b = [(.07, .22), (.10, .27), (.05, .34), (.115, .50), (.055, .70), (.09, .77), (.07, .82)]
    for a, c in zip(piers[:-1], piers[1:]):
        for x in np.linspace(a + .24, c - .24, max(2, round((c - a - .5) / step)) + 1)[1:-1]:
            v, f = spun(b, 8)
            P.append((v + [x, 0, 0], f))
    return mesh('balustrade', [(*heap(P), m['marble'])])


def windows(k, x0, x1, y, w, h, n, z, stuff='shut'):
    for x in np.linspace(x0, x1, n):
        k.add('dark', (x - w / 2, x + w / 2, y, y + h, z, z + .03)).add('trim', (x - w / 2 - .18, x + w / 2 + .18, y - .16, y, z, z + .16), (x - w / 2 - .18, x + w / 2 + .18, y + h, y + h + .2, z, z + .16))
        if stuff:
            k.add(stuff, (x - w - .02, x - w / 2 - .02, y, y + h, z, z + .06), (x + w / 2 + .02, x + w + .02, y, y + h, z, z + .06))


def roof(k, x0, x1, y, z0, z1, up, over=.6, stuff='tile'):
    a, b, c, d = x0 - over, x1 + over, z0 - over, z1 + over
    r = min(b - a, d - c) / 2
    V = np.array([(a, y, c), (b, y, c), (b, y, d), (a, y, d), (a + r, y + up, c + r), (b - r, y + up, d - r)] if b - a >= d - c else [(a, y, c), (b, y, c), (b, y, d), (a, y, d), (a + r, y + up, c + r), (b - r, y + up, d - r)], float)
    k.shape(stuff, V, np.array([(0, 4, 1, 1), (1, 4, 5, 2), (2, 5, 3, 3), (3, 5, 4, 0)]), smooth=False)


def villa(m):
    """on the other shore: three floors, a loggia, a low tower, a flight of steps down to the water"""
    k = Kit(m)
    k.add('cream', (-17, 17, 0, 12.5, -12, 0), (-5.5, 5.5, 12.5, 16.5, -9, -1)).add('trim', (-17.3, 17.3, 0, .8, -12.3, .3), (-17.3, 17.3, 4.6, 4.9, -12, .28), (-17.6, 17.6, 12.3, 12.9, -12.6, .6), (-5.8, 5.8, 16.3, 16.8, -9.3, -.7), *[(x - .4, x + .4, 0, 12.4, 0, .22) for x in (-16.7, -6.2, 6.2, 16.7)])
    for y, h in ((1.1, 2.7), (5.6, 3.2), (9.6, 2.0)):
        for x0, x1, n in ((-15, -8, 3), (8, 15, 3)):
            windows(k, x0, x1, y, 1.3, h, n, .02)
    windows(k, -4, 4, 9.6, 1.3, 2.0, 3, .02)
    windows(k, -3.6, 3.6, 13.3, 1.2, 1.9, 4, -.98)
    k.add('dark', (-5.4, 5.4, 1.0, 8.6, .01, .06))
    for x in np.linspace(-5.4, 5.4, 6):
        v, f, *_ = shaft(.36, .30, 7.2, 18, 9, 4)
        k.shape('trim', np.asarray(v) + [x, .8, 2.6], f)
    k.add('trim', (-6.2, 6.2, 8.0, 9.2, -.2, 3.2), (-6.4, 6.4, 9.2, 9.5, -.2, 3.4), (-6.6, 6.6, 0, .8, 0, 3.6))
    roof(k, -17, 17, 12.9, -12, 0, 3.4)
    roof(k, -5.5, 5.5, 16.8, -9, -1, 1.9)
    for i in range(3):                                        # terraces down to the lake
        k.add('trim', (-30 + i * 2, 30 - i * 2, -2.4 * (i + 1) - 1, -2.4 * i - .1, 5 + i * 7, 5.6 + i * 7), (-30 + i * 2, 30 - i * 2, -2.4 * i - .1, -2.4 * i + .8, 5.1 + i * 7, 5.3 + i * 7)).add('green', (-30 + i * 2, 30 - i * 2, -2.4 * (i + 1) - 1.2, -2.4 * (i + 1) + .02, 5 + i * 7, 12 + i * 7))
        k.add('trim', *[(-3, 3, -2.4 * i - .3 * j - .3, -2.4 * i - .3 * j, 5.6 + i * 7 + .5 * j, 6.1 + i * 7 + .5 * j) for j in range(8)])
    k.add('trim', (-32, 32, -14, -8.2, 25.5, 26.2))
    return k.mesh('villa')


def village(m):
    """ochre houses heaped on the shore round a bell tower"""
    k = Kit(m)
    rng = np.random.default_rng(12)
    cols = ('cream', 'ochre', 'rosy', 'cream', 'ochre')
    for i in range(34):
        x, row = rng.uniform(-62, 62), i % 4
        w, d, h = rng.uniform(6, 11), rng.uniform(7, 9), rng.uniform(6, 11)
        y, z = row * 5.2 - 1, -row * 12 + rng.uniform(-2, 2)
        k.add(cols[i % 5], (x - w / 2, x + w / 2, y - 6, y + h, z - d, z))
        windows(k, x - w / 2 + 1.4, x + w / 2 - 1.4, y + 1.2, .9, 1.5, 3, z + .02)
        windows(k, x - w / 2 + 1.4, x + w / 2 - 1.4, y + h - 2.6, .9, 1.5, 3, z + .02)
        roof(k, x - w / 2, x + w / 2, y + h, z - d, z, 1.7)
    k.add('ochre', (8, 13, 0, 31, -30, -25)).add('trim', (7.7, 13.3, 22, 22.5, -30.3, -24.7), (7.7, 13.3, 30.6, 31.3, -30.3, -24.7)).add('dark', (9.4, 11.6, 24, 29, -25.0, -24.96), (13.0, 13.04, 24, 29, -28.6, -26.4))
    k.shape('tile', np.array([(7.6, 31.3, -30.4), (13.4, 31.3, -30.4), (13.4, 31.3, -24.6), (7.6, 31.3, -24.6), (10.5, 39, -27.5)], float), np.array([(0, 4, 1, 1), (1, 4, 2, 2), (2, 4, 3, 3), (3, 4, 0, 0)]), smooth=False)
    k.add('trim', (-66, 66, -9, -6, .8, 1.6))
    return k.mesh('village')


def boat(m):
    V, F = spun([(0, 0), (1, 0)], 4)
    t = np.linspace(-1, 1, 13)
    rows = [np.stack([w * np.sqrt(np.clip(1 - t * t, 0, 1)) * 1.1, np.full(13, y) + .35 * t * t, t * 3.6], 1) for w, y in ((-1, .8), (-.7, 0), (0, -.25), (.7, 0), (1, .8))]
    H = np.concatenate(rows)
    i = (np.arange(4)[:, None] * 13 + np.arange(12)[None]).reshape(-1)
    sail = np.array([(0, 1.1, 1.0), (0, 7.4, .6), (0, 1.1, -3.0), (.5, 2.6, -1.0), (0, 1.0, 1.3), (0, 6.6, .9), (.4, .9, 3.6)])
    return mesh('boat', [(H, np.stack([i, i + 13, i + 14, i + 1], 1), m['hull'], {'smooth': True}), (sail, np.array([(0, 1, 3, 3), (1, 2, 3, 3), (0, 3, 2, 2), (4, 6, 5, 5)]), m['sail']), (*tube([(0, 0, .8), (0, 7.8, .8)], .06, 6), m['hull'])])


def build(parts):
    q = material
    m = {
        'land': q('land', None, 1.0, noise=.10, scale=.8), 'lake': q('lake', (.012, .050, .060), .07, noise=0, scale=.35, bump=.10), 'pool': q('pool', (.05, .13, .13), .05, scale=1.2, bump=.03),
        'leaf': q('leaf', None, .8, thin=.22, vary=.14), 'bark': q('bark', (.10, .075, .055), .95), 'pinebark': q('pinebark', (.21, .115, .070), .95, noise=.25, scale=1.2), 'cypress': q('cypress', None, .8, thin=.10, vary=.12), 'core': q('core', (.010, .020, .008), .95),
        'box': q('box', (.040, .082, .020), .9, noise=.30, scale=2.4, bump=.25), 'yew': q('yew', (.026, .054, .018), .9, noise=.30, scale=2.6, bump=.25), 'hedge': q('hedge', (.030, .062, .020), .9, noise=.32, scale=1.6, bump=.35), 'pink': q('pink', (.50, .33, .24), 1, noise=.05, scale=3), 'green': q('green', (.075, .14, .032), 1, noise=.12, scale=.6),
        'marble': q('marble', (.70, .675, .61), .55, noise=.05, scale=.7), 'cream': q('cream', (.66, .57, .40), .9, noise=.08, scale=.3), 'ochre': q('ochre', (.58, .37, .17), .9, noise=.10, scale=.3), 'rosy': q('rosy', (.56, .31, .22), .9, noise=.10, scale=.3), 'trim': q('trim', (.70, .665, .59), .8), 'tile': q('tile', (.40, .175, .085), .9, noise=.2, scale=1.3),
        'dark': q('dark', (.035, .035, .038), .4), 'shut': q('shut', (.085, .15, .11), .8), 'sail': q('sail', (.80, .77, .70), .9, thin=.4), 'hull': q('hull', (.24, .11, .05), .6),
        'bloom': W.painted(q('bloom', None, .8, thin=.25)), 'drops': q('drops', (.92, .95, .97), .35, thin=.45, glow=0), 'gold': q('gold', (.95, .62, .20), .30, metal=1),
    }
    m['rose'] = mesh('rose', [(*spun([(0, -1), (.8, -.5), (1, .2), (.5, .9), (0, 1)], 6), m['bloom'], {'smooth': True})])
    ground(m)
    parterre(m)
    # the wood behind the Victory, and an avenue of cypresses on either side of it
    oaks = [oak('oak%d' % i, 20 + i, m, h, r) for i, (h, r) in enumerate(((11.5, 5.2), (13.0, 5.8), (10.5, 4.8), (12.2, 5.0)))]
    pines = [pine('pine%d' % i, 40 + i, m, h, r) for i, (h, r) in enumerate(((17.5, 6.6), (20.5, 7.6), (15.5, 6.0)))]
    tall = [flame('cyp%d' % i, 60 + i, m, h, r) for i, (h, r) in enumerate(((13.5, 1.45), (15.5, 1.65), (12.0, 1.35)))]
    clear = lambda x, z, w: all(abs(lane(x, z, s)[1]) > w for s in (-1, 1)) and math.hypot(x - on(1, FOUNT, 0)[0], z - on(1, FOUNT, 0)[1]) > 19 + w * .3 and math.hypot(x - on(-1, SHRINE, 0)[0], z - on(-1, SHRINE, 0)[1]) > 26
    T = []
    for z in np.arange(-41, -262, -8.0):
        for x in np.arange(-118, 119, 8.0):
            x_, z_ = x + R.normal(0, 1.1), z + R.normal(0, 1.1)
            wedge = abs(math.degrees(math.atan2(x_, -z_))) < 15
            if clear(x_, z_, 11.5) and (wedge or z < -70 and abs(x_) < 60 - (z + 70) * .6):
                T.append((x_, z_))
    for i, (x, z) in enumerate(T):
        put(oaks[(i * 7 + 2) % 4], x, float(land(x, z)), z, i * 2.4, R.uniform(.82, 1.12))
    for s in (-1, 1):
        for i, a in enumerate(np.arange(31, 330 if s > 0 else SHRINE - 26, 7.4)):
            for c in (-7.0, 7.0):
                x, z = on(s, a, c)
                if s > 0 and abs(a - FOUNT) < 19:
                    continue
                put(tall[(i * 5 + int(c > 0)) % 3], x, float(land(x, z)), z, i * 1.7, R.uniform(.88, 1.10))
        for c in (-9.0, 9.0):                                  # clipped hedges behind the cypresses
            for a0, a1 in (((33, FOUNT - 18), (FOUNT + 18, 330)) if s > 0 else ((33, SHRINE - 27),)):
                q = np.linspace(a0, a1, max(2, round((a1 - a0) / 8)))
                x, z = on(s, q, c)
                v, f = ribbon(np.stack([x, z], 1), 1.0, 2.7)
                v[:, 1] += land(v[:, 0], v[:, 2])
                put(mesh('hedge', [(v, f, m['hedge'])]), 0, 0, 0)
    x, z = on(-1, SHRINE, 0)
    y = float(land(x, z))
    put(mesh('mound', [(*spun([(26, -3), (18, 1.6), (13, 4.6), (10.0, 5.6), (0, 5.6)], 48), m['green'], {'smooth': True})]), x, y, z)
    put(temple(m), x, y + 6.8, z, .15, 1.6)
    k = Kit(m)                                                 # a flight of steps up to it
    k.add('marble', *[(-3.4, 3.4, -1, .28 * (j + 1), 24 - .8 * j - .8, 24 - .8 * j) for j in range(20)])
    put(k.mesh('steps'), x, y, z, AV)
    x, z = on(1, FOUNT, 0)
    put(fountain(m, 9.0, ((4.6, 1.9), (2.6, 1.7), (1.3, 1.3)), 8.5, 18), x, float(land(x, z)), z)
    put(fountain(m, 6.4, ((3.2, 1.5), (1.7, 1.2)), 5.0, 14), -46, 0, -2)
    x, z = on(1, 420, 0)                                       # far down the right one, a column with a gilt figure on it
    y = float(land(x, z))
    v, f, *_ = shaft(1.7, 1.45, 26, 36, 18, 5)
    put(mesh('column', [(*heap([slabs([(-4, 4, -4, 3, -4, 4), (-2.6, 2.6, 3, 7, -2.6, 2.6), (-2.3, 2.3, 33.4, 34.6, -2.3, 2.3)])[:2], (np.asarray(v) + [0, 7.2, 0], f)]), m['marble'])]), x, y, z)
    # sculptures on their pedestals along the walks, no two alike side by side, and vases of flowers between them
    foot = slabs([(-.62, .62, 0, .3, -.62, .62), (-.48, .48, .3, 1.3, -.48, .48), (-.60, .60, 1.3, 1.5, -.60, .60)])
    gods = []
    for name, high, turn in (('aparts/athena', 2.3, 0), ('rparts/victory', 2.2, 0), ('rparts/lion', 1.25, 0), ('rparts/eagle', 1.5, 0), ('bparts/nike', 2.7, 0), ('rparts/trophy', 2.1, 0), ('rparts/wolf', 1.3, 0)):
        V, F = read(os.path.join(parts, name + '.part'))
        lo, hi = V.min(0), V.max(0)
        V = (V - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) * (high / (hi[1] - lo[1]))
        V = V * min(1, 1.9 / np.ptp(V[:, 2]), 1.9 / np.ptp(V[:, 0])) if name == 'rparts/lion' else V
        F = np.concatenate([F, foot[1][:, [0, 1, 2]] + len(V), foot[1][:, [0, 2, 3]] + len(V)])
        gods.append(mesh(name, [(np.concatenate([V + [0, 1.5, 0], foot[0]]), F, m['marble'], {'smooth': False})]))
    v, f = spun([(0, 0), (.34, 0), (.34, .12), (.14, .2), (.12, .34), (.40, .62), (.52, .95), (.50, 1.12), (.66, 1.22), (.62, 1.26), (0, 1.2)], 20)
    fv, ff, fc = leaves([((0, 1.42, 0), .62)], 420, .10, .75, 3, (.05, .10, .03), (.10, .17, .04))
    urn = mesh('urn', [(np.concatenate([v + [0, 1.0, 0], foot[0] * [1, .67, 1]]), np.concatenate([f, foot[1] + len(v)]), m['marble']), (fv + [0, 1.0, 0], ff, m['leaf'], {'col': fc})])
    n = 0
    for s in (-1, 1):
        for a in (27.5, 49.6, 71.8, 138.4, 168.0, 197.6):
            for c in (-5.2, 5.2):
                x, z = on(s, a, c)
                put(gods[(n * 3 + (s > 0) * 2) % 7], x, float(land(x, z)), z, (-math.pi / 2 if c > 0 else math.pi / 2) - s * AV if a > 30 else -s * AV, 1.15)
                n += 1
        for a in (38.6, 60.8, 149.6):
            for c in (-5.0, 5.0):
                x, z = on(s, a, c)
                put(urn, x, float(land(x, z)), z, n, 1.0)
    for i, x in enumerate((-24, -36, -58, -72)):
        for z in (-15.0, 30.5):
            put(gods[(i * 2 + (z > 0) * 3 + 1) % 7], x, 0, z, 0 if z < 0 else math.pi, 1.1)
        put(urn, x + 6, 0, -15, i, 1.0)
        put(urn, x + 6, 0, 30.5, i, 1.0)
    v = read(os.path.join(parts, 'bparts/nike.part'))
    put(mesh('gold', [(v[0] * .42 , v[1], m['gold'], {'smooth': True})]), *(lambda p: (p[0], float(land(*p)) + 34.6, p[1]))(on(1, 420, 0)), -AV, 1.0)
    # the west end of the parterre: a balustrade above the lake, pines, steps
    for z0, z1 in ((P0 - 44, -5.0), (1.0, P1 + 50)):
        put(balustrade(m, 0, z1 - z0), -93.5, -1.62, z1, math.pi / 2)
    for i, (x, z) in enumerate(((-90, -52), (-97, -43), (-89, -33), (-90, 34), (-88, 47), (-95, 58), (-90, 70), (-64, 62), (-47, 70), (-75, 82), (-58, 92), (-30, 84), (-103, -70), (-88, -82), (-70, -64), (-58, -78), (-112, 6 - 60), (34, 72), (52, 90), (12, 96), (-8, 110))):
        put(pines[i % 3], x, float(land(x, z)) - .2, z, i * 1.3, R.uniform(.9, 1.12))
    for z in (*np.arange(-24, -6, 6.0), *np.arange(3, 25, 6.0)):
        put(tall[1], PX0 - 1.8, 0, z, z, .55)
    put(mesh('hedge', [(*slabs([(-88, -22, 0, 3.0, -34.5, -33.2), (-88, -24, 0, 3.0, 36, 37.3), (24, 88, 0, 3.0, 36, 37.3), (-17, 17, 0, 2.2, 62, 63.2)])[:2], m['hedge'])]), 0, 0, 0)
    for i in range(60):                                        # behind the hedges in the south, and round the north-west
        az = R.uniform(140, 222)
        x, z = spot(az, R.uniform(74, 170))
        put(oaks[i % 4], x, float(land(x, z)), z, i, R.uniform(.8, 1.15))
    for s in (-1, 1):
        for i, z in enumerate(np.arange(41, 118, 7.6)):
            for x in (15.4, 24.6):
                put(tall[i % 3], s * x, 0, z, i, R.uniform(.8, 1.0))
    # the other shore
    x, z = spot(-84, 1080)
    put(villa(m), x, LAKE + 13.0, z, math.radians(84), 1.9)
    x, z = spot(-104, 1080)
    put(village(m), x, LAKE + 7.5, z, math.radians(104), 1.35)
    b = boat(m)
    for az, d, t in ((-71, 330, .5), (-92, 420, 2.2), (-97, 700, 1.0), (-118, 380, 2.6), (-77, 760, .2), (-111, 820, 1.9)):
        put(b, *(lambda p: (p[0], LAKE, p[1]))(spot(az, d)), t, 1.15)
    # woods: planted near by, a texture of single trees farther off
    P = []
    while len(P) < 5200:
        az, d = R.uniform(-180, 180), 240 + 1500 * R.random() ** .9
        x, z = spot(az, d)
        y = float(land(x, z))
        if y < LAKE + 1.5 or not clear(x, z, 12) and z < 0 or R.random() > ss(-.35, .55, float(look(BIG, x, z, 620)) + ss(500, 1200, d) * .5):
            continue
        P.append((x, y - .5, z))
    P = np.array(P)
    k = R.integers(0, 4, len(P))
    for i in range(4):
        many(oaks[i], P[k == i], R.random((k == i).sum()) * TAU, R.uniform(.8, 1.35, (k == i).sum()))
    for i in range(3):
        n = 70
        az, d = R.uniform(-180, 180, n), R.uniform(230, 900, n)
        x, z = spot(az, d)
        y = land(x, z)
        ok = (y > LAKE + 1.5) & np.array([z_ > 0 or clear(x_, z_, 13) for x_, z_ in zip(x, z)])
        many((pines[i] if i < 2 else tall[1]), np.stack([x, y, z], 1)[ok], az[ok], R.uniform(.85, 1.2, ok.sum()))


def main(out, sky, samples, scale, layers, parts):
    W.begin('marble', EYE, SUN, haze=(13000, (.46, .66, .98), (.80, .90, 1.06)))
    build(parts)
    W.light(os.path.join(sky, 'sky.npy'), 5.2, (1, .90, .74), .012, 3.0)
    os.makedirs(out, exist_ok=True)
    for l in layers:
        W.render(out, l, samples, scale)


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], int(a[2]), float(a[3]), a[4].split(','), a[5])
