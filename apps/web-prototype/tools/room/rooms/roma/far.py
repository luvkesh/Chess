"""The Colosseum from its own arena, AD 113, rendered once by Blender and hung round the table in layers (../../vista.py):
    far.py OUT SKY [samples] [scale] [layers]      SKY: skies.py's folder
    front  the far end of the arena with the gate, 124 degrees wide
    side   from there round to the imperial box behind the players; the left side is the same picture, turned over
    near   those who take part in the games, drawn up in one line across the sand
Everything here is in metres, the table at x = z = 0 and the sand at y = 0. It is wider and lower than the real one: so the
evening sky still shows over the seats from where the players look."""
import math, os, sys
import bpy
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
import folk
import sdf as S
import vista as W
from surfaces import ss
from vista import look, BIG, FINE, material, mesh, slabs, tube, heap, spun, shaft, f32, TAU

U, SAND = 5.6, -7.5                                      # units a metre; the height of the sand in the room
EYE = (0.0, 5.5, 0.0)
ZC, A, B = -62.0, 115.0, 70.0                            # the arena: its middle, half its length (z) and width (x)
SAILS = 33.0                                             # masts farther round than this, with their sails, lie on a layer of their own
EL = math.radians(5.0)
SUN = (0.0, math.sin(EL), -math.cos(EL))                 # behind the far end: it still reaches the upper seats behind the players
RND = np.random.default_rng(113)
FRONT = 1.1                                              # the light on the parade from our side


def put(me, x, y, z, turn=0.0, size=1.0, layer='both'):
    return W.put(me, (x * U, SAND + y * U, z * U), turn, size * U, layer=layer)


def many(me, P, turn, size=1.0, tint=(1, 1, 1), layer='both'):
    P = np.asarray(P, float).reshape(-1, 3)
    return W.scatter(me, P * U + [0, SAND, 0], turn, np.asarray(size) * U, tint, layer)


# ---- the ring: t runs from the far end (0) round by the right; k metres outward from the arena's edge -------------------

def ring(t, k=0.0):
    x, z = B * np.sin(t), -A * np.cos(t)
    nx, nz = np.sin(t) / B, -np.cos(t) / A
    n = np.hypot(nx, nz)
    return x + k * nx / n, ZC + z + k * nz / n, nx / n, nz / n


FINE_T = np.linspace(0, TAU, 14401)
_len = {}


def around(k):
    """how long the ring is at k, and the t of a place s metres along it from the far end"""
    if k not in _len:
        x, z, _, _ = ring(FINE_T, k)
        _len[k] = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(z)))])
    c = _len[k]
    return c[-1], lambda s: np.interp(np.asarray(s) % c[-1], c, FINE_T)


def bays(n, k):
    """n places along the ring, the same on both sides of its long axis: x, z, turn (their fronts look into the arena)"""
    L, t = around(k)
    t = t((np.arange(n) + .5) * L / n)
    x, z, nx, nz = ring(t, k)
    return x, z, np.arctan2(-nx, -nz), L / n, t


def band(profile, n=1080):
    """a profile of (k, height) swept round the ring; its pictures run on by metres"""
    t = np.linspace(0, TAU, n + 1)
    rows, run = [], 0
    V, UV = [], []
    for i, (k, h) in enumerate(profile):
        x, z, _, _ = ring(t, k)
        V.append(np.stack([x, np.full(n + 1, h), z], 1))
        if i:
            run += math.hypot(k - profile[i - 1][0], h - profile[i - 1][1])
        s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(z)))])
        UV.append(np.stack([s, np.full(n + 1, run)], 1))
    V, UV = np.concatenate(V), np.concatenate(UV)
    F = []
    for i in range(len(profile) - 1):
        a = i * (n + 1) + np.arange(n)
        F.append(np.stack([a, a + n + 1, a + n + 2, a + 1], 1))
    F = np.concatenate(F)
    return V.astype(f32), F, UV[F].reshape(-1, 2)


class Kit:
    """a thing built of boxes and other shapes, kept by what they are made of"""

    def __init__(self, M):
        self.M, self.box, self.more = M, {}, []

    def add(self, stuff, *boxes):
        self.box.setdefault(stuff, []).extend(boxes)
        return self

    def shape(self, stuff, V, F, smooth=True, **o):
        self.more.append((V, F, self.M[stuff], dict(smooth=smooth, **o)))
        return self

    def mesh(self, name):
        parts = [(v, f, self.M[s], {'uv': u}) for s, (v, f, u) in ((s, slabs(b)) for s, b in self.box.items())]
        return mesh(name, parts + self.more)


def arch(w, h, spring, z, n=14):
    """an opening's own outline as one flat face: w wide, straight up to `spring`, round over it"""
    a = np.linspace(0, math.pi, n)
    P = [(-w / 2, 0), *[(-w / 2 * math.cos(b), spring + (h - spring) * math.sin(b)) for b in a], (w / 2, 0)]
    V = np.array([(x, y, z) for x, y in P] + [(0, spring * .5, z)], f32)
    m = len(P)
    return V, np.array([(m, i, i + 1)[::-1] for i in range(m - 1)] + [(m, m - 1, 0)[::-1]])


def hoop(w, h, spring, z0, z1, wide, n=14):
    """the frame round such an opening, standing forward from z0 to z1"""
    a = np.linspace(0, math.pi, n)
    line = lambda e: [(-w / 2 - e, 0), *[(-(w / 2 + e) * math.cos(b), spring + (h - spring + e) * math.sin(b)) for b in a], (w / 2 + e, 0)]
    I, O = line(0), line(wide)
    m = len(I)
    V = np.array([(x, y, z1) for x, y in I] + [(x, y, z1) for x, y in O] + [(x, y, z0) for x, y in I] + [(x, y, z0) for x, y in O], f32)
    F = []
    for i in range(m - 1):
        F += [(i + 1, i, m + i, m + i + 1), (i, i + 1, 2 * m + i + 1, 2 * m + i), (m + i + 1, m + i, 3 * m + i, 3 * m + i + 1)]
    return V, np.array(F)


def column(kit, x, z, y0, y1, r, stuff='marble', head='gold', flutes=0):
    """base, shaft, and a head of leaves, all told from y0 to y1"""
    hb, hc = r * 1.0, r * 2.3
    v, f = spun([(r * 1.42, 0), (r * 1.45, hb * .3), (r * 1.2, hb * .45), (r * 1.3, hb * .75), (r * 1.05, hb)], 18)
    kit.shape('marble', v + [x, y0, z], f)
    v, f = shaft(r, r * .86, y1 - y0 - hb - hc, 36 if flutes else 20, flutes, 5)
    kit.shape(stuff, v + [x, y0 + hb, z], f)
    a = np.arange(24) / 24 * TAU
    P = [(r * .86, 0, 0), (r * 1.05, .34, .16), (r * .92, .38, 0), (r * 1.22, .68, .20), (r * 1.0, .72, 0), (r * 1.45, .95, .10)]
    V = np.concatenate([np.stack([(q * (1 + w * np.cos(a * 8))) * np.cos(a), np.full(24, h * hc), (q * (1 + w * np.cos(a * 8))) * np.sin(a)], 1) for q, h, w in P])
    F = np.array([(i * 24 + j, (i + 1) * 24 + j, (i + 1) * 24 + (j + 1) % 24, i * 24 + (j + 1) % 24) for i in range(len(P) - 1) for j in range(24)])
    kit.shape(head, V + [x, y1 - hc, z], F)
    kit.add('marble', (x - r * 1.5, x + r * 1.5, y1 - r * .22, y1, z - r * 1.5, z + r * 1.5))


# ---- what stands where ---------------------------------------------------------------------------------------------
H1, H2 = 3.2, 5.9                                        # the podium's wall, the first seats' foot
TIERS = [(.6, H1, 3, 1.45, .34), (5.3, H2, 17, .74, .37), (20.3, 15.4, 14, .74, .42), (32.7, 25.4, 8, .72, .44)]      # from k, height, rows, their depth and height
WEDGES = 44
CLOTHS = np.array([(.72, .68, .60), (.76, .73, .66), (.68, .62, .50), (.62, .52, .36), (.70, .50, .20), (.62, .10, .05), (.50, .05, .05), (.36, .20, .11), (.24, .14, .08), (.12, .24, .42), (.10, .34, .34), (.22, .30, .12), (.42, .14, .36), (.74, .40, .30)])
ODDS = np.array([.14, .10, .13, .10, .09, .09, .05, .08, .05, .06, .035, .035, .025, .02])
ODDS /= ODDS.sum()


def bearing(x, z):
    return np.degrees(np.arctan2(x, -z))


def crowd(M):
    """everybody: each row filled, but for the stairs, the doors, and a free place here and there"""
    P, T, K, C = [], [], [], []
    for j, (k0, h0, n, dk, dh) in enumerate(TIERS):
        for i in range(n):
            k, h = k0 + (i + 1) * dk + .18, h0 + (i + 1) * dh
            L, at = around(round(k, 3))
            m = int(L / (.60 if j else .95))
            s = (np.arange(m) + .5) * L / m + RND.uniform(-.09, .09, m)
            w = s / L * WEDGES
            keep = (np.abs(w - np.round(w)) * L / WEDGES > .72) & (RND.random(m) < (.955 if j else .85))
            if j in (1, 2):                                                                   # the doors half way up
                mid = np.abs(w - np.floor(w) - .5) * L / WEDGES
                keep &= ~((mid < 1.75) & (i >= 4) & (i <= 8))
            t = at(s)
            x, z, nx, nz = ring(t, k)
            keep &= ~((np.abs(x) < 16.0) & (z < ZC) & (k < 32)) & ~((np.abs(x) < 10.4) & (z > ZC) & (k < 13))
            x, z, nx, nz = x[keep], z[keep], nx[keep], nz[keep]
            m = len(x)
            v = RND.choice(8, m, p=(.30, .20, .09, .10, .08, .09, .08, .06))
            stand = v >= 5
            P.append(np.stack([x - nx * .10 * stand, np.full(m, h) - .16 * ~stand, z - nz * .10 * stand], 1))
            T.append(np.arctan2(-nx, -nz) + RND.normal(0, .22, m))
            K.append(v)
            c = CLOTHS[RND.choice(len(CLOTHS), m, p=ODDS)] * RND.uniform(.75, 1.12, (m, 1))
            if j == 0:
                c = np.where(RND.random((m, 1)) < .86, np.array([.74, .71, .65]), np.array([.42, .05, .12])) * RND.uniform(.92, 1.06, (m, 1))
            C.append(c)
    P, T, K, C = (np.concatenate(a) for a in (P, T, K, C))
    # where the two sides show one picture, they hold the same people
    twin = np.abs(bearing(P[:, 0], P[:, 2])) > 52
    a = ~twin | (P[:, 0] >= 0)
    P, T, K, C, twin = P[a], T[a], K[a], C[a], twin[a]
    P = np.concatenate([P, P[twin] * [-1, 1, 1]])
    T, K, C = np.concatenate([T, -T[twin]]), np.concatenate([K, K[twin]]), np.concatenate([C, C[twin]])
    poses = [dict(sit=True, arms=('knee', 'knee')), dict(sit=True, arms=('fold', 'knee'), long=False), dict(sit=True, arms=('knee', 'fold'), hair='veil'), dict(sit=True, arms=('up', 'up'), long=False),
             dict(sit=True, arms=('knee', 'wave')), dict(arms=('up', 'up'), long=False), dict(arms=('down', 'wave'), long=False), dict(arms=('wave', 'up'), hair='bun')]
    size = RND.uniform(.90, 1.06, len(P))
    for i, o in enumerate(poses):
        q = folk.person(seed=i, cell=.034, **o)
        me = mesh('fan%d' % i, [(*q['cloth'], M['robe'], {'smooth': True}), (*q['skin'], M['skin'], {'smooth': True}), (*q['hair'], M['hair'], {'smooth': True})])
        k = K == i
        many(me, P[k], T[k], size[k], C[k])
    print('people', len(P), flush=True)


FLAMES = []


def torch(x, y, z, size=1.0, layer='both'):
    FLAMES.append((x, y, z, size, layer))


def flames(M):
    """every torch and fire: small ones all alike, the great ones of four kinds"""
    small = W.blaze('flame', M['fire'], 1, 3, .16, .036)
    great = [W.blaze('blaze%d' % i, M['fire'], 10 + i, 9, .36, .026) for i in range(4)]
    for l in {q[4] for q in FLAMES}:
        a = np.array([q[:4] for q in FLAMES if q[4] == l])
        big = a[:, 3] > 1.7
        many(small, a[~big, :3], RND.random((~big).sum()) * TAU, a[~big, 3] * .62, layer=l)
        kind = np.arange(len(a)) % 4
        for i, me in enumerate(great):
            k = big & (kind == i)
            many(me, a[k, :3] - [0, .06, 0], RND.random(k.sum()) * TAU, a[k, 3] * .60, layer=l)
    print('flames', len(FLAMES), flush=True)


def build():
    m = lambda n, c, r=.8, **o: material(n, c, r, **o)
    M = {
        'stone': m('stone', (.50, .42, .32), .9, noise=.10, scale=.25, courses=(.74, 2.1)), 'seat': m('seat', (.56, .49, .39), .85, noise=.12, scale=.30),
        'marble': m('marble', (.68, .63, .55), .45, noise=.06, scale=.5), 'cream': m('cream', (.66, .57, .42), .6, noise=.08, scale=.4),
        'porphyry': m('porphyry', (.21, .045, .050), .35, noise=.10, scale=3), 'yellow': m('yellow', (.60, .38, .14), .4, noise=.12, scale=1.2), 'green': m('green', (.085, .17, .11), .4, noise=.14, scale=1.5), 'grey': m('grey', (.30, .31, .34), .45, noise=.12, scale=1.0),
        'gold': m('gold', (.82, .52, .16), .32, metal=1), 'bronze': m('bronze', (.36, .21, .09), .42, metal=1), 'red': m('red', (.42, .040, .028), .85), 'purple': m('purple', (.20, .020, .085), .85), 'wall': m('wall', (.46, .13, .070), .9, noise=.10, scale=.4),
        'dark': m('dark', (.020, .014, .010), .95), 'wood': m('wood', (.20, .11, .055), .8, noise=.12, scale=.9), 'sand': material('sand', None, .95, noise=.07, scale=1.1, bump=.012),
        'robe': W.painted(material('robe', None, .9)), 'skin': m('skin', (.40, .21, .12), .7, vary=.25), 'hair': m('hair', (.045, .028, .018), .8),
        'cloth': material('cloth', None, .85, thin=.45), 'coat': material('coat', None, .7), 'fire': W.lamp('fire', None, (230, 88, 22)), 'warm': W.lamp('warm', (1.5, .62, .16), (5.0, 2.0, .5)), 'inside': W.lamp('inside', None, (7, 3, .8)), 'hide': m('hide', (.23, .205, .19), .85, noise=.18, scale=1.6, bump=.02), 'tusk': m('tusk', (.72, .64, .48), .4),
        'horse': material('horse', None, .55),
    }

    # ---- the sand: raked, trodden, with the tracks of chariots
    a = np.linspace(-math.pi, math.pi, 721)
    d = np.concatenate([np.geomspace(6, 60, 80), np.linspace(61, 210, 150)])
    X, Z = np.sin(a)[None] * d[:, None], -np.cos(a)[None] * d[:, None]
    n = len(a)
    i = (np.arange(len(d) - 1)[:, None] * n + np.arange(n - 1)[None]).reshape(-1)
    e = np.hypot(X / B, (Z - ZC) / A)
    track = np.exp(-((np.abs(e - .80 - .012 * np.sin(np.arctan2(X, Z - ZC) * 5)) - .010) / .0035) ** 2) + .8 * np.exp(-((np.abs(e - .70 - .02 * np.sin(np.arctan2(X, Z - ZC) * 3 + 1)) - .010) / .0035) ** 2)
    c = np.array((.67, .50, .33)) * (1 + .05 * look(BIG, X, Z, 90) + .035 * look(FINE, X, Z, 34) + .05 * look(FINE, X, Z, 5))[..., None] * (1 - .26 * np.clip(track, 0, 1))[..., None]
    Y = .010 * look(FINE, X, Z, 21) + .006 * look(FINE, X, Z, 6.5) - .03 * track + .30 * ss(.985, 1.0, e)
    put(mesh('sand', [(np.stack([X, Y, Z], -1).reshape(-1, 3), np.stack([i, i + 1, i + n + 1, i + n], 1), M['sand'], {'col': c.reshape(-1, 3), 'smooth': True})]), 0, 0, 0)

    # ---- the seats
    prof = [(-.05, H1 - .02)]
    for k0, h0, n_, dk, dh in TIERS:
        P = [(k0 - .3, h0)]
        for r in range(n_):
            P += [(k0 + r * dk, h0 + r * dh), (k0 + r * dk, h0 + (r + 1) * dh)]
        P += [(k0 + n_ * dk + (2.2 if n_ != 3 else 0), h0 + n_ * dh)]
        v, f, u = band(P)
        put(mesh('tier', [(v, f, M['marble' if n_ == 3 else 'seat'], {'uv': u})]), 0, 0, 0)
    steps = {j: [] for j in range(4)}
    for j, (k0, h0, n_, dk, dh) in enumerate(TIERS):                                      # the stairs between the wedges
        for r in range(n_):
            for q in (0, 1):
                L, at = around(round(k0 + (r + q * .5) * dk, 3))
                t = at(np.arange(WEDGES) * L / WEDGES)
                x, z, nx, nz = ring(t, k0 + (r + q * .5) * dk)
                steps[j].append(np.stack([x, np.full(WEDGES, h0 + (r + q * .5) * dh), z, np.arctan2(-nx, -nz)], 1))
        a = np.concatenate(steps[j])
        k = Kit(M).add('marble', (-.55, .55, 0, dh * .5 + .02, -dk * .5, .02)).mesh('stair')
        many(k, a[:, :3], a[:, 3])
        if j in (1, 2):                                                                   # the doors half way up
            r = 4
            kk = k0 + r * dk
            L, at = around(round(kk, 3))
            t = at((np.arange(WEDGES) + .5) * L / WEDGES)
            x, z, nx, nz = ring(t, kk)
            w = Kit(M).add('marble', (-1.5, -1.15, 0, 2.35, -3.4, .15), (1.15, 1.5, 0, 2.35, -3.4, .15), (-1.6, 1.6, 2.2, 2.5, -3.4, .22)).add('dark', (-1.15, 1.15, 0, 2.2, -3.4, -.5)).add('bronze', (-1.5, 1.5, 3.1, 3.18, -.1, .0), *[(q, q + .06, 2.5, 3.1, -.1, 0) for q in np.arange(-1.5, 1.5, .3)]).mesh('door')
            many(w, np.stack([x, np.full(WEDGES, h0 + r * dh), z], 1), np.arctan2(-nx, -nz))

    # ---- the podium: marble in four colours, a grille of bronze, hangings, torches
    n1 = 120
    x, z, turn, w, t = bays(n1, 0.0)
    h = w / 2 + .03
    clear = ~((np.abs(x) < 14) & (z < ZC))
    rail = [(-h, h, 4.0, 4.08, -.12, -.04), (-h, h, 3.28, 3.33, -.11, -.05), *[(q, q + .045, 3.2, 4.0, -.10, -.055) for q in np.arange(-h, h, .22)]]
    for v, stuff in enumerate(('porphyry', 'yellow', 'green', 'grey')):
        kit = Kit(M).add('marble', (-h, h, 0, H1, -.8, 0), (-h, h, 0, .38, 0, .13), (-h, h, H1 - .30, H1, 0, .30), (-h, h, H1 - .42, H1 - .30, 0, .16), (-h - .30, -h + .30, .38, H1 - .42, 0, .17))
        kit.add('gold', (-h - .33, -h + .33, H1 - .75, H1 - .42, 0, .20), (-h + .55, h - .55, .62, .68, 0, .07), (-h + .55, h - .55, 2.40, 2.46, 0, .07), (-h + .55, -h + .61, .62, 2.46, 0, .07), (h - .61, h - .55, .62, 2.46, 0, .07))
        kit.add(stuff, (-h + .55, h - .55, .62, 2.46, 0, .045)).add('bronze', *rail)
        if v == 3:                                                                        # a grille, light behind it
            a = arch(1.7, 2.3, 1.45, .06)
            kit.shape('warm', *a, False).shape('marble', *hoop(1.7, 2.3, 1.45, 0, .16, .24), False).add('bronze', *[(q, q + .05, 0, 2.1, .07, .11) for q in np.arange(-.75, .8, .25)], *[(-.8, .8, q, q + .05, .07, .11) for q in (.5, 1.0, 1.5)])
        me = kit.mesh('podium%d' % v)
        idx = np.minimum(np.arange(n1), n1 - 1 - np.arange(n1))
        k = (idx % 4 == v) & clear
        many(me, np.stack([x[k], 0 * x[k], z[k]], 1), turn[k])
    x, z, turn, w, t = bays(n1 // 2, 0.0)
    for i in range(n1 // 2):
        if abs(x[i]) < (23 if z[i] < ZC else 14):
            continue
        nx, nz = -math.sin(turn[i]), -math.cos(turn[i])
        if min(i, n1 // 2 - 1 - i) % 2:
            put(swag(M), x[i], 0, z[i], turn[i])
    # torches on the podium's wall, and fires on its corners
    L, at = around(0.0)
    s = np.arange(n1) * L / n1
    x, z, nx, nz = ring(at(s), 0.0)
    hold = Kit(M).add('bronze', (-.05, .05, 1.5, 2.2, .16, .26)).shape('bronze', *(lambda q: (q[0] + [0, 2.15, .34], q[1]))(spun([(.03, -.35), (.05, 0), (.16, .16), (.19, .30), (.12, .28), (0, .20)], 9))).mesh('hold')
    k = np.abs(x) > np.where(z < ZC, 23, 13.8)
    k &= np.minimum(np.arange(n1), n1 - np.arange(n1)) % 4 != 3
    many(hold, np.stack([x, 0 * x, z], 1)[k], np.arctan2(-nx, -nz)[k])
    for i in np.flatnonzero(k):
        torch(x[i] - nx[i] * .34, 2.38, z[i] - nz[i] * .34, 1.15)

    # ---- the walls between the tiers
    def wall(n_, k_, h0, high, make, every, fire, size=1.1):
        x, z, turn, w, t = bays(n_, k_)
        idx = np.minimum(np.arange(n_), n_ - 1 - np.arange(n_))
        for v in range(every):
            me = make(v, w / 2 + .04, high)
            q = idx % every == v
            many(me, np.stack([x[q], np.full(q.sum(), h0), z[q]], 1), turn[q])
        L, at = around(k_)
        s = np.arange(0, n_, fire) * L / n_
        x, z, nx, nz = ring(at(s), k_)
        many(hold, np.stack([x, np.full(len(x), h0 + high * .62 - 2.2), z], 1), np.arctan2(-nx, -nz))
        for a, b, c, d in zip(x, z, nx, nz):
            torch(a - c * .34, h0 + high * .62 + .2, b - d * .34, size)

    def low(v, h, high):
        kit = Kit(M).add('marble', (-h, h, 0, high, -.4, 0), (-h, h, high - .22, high, 0, .18), (-h - .2, -h + .2, 0, high, 0, .10)).add('yellow' if v else 'porphyry', (-h + .4, h - .4, .3, high - .45, 0, .03)).add('bronze', (-h, h, high + .55, high + .62, -.2, -.12), *[(q, q + .045, high, high + .55, -.18, -.14) for q in np.arange(-h, h, .3)])
        return kit.mesh('low%d' % v)

    def mid(v, h, high):
        kit = Kit(M).add('cream', (-h, h, 0, high, -.6, 0)).add('marble', (-h, h, high - .35, high, 0, .32), (-h, h, 0, .3, 0, .12), (-h - .24, -h + .24, 0, high - .35, 0, .16)).add('gold', (-h - .27, -h + .27, high - .62, high - .35, 0, .19))
        if v == 0:
            kit.shape('dark', *arch(1.7, 2.5, 1.65, .02), False).shape('marble', *hoop(1.7, 2.5, 1.65, 0, .14, .26), False)
        elif v == 2:
            kit.shape('porphyry', *arch(1.5, 2.45, 1.7, .02), False).shape('marble', *hoop(1.5, 2.45, 1.7, 0, .14, .22), False).add('marble', (-.45, .45, 0, .5, 0, .34))
            a, f = folk.hero('standing', 5)
            kit.shape('marble', a * 1.55 + [0, .5, .20], f)
        else:
            kit.add('porphyry' if v == 1 else 'green', (-h + .7, h - .7, .55, high - .9, 0, .03)).add('marble', (-h + .6, h - .6, .47, .55, 0, .07), (-h + .6, h - .6, high - .9, high - .82, 0, .07))
        return kit.mesh('mid%d' % v)

    def high_(v, h, high):
        kit = Kit(M).add('wall', (-h, h, 0, high, -.6, 0)).add('marble', (-h, h, high - .40, high, 0, .36), (-h, h, 0, .35, 0, .12), (-h - .26, -h + .26, 0, high - .4, 0, .17)).add('gold', (-h - .29, -h + .29, high - .72, high - .4, 0, .20))
        if v % 2:
            kit.add('dark', (-.8, .8, .9, 2.7, 0, .02)).add('marble', (-.98, -.8, .75, 2.9, 0, .10), (.8, .98, .75, 2.9, 0, .10), (-1.05, 1.05, 2.7, 2.95, 0, .16), (-1.05, 1.05, .70, .90, 0, .16), (-.04, .04, .9, 2.7, 0, .05))
        else:
            kit.shape('dark', *arch(1.8, 3.1, 2.1, .02), False).shape('marble', *hoop(1.8, 3.1, 2.1, 0, .15, .26), False)
        return kit.mesh('high%d' % v)
    wall(110, 5.0, 4.22, 1.68, low, 2, 5, 1.0)
    wall(110, 20.0, 12.2, 3.2, mid, 4, 2, 1.25)
    wall(124, 32.4, 21.28, 4.12, high_, 2, 2, 1.35)

    # ---- the gallery on top: columns, a painted wall behind, the roof, the masts
    kf, hf, kc = 38.5, 28.9, 39.3
    v, f, u = band([(kf - .3, hf), (kf, hf), (kf, hf + .5), (44.2, hf + .5)])
    put(mesh('floor', [(v, f, M['marble'], {'uv': u})]), 0, 0, 0)
    n4 = 148
    x, z, turn, w, t = bays(n4, kc)
    h = w / 2 + .05
    y0, y1 = hf + .5, hf + 6.9
    for v in range(3):
        kit = Kit(M)
        column(kit, -w / 2, 0, y0, y1, .36, ('grey', 'yellow', 'grey')[v], 'marble')
        kit.add('marble', (-h, h, y1, y1 + .55, -.55, .42), (-h, h, y1 + 1.25, y1 + 1.6, -5, .85), (-h, h, y0, y0 + .9, -.12, 0)).add('yellow', (-h, h, y1 + .55, y1 + 1.25, -.5, .36)).add('wall', (-h * 1.12, h * 1.12, y0, y1, -4.9, -4.6)).add('dark', (-.7, .7, y0 + 1.2, y0 + 3.4, -4.6, -4.55)).add('gold', *[(q - .16, q + .16, y1 + .72, y1 + 1.08, .36, .42) for q in np.linspace(-h + .5, h - .5, 4)], *[(q - .10, q + .10, y1 + 1.6, y1 + 2.0, .62, .74) for q in np.linspace(-h + .3, h - .3, 7)])
        if v == 1:
            a, f = folk.hero('standing', 8)
            kit.shape('gold', a * 2.3 + [w / 2 - .02, y1 + 1.6, .2], f)
        k = np.minimum(np.arange(n4), n4 - 1 - np.arange(n4)) % 3 == v
        many(kit.mesh('gallery%d' % v), np.stack([x[k], 0 * x[k], z[k]], 1), turn[k])
    s = np.arange(0, n4, 2)
    L, at = around(kc)
    tx, tz, nx, nz = ring(at((s + .5) * L / n4), kc)
    bowl = Kit(M).shape('bronze', *(lambda q: (q[0] + [0, y0 + .9, 0], q[1]))(spun([(.16, 0), (.05, .1), (.05, .7), (.40, .95), (.46, 1.12), (.36, 1.08), (0, 1.0)], 12))).mesh('bowl')
    many(bowl, np.stack([tx, 0 * tx, tz], 1), np.arctan2(-nx, -nz))
    for a, b in zip(tx, tz):
        torch(a, y0 + 1.98, b, 1.9)
    # people between the columns
    n5 = 520
    L, at = around(40.4)
    s = (np.arange(n5) + .5) * L / n5
    px, pz, nx, nz = ring(at(s), 40.4)
    q = folk.person(arms=('down', 'fold'), hair='veil', seed=3, cell=.036)
    k = np.minimum(np.arange(n5), n5 - 1 - np.arange(n5)) * 7919 % 10 < 8
    c = CLOTHS[(np.minimum(np.arange(n5), n5 - 1 - np.arange(n5)) * 31) % len(CLOTHS)]
    many(mesh('up', [(*q['cloth'], M['robe'], {'smooth': True}), (*q['skin'], M['skin']), (*q['hair'], M['robe'])]), np.stack([px, np.full(n5, y0), pz], 1)[k], np.arctan2(-nx, -nz)[k], 1.0, c[k])
    n6, yt = 108, y1 + 1.6
    x, z, turn, w, t = bays(n6, 43.6)
    mast = Kit(M).add('marble', (-.4, .4, yt - 1.2, yt - .5, -.4, .4)).shape('wood', *tube([(0, yt - 1.5, 0), (0, yt + 3, .02), (0, yt + 9.6, .0)], [.17, .15, .10], 8)).shape('gold', *(lambda q: (q[0] + [0, yt + 9.6, 0], q[1]))(spun([(0, -.1), (.16, .1), (.10, .3), (0, .8)], 8))).shape('wood', *tube([(-.0, yt + 8.6, 0), (0, yt + 5.6, 5.4), (0, yt + 1.6, 9.0)], .035, 4)).mesh('mast')
    out = np.array([abs(bearing(p, q)) > SAILS for p, q in zip(x, z)])
    for l, k in (('both', ~out), ('sails', out)):
        many(mast, np.stack([x, 0 * x, z], 1)[k], turn[k], layer=l)
    pen = []
    for i in range(n6):                                                                  # pennants
        X, Y_ = np.meshgrid(np.linspace(0, 1, 9), np.linspace(0, 1, 4))
        j = min(i, n6 - 1 - i)
        va = np.stack([X * 2.6, yt + 9.3 - .95 * Y_ * (1 - .75 * X) - .55 * X ** 1.5 - .35 * X * .5, .22 * np.sin(X * 7 + j) * X], -1).reshape(-1, 3)
        g = (np.arange(3)[:, None] * 9 + np.arange(8)[None]).reshape(-1)
        pen.append(((va * [-1 if x[i] > 0 else 1, 1, 1] + [x[i], 0, z[i]]), np.stack([g, g + 9, g + 10, g + 1], 1), np.tile(((.55, .045, .03), (.70, .46, .12), (.55, .045, .03), (.24, .03, .12))[j % 4], (36, 1))))
    for l, k in (('both', ~out), ('sails', out)):
        some = [p for p, q in zip(pen, k) if q]
        put(mesh('pennants', [(*heap([(a, b) for a, b, _ in some]), M['cloth'], {'col': np.concatenate([c for _, _, c in some]), 'smooth': True})]), 0, 0, 0, layer=l)
    awning(M, x, z, turn, w, yt)
    gate(M)
    box(M)
    crowd(M)
    line(M)
    flames(M)


def swag(M):
    """a crimson hanging over the podium's edge, fringed with gold"""
    global _swag
    if '_swag' not in globals():
        n, m = 25, 9
        X, Y = np.meshgrid(np.linspace(-1, 1, n), np.linspace(0, 1, m))
        drop = .9 + 1.0 * (1 - X ** 2)
        x, y, z = X * 1.9, H1 + .06 - drop * Y - .10 * (1 - X ** 2) * (1 - Y), .33 + .10 * np.sin(X * 14 + Y * 1.5) * (.35 + .65 * Y) + .05 * Y
        g = (np.arange(m - 1)[:, None] * n + np.arange(n - 1)[None]).reshape(-1)
        c = np.where((Y > .88)[..., None], np.array((.80, .50, .13)), np.where((Y > .76)[..., None] & (Y < .82)[..., None], np.array((.80, .50, .13)), np.array((.50, .035, .028))))
        _swag = mesh('swag', [(np.stack([x, y, z], -1).reshape(-1, 3), np.stack([g, g + n, g + n + 1, g + 1], 1), M['cloth'], {'col': c.reshape(-1, 3), 'smooth': True})])
    return _swag


def awning(M, x, z, turn, w, yt):
    """strips of sail between the masts, drawn out over the seats behind and beside the players; furled at the far end"""
    n = len(x)
    parts = {'both': [], 'sails': []}
    for i in range(n):
        j = min(i, n - 1 - i)
        xm, zm = x[i], z[i]
        az = abs(bearing(xm, zm))
        far = 5 + 17 * ss(58, 92, az) * (.62 + .38 * math.sin(j * 1.7) ** 2) if az > 50 else 1.2
        r = np.random.default_rng(1000 + j)
        X, Y = np.meshgrid(np.linspace(-.5, .5, 9), np.linspace(0, 1, 15))
        dx, dz = math.sin(turn[i]), math.cos(turn[i])
        out = Y * far
        wide = w * (1 - out / 95)                                                        # the ring is smaller there
        hang = yt + 7.6 - .10 * out - .55 * (1 - (2 * X) ** 2) * np.minimum(1, Y * 4) - .5 * np.sin(np.pi * Y) - .04 * np.sin(Y * 40) * (Y > .8)
        if far < 2:
            hang = yt + 7.4 - .9 * Y - .25 * np.cos(X * TAU * 2)
        lx = X * wide
        P = np.stack([xm + lx * dz + out * dx, hang, zm - lx * dx + out * dz], -1).reshape(-1, 3)
        g = (np.arange(14)[:, None] * 9 + np.arange(8)[None]).reshape(-1)
        c = np.array(((.52, .045, .030), (.70, .62, .46), (.66, .40, .11), (.70, .62, .46))[j % 4])
        parts['sails' if az > SAILS else 'both'].append((P, np.stack([g, g + 9, g + 10, g + 1], 1), np.tile(c, (135, 1))))
    for l, q in parts.items():
        put(mesh('sails', [(*heap([(a, b) for a, b, _ in q]), M['cloth'], {'col': np.concatenate([c for _, _, c in q]), 'smooth': True})]), 0, 0, 0, layer=l)


def gate(M):
    """the gate of the victors at the far end, four horses in gilt bronze on top"""
    kit = Kit(M)
    z0 = 0.0
    kit.add('cream', (-10.6, -3.1, 0, 12.2, -22, 0), (3.1, 10.6, 0, 12.2, -22, 0), (-3.1, 3.1, 8.6, 12.2, -22, 0), (-10.6, 10.6, 12.2, 15.6, -9, -.2))
    v, f = hoop(6.2, 8.6, 5.5, -9, .02, .01, 24)
    kit.shape('stone', v, f, False)
    n = 24                                                                                 # the wall over the arch's shoulders
    a = np.linspace(0, math.pi, n)
    V = [(-3.1, 8.6, 0)] + [(-3.1 * math.cos(b), 5.5 + 3.1 * math.sin(b), 0) for b in a] + [(3.1, 8.6, 0)]
    kit.shape('cream', np.array(V, f32), np.array([(0, i, i + 1) for i in range(1, n // 2)] + [(n + 1, i, i + 1) for i in range(n // 2, n)] + [(0, n // 2, n + 1)])[:, ::-1], False)
    kit.shape('marble', *hoop(6.2, 8.6, 5.5, 0, .35, .62, 24), False).shape('gold', *hoop(7.5, 9.25, 5.5, 0, .28, .14, 24), False)
    kit.add('marble', (-10.9, -3.1, 0, .9, 0, .5), (3.1, 10.9, 0, .9, 0, .5), (-10.8, 10.8, 10.6, 11.3, -.4, .55), (-11.0, 11.0, 12.0, 12.5, -.4, 1.0), (-10.8, 10.8, 15.4, 15.9, -9, .35), (-10.6, 10.6, 12.5, 12.8, -.2, .5)).add('porphyry', (-10.6, 10.6, 11.3, 12.0, -.4, .40), (-6.6, 6.6, 13.1, 15.0, -.2, .06))
    kit.add('gold', (-6.8, 6.8, 12.98, 13.1, -.2, .14), (-6.8, 6.8, 15.0, 15.12, -.2, .14), (-6.8, -6.68, 13, 15.1, -.2, .14), (6.68, 6.8, 13, 15.1, -.2, .14))
    for x in (-9.6, -5.0, 5.0, 9.6):
        kit.add('marble', (x - .75, x + .75, 0, 2.3, 0, 1.75), (x - .85, x + .85, 2.0, 2.3, 0, 1.85), (x - .85, x + .85, .0, .4, 0, 1.85), (x - .62, x + .62, 10.6, 12.05, .4, 1.55), (x - .75, x + .75, 12.05, 12.5, .4, 1.75), (x - .5, x + .5, 12.5, 13.1, .5, 1.5)).add('yellow', (x - .5, x + .5, .55, 1.85, 1.75, 1.79))
        column(kit, x, .95, 2.3, 10.6, .48, 'porphyry' if abs(x) > 6 else 'yellow', 'gold')
        a, f = folk.hero('standing', int(x * 10) % 7)
        kit.shape('gold', a * 2.7 + [x, 13.1, 1.0], f)
    for s in (-1, 1):                                                                        # niches with statues, round reliefs over them
        kit.shape('porphyry', *(lambda q: (q[0] + [s * 7.3, 2.6, 0], q[1]))(arch(2.1, 4.0, 2.9, .03)), False).shape('marble', *(lambda q: (q[0] + [s * 7.3, 2.6, 0], q[1]))(hoop(2.1, 4.0, 2.9, 0, .2, .26)), False).add('marble', (s * 7.3 - .8, s * 7.3 + .8, 2.0, 2.6, 0, .7))
        a, f = folk.hero('striding', 3)
        kit.shape('marble', a * [s * 2.7, 2.7, 2.7] + [s * 7.3, 2.6, .35], f if s > 0 else f[:, ::-1])
        v, f = spun([(1.15, 0), (1.15, .16), (.95, .20), (.9, .10), (.3, .22), (0, .24)], 28)
        kit.shape('gold', np.stack([v[:, 0], v[:, 2], v[:, 1]], 1) + [s * 7.3, 8.5, 0], f[:, ::-1])
    # the way in, lit from within, and its portcullis half raised
    X, Y = np.meshgrid(np.linspace(-3.1, 3.1, 15), np.linspace(0, 8.6, 15))
    g = (np.arange(14)[:, None] * 15 + np.arange(14)[None]).reshape(-1)
    c = np.array((2.9, 1.10, .20)) * (.10 + .90 * np.exp(-((X / 2.1) ** 2 + ((Y - 1.6) / 3.0) ** 2)))[..., None]
    kit.shape('inside', np.stack([X, Y, 0 * X - 1.02], -1).reshape(-1, 3), np.stack([g, g + 1, g + 16, g + 15], 1), False, col=c.reshape(-1, 3))
    for x, k in ((-1.25, 'murmillo'), (1.25, 'thraex'), (0, 'guard')):                     # those who are to come in next
        for v, f, c in folk.soldier(k, (.2, .02, .02), .04):
            kit.shape('dark', v * .92 + [x, 0, -.3], f)
    kit.add('bronze', *[(q - .06, q + .06, 4.4, 8.6, -.75, -.62) for q in np.arange(-3, 3.1, .5)], *[(-3.1, 3.1, q, q + .1, -.76, -.61) for q in (4.6, 5.4, 6.2, 7.0, 7.8)])
    # letters: S P Q R, in gilt bronze
    from_ = [('SPQR'[i], -3.36 + i * 2.24) for i in range(4)]
    for ch, x in from_:
        kit.shape('gold', *letter(ch, x, 13.42, .10, 1.26))
    quadriga(kit, 15.9)
    # crimson cloth between the outer columns
    for s in (-1, 1):
        n, m = 61, 161
        X, Y = np.meshgrid(np.linspace(-1, 1, n), np.linspace(0, 1, m))
        P = np.stack([s * 12.4 + X * 1.35, 12.3 - 9.6 * Y - .2 * X ** 2, .7 + .14 * np.sin(X * 12 + Y * 3) * (.3 + Y)], -1).reshape(-1, 3)
        g = (np.arange(m - 1)[:, None] * n + np.arange(n - 1)[None]).reshape(-1)
        c = np.where(((Y > .95) | (np.abs(X) > .90) | (Y < .03))[..., None], np.array((.80, .50, .13)), np.array((.50, .035, .028)))
        e = np.hypot(X * 1.35, (Y - .33) * 9.6)
        q = np.arctan2(X, Y - .33)
        c = np.where((((np.abs(e - .92) < .15) & (np.sin(q * 26 + e * 9) > -.35)) | (e < .50 * (.55 + .45 * np.abs(np.cos(q * 4)))) | (np.abs(Y - .70) < .010) | (np.abs(Y - .74) < .004))[..., None], np.array((.80, .50, .13)), c)
        kit.shape('cloth', P, np.stack([g, g + n, g + n + 1, g + 1], 1), col=c.reshape(-1, 3))
        kit.add('gold', (s * 12.4 - 1.6, s * 12.4 + 1.6, 12.25, 12.4, .6, .75))
        kit.add('marble', (s * 14.9 - .9, s * 14.9 + .9, 0, 2.2, 0, 1.8), (s * 14.9 - 1.0, s * 14.9 + 1.0, 2.0, 2.3, 0, 1.9))
        v, f = spun([(.34, 0), (.12, .2), (.10, 1.6), (.22, 1.7), (.9, 2.3), (1.05, 2.7), (.85, 2.62), (0, 2.5)], 16)
        kit.shape('bronze', v + [s * 14.9, 2.3, .95], f)
    _, z, _, _ = ring(np.array([0.0]), -1.6)
    G = 1.42
    put(kit.mesh('gate'), 0, 0, float(z[0]), 0, G)
    for x, y, d, k in ((-14.9, 4.95, .95, 4.2), (14.9, 4.95, .95, 4.2), (-7.3, 12.6, .6, 1.6), (7.3, 12.6, .6, 1.6), (-3.75, 3.4, .55, 1.5), (3.75, 3.4, .55, 1.5), (-10.9, 3.4, .6, 1.5), (10.9, 3.4, .6, 1.5), (-5.6, 15.95, .0, 1.5), (5.6, 15.95, .0, 1.5)):
        torch(x * G, y * G, float(z[0]) + d * G, k * G)


def letter(ch, x, y, z, h):
    """a capital in strokes, h high"""
    q = {'S': [[(.62, .86), (.42, .98), (.18, .92), (.10, .74), (.22, .58), (.46, .46), (.62, .30), (.54, .08), (.30, .0), (.06, .12)]],
         'P': [[(.1, 0), (.1, 1)], [(.1, .98), (.44, .98), (.60, .86), (.60, .64), (.44, .52), (.1, .50)]],
         'Q': [[(.34, .98), (.10, .84), (.02, .5), (.10, .16), (.34, .02), (.58, .16), (.66, .5), (.58, .84), (.34, .98)], [(.38, .20), (.74, -.10)]],
         'R': [[(.1, 0), (.1, 1)], [(.1, .98), (.42, .98), (.58, .86), (.58, .66), (.42, .54), (.1, .52)], [(.34, .52), (.66, 0)]]}[ch]
    return heap([tube([(x - .35 * h + a * h, y + b * h, z) for a, b in s], .075 * h, 5) for s in q])


def horse(p, way=1.0):
    """a horse with a lifted foreleg, facing +z, 1 high at the shoulder"""
    q = p.copy()
    q[:, 0] = np.abs(p[:, 0])
    d = S.egg(p, (0, .72, .0), (.17, .205, .46))
    d = S.smin(d, S.egg(p, (0, .75, .34), (.155, .20, .20)), .08)
    d = S.smin(d, S.egg(p, (0, .77, -.34), (.165, .20, .21)), .08)
    d = S.smin(d, S.bar(p, (0, .82, .42), (0, 1.18, .62), .125, .075), .08)
    d = S.smin(d, S.bar(p, (0, 1.20, .62), (0, 1.02, .86), .080, .048), .05)
    d = S.smin(d, S.bar(q, (.035, 1.27, .60), (.045, 1.35, .59), .022, .008), .02)
    d = np.minimum(d, np.maximum(S.smin(S.bar(p, (0, 1.28, .56), (0, .92, .32), .070, .055), S.bar(p, (0, 1.30, .64), (0, 1.26, .56), .03, .05), .03), np.abs(p[:, 0]) - .025))
    for s, z, kx in ((-1, .36, 1), (1, .36, 0), (-1, -.36, 0), (1, -.36, 1)):
        side = np.where(np.sign(p[:, 0]) == s, 0, 9)
        if z > 0:
            leg = S.bar(p, (s * .09, .62, z), (s * .09, .36, z + (.24 if kx else .02)), .070, .040)
            leg = S.smin(leg, S.bar(p, (s * .09, .36, z + (.24 if kx else .02)), (s * .09, .06 if not kx else .16, z + (.06 if kx else .01)), .036, .026), .02)
            leg = np.minimum(leg, S.egg(p, (s * .09, .035 if not kx else .12, z + (.08 if kx else .03)), (.040, .040, .055)))
        else:
            b = .12 if kx else -.04
            leg = S.bar(p, (s * .09, .68, z), (s * .09, .40, z - .06 + b), .095, .050)
            leg = S.smin(leg, S.bar(p, (s * .09, .40, z - .06 + b), (s * .09, .06, z - .02 + b), .038, .027), .02)
            leg = np.minimum(leg, S.egg(p, (s * .09, .035, z + .01 + b), (.040, .040, .055)))
        d = S.smin(d, leg, .04)
    return S.smin(d, S.rope(p, [(0, .86, -.52), (0, .78, -.66), (0, .50, -.70), (0, .30, -.66)], [.05, .06, .05, .02]), .04)


def quadriga(kit, y):
    v, f, _ = S.mesh(horse, (-.35, -.02, -.85), (.35, 1.45, 1.0), .035)
    for i, x in enumerate((-2.7, -.95, .95, 2.7)):
        kit.shape('gold', v * 2.15 + [x, y, 1.0 + (.35 if abs(x) < 1 else 0) - 2.2], f)
    kit.add('gold', (-1.0, 1.0, y + .75, y + .9, -6.4, -4.4), (-1.0, 1.0, y + .9, y + 2.0, -4.5, -4.35), (-1.0, -.88, y + .9, y + 1.7, -6.2, -4.4), (.88, 1.0, y + .9, y + 1.7, -6.2, -4.4))
    for s in (-1, 1):
        v2, f2 = spun([(.62, -.05), (.80, -.05), (.80, .05), (.62, .05), (.62, -.05)], 20)
        kit.shape('gold', np.stack([v2[:, 1] + s * 1.15, v2[:, 0] + y + .82, v2[:, 2] - 5.4], 1), f2)
    a, f3 = folk.hero('striding', 12)
    kit.shape('gold', a * 3.3 + [0, y + .9, -5.2], f3)
    for s in (-1, 1):                                                                        # her wings
        w = [(0, 0), (.5, .9), (1.3, 1.5), (1.7, 1.1), (1.5, .2), (.9, -.7), (.3, -.5)]
        V = np.array([(s * (.2 + p), y + 3.3 + q, -5.5 - .25 * p + d) for d in (0, .12) for p, q in w], f32)
        n = len(w)
        F = [(0, i, i + 1) for i in range(1, n - 1)] + [(n, n + i + 1, n + i) for i in range(1, n - 1)]
        F = np.array(F)
        kit.shape('gold', V, F if s < 0 else F[:, ::-1], False)


def box(M):
    """the emperor's place behind the players: a porch of coloured columns on the podium, hung with purple"""
    kit = Kit(M)
    kit.add('marble', (-9.6, 9.6, 0, H1 + .2, -12, 0), (-9.8, 9.8, H1 - .1, H1 + .25, -12, .5), (-9.8, 9.8, 0, .5, -1, .35), (-10, 10, 9.9, 10.5, -12, .9), (-9.7, 9.7, 11.3, 11.6, -12, 1.2))
    kit.add('porphyry', (-9.4, 9.4, .8, H1 - .4, -.1, .10), (-9.7, 9.7, 10.5, 11.3, -12, .7)).add('gold', (-9.5, 9.5, .72, .8, -.1, .16), (-9.5, 9.5, H1 - .4, H1 - .32, -.1, .16), *[(q - .28, q + .28, 10.66, 11.14, .7, .78) for q in np.linspace(-9, 9, 15)], *[(q - .02, q + .02, H1 + .25, H1 + 1.2, .25, .29) for q in np.arange(-9.4, 9.5, .24)], (-9.6, 9.6, H1 + 1.2, H1 + 1.3, .2, .34))
    for x in (-8.9, -5.4, -2.6, 2.6, 5.4, 8.9):
        column(kit, x, -.35, H1 + .25, 9.9, .40, 'porphyry' if abs(x) < 3 or abs(x) > 8 else 'green', 'gold')
    kit.add('purple', (-9.4, 9.4, H1, 9.9, -7.4, -7.2)).add('gold', *[(q - .05, q + .05, H1 + .3, 9.7, -7.2, -7.12) for q in np.arange(-9, 9.1, 1.5)])
    for s in (-1, 1):                                                                       # curtains drawn aside
        for x0, x1 in ((s * 2.9, s * 5.1), (s * 5.8, s * 8.6)):
            n, m = 17, 15
            X, Y = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m))
            pull = np.sin(np.pi * np.minimum(1, Y * 1.35) / 2) ** 1.5 * .72 * (Y < .74) + .72 * (Y >= .74) - .10 * np.clip(Y - .74, 0, 1)
            wide = (x1 - x0) * (1 - pull)
            P = np.stack([x1 - wide * X, 9.9 - 6.2 * Y, -.55 + .14 * np.sin(X * 22)], -1).reshape(-1, 3)
            g = (np.arange(m - 1)[:, None] * n + np.arange(n - 1)[None]).reshape(-1)
            c = np.where(((Y > .96) | (np.abs(Y - .74) < .03))[..., None], np.array((.80, .50, .13)), np.array((.24, .020, .10)))
            kit.shape('cloth', P, np.stack([g, g + n, g + n + 1, g + 1], 1), col=c.reshape(-1, 3))
    # the gable with its eagle
    V = np.array([(-9.9, 11.6, 1.0), (9.9, 11.6, 1.0), (0, 14.9, 1.0), (-9.9, 11.6, -12), (9.9, 11.6, -12), (0, 14.9, -12)], f32)
    kit.shape('porphyry', V[:3], np.array([(0, 1, 2)]), False).shape('stone', V, np.array([(1, 4, 5, 2), (3, 0, 2, 5)]), False)
    for s in (-1, 1):
        kit.shape('marble', *tube([(s * 10.1, 11.7, 1.15), (0, 15.05, 1.15)], .30, 4), False)
        kit.shape('gold', *tube([(s * 9.7, 11.62, 1.3), (0, 14.85, 1.3)], .08, 4), False)
        v, f = spun([(.3, 0), (.5, .1), (.2, .5), (.42, .9), (.2, 1.3), (0, 1.7)], 10)
        kit.shape('gold', v + [s * 10, 12.0, .9], f)
    kit.shape('gold', *eagle(2.2, (0, 12.0, 1.45))).shape('gold', *eagle(2.6, (0, 15.2, .8)))
    # the throne, the emperor on it, those who stand by
    kit.add('marble', (-2.4, 2.4, H1 + .25, H1 + .6, -5.6, -1.6), (-1.9, 1.9, H1 + .6, H1 + .95, -5.4, -2.0)).add('gold', (-.75, .75, H1 + .95, H1 + 3.4, -4.6, -4.4), (-.8, -.6, H1 + .95, H1 + 2.0, -4.5, -3.3), (.6, .8, H1 + .95, H1 + 2.0, -4.5, -3.3)).add('purple', (-.6, .6, H1 + .95, H1 + 1.5, -4.4, -3.3))
    P = folk.person(sit=True, arms=('knee', 'knee'), seed=2, cell=.022)
    e = np.array([0, H1 + .95, -3.75])
    kit.shape('purple', P['cloth'][0] * 1.12 + e, P['cloth'][1]).shape('skin', P['skin'][0] * 1.12 + e, P['skin'][1]).shape('gold', P['hair'][0] * 1.12 + e, P['hair'][1])
    _, z, _, _ = ring(np.array([math.pi]), 0.0)
    z = float(z[0])
    put(kit.mesh('box'), 0, 0, z, math.pi)
    guard = mesh('guard', [(v, f, M['coat'], {'col': np.tile(c, (len(v), 1)), 'smooth': True}) for v, f, c in folk.soldier('guard', (.24, .020, .10))])
    for s in (-1, 1):
        for x, d in ((3.6, 1.1), (7.2, 1.1), (1.7, 2.6)):
            put(guard, s * x, H1 + (.25 if d < 2 else .6), z + d, math.pi)
        for x, d, a, h, c in ((4.7, 3.2, ('down', 'fold'), 'bun', 4), (6.1, 2.6, ('fold', 'wave'), 'short', 0), (3.0, 4.0, ('fold', 'fold'), 'short', 1), (7.9, 3.4, ('up', 'down'), 'veil', 13)):
            q = folk.person(arms=a, hair=h, seed=int(x * 9), cell=.026)
            many(mesh('court', [(*q['cloth'], M['robe'], {'smooth': True}), (*q['skin'], M['skin'], {'smooth': True}), (*q['hair'], M['hair'], {'smooth': True})]), [(s * x, H1 + .25, z + d)], math.pi, 1.0, CLOTHS[c])
        # great fires on both sides
        kit2 = Kit(M).add('marble', (-.9, .9, 0, 4.4, -.9, .9), (-1.05, 1.05, 4.2, 4.6, -1.05, 1.05), (-1.05, 1.05, 0, .5, -1.05, 1.05)).add('porphyry', (-.6, .6, .9, 3.8, .9, .94))
        v, f = spun([(.34, 0), (.12, .2), (.10, .9), (.22, 1.0), (.9, 1.6), (1.05, 2.0), (.85, 1.92), (0, 1.8)], 16)
        put(kit2.shape('bronze', v + [0, 4.6, 0], f).mesh('altar'), s * 12.4, 0, z - .4, math.pi)
        torch(s * 12.4, 6.5, z - .4, 4.2)
        for x in (4.0, 7.1):
            hang = Kit(M).shape('bronze', *(lambda q: (q[0], q[1]))(spun([(0, -.30), (.10, -.22), (.34, 0), (.36, .08), (.28, .05), (0, -.05)], 12))).add('bronze', *[(a - .015, a + .015, .05, 1.9, -.015, .015) for a in (-.33, .33)], (-.35, .35, 1.88, 1.93, -.02, .02))
            put(hang.mesh('hang'), s * x, 7.98, z + .55, math.pi)
            torch(s * x, 8.0, z + .55, 1.5)


def eagle(size, at_):
    """wings spread, facing +z"""
    def f(p):
        q = p.copy()
        q[:, 0] = np.abs(p[:, 0])
        d = S.egg(p, (0, .30, 0), (.13, .24, .13))
        d = S.smin(d, S.egg(p, (0, .60, .04), (.075, .085, .09)), .06)
        d = S.smin(d, S.bar(p, (0, .60, .10), (0, .55, .19), .035, .01), .02)
        d = S.smin(d, S.box(p, (0, .02, -.05), (.10, .12, .03), .02), .05)
        w = np.maximum(np.abs(q[:, 2] + .04 + .10 * q[:, 0]) - .028, S.outline(q[:, :2], [(.05, .28), (.10, .52), (.34, .80), (.62, .92), (.80, .74), (.76, .50), (.62, .34), (.44, .20), (.22, .16)]))
        fan = np.arctan2(q[:, 1] - .62, q[:, 0] + .10)
        return S.smin(d, w * .8 + .010 * np.sin(fan * 34) * S.step(.10, .3, q[:, 0]), .03)
    V, F, _ = S.mesh(f, (-.95, -.15, -.25), (.95, 1.05, .35), .026)
    return V * size + np.array(at_), F


def elephant(p):
    q = p.copy()
    q[:, 0] = np.abs(p[:, 0])
    d = S.egg(p, (0, .66, -.10), (.27, .30, .46))
    d = S.smin(d, S.egg(p, (0, .80, .42), (.18, .21, .20)), .10)
    d = S.smin(d, S.rope(p, [(0, .76, .58), (0, .58, .70), (0, .34, .70), (0, .16, .74), (0, .12, .82)], [.085, .068, .052, .040, .030]), .05)
    ear = np.maximum(np.abs(q[:, 0] - .19 - .35 * np.clip(.42 - q[:, 2], 0, 1)) - .014, S.outline(np.stack([q[:, 2], q[:, 1]], 1), [(.42, .96), (.24, 1.0), (.12, .86), (.14, .62), (.26, .50), (.36, .58), (.42, .76)]))
    d = S.smin(d, ear * .8, .03)
    for z, o in ((.24, .04), (-.40, -.03)):
        d = S.smin(d, S.bar(q, (.15, .52, z), (.15, .04, z + o), .115, .088), .06)
    return S.smin(d, S.bar(p, (0, .70, -.55), (0, .30, -.60), .03, .015), .03)


def line(M):
    """the parade: drawn up across the sand some 66 metres off, before the games begin"""
    lay = 'near'
    men = {k: mesh(k, [(v, f, M['coat'], {'col': np.tile(c, (len(v), 1)), 'smooth': True}) for v, f, c in folk.soldier(k, col)]) for k, col in (('murmillo', (.50, .040, .028)), ('thraex', (.05, .14, .32)), ('net', (.62, .40, .10)), ('guard', (.45, .035, .028)), ('horn', (.62, .56, .44)), ('bearer', (.50, .035, .028)))}
    for k, kind, col in (('blue', 'murmillo', (.04, .16, .30)), ('hail1', 'murmillo', (.50, .040, .028)), ('hail2', 'thraex', (.05, .14, .32)), ('hail3', 'net', (.62, .40, .10)), ('hail4', 'murmillo', (.04, .16, .30))):
        men[k] = mesh(k, [(v, f, M['coat'], {'col': np.tile(c, (len(v), 1)), 'smooth': True}) for v, f, c in folk.soldier(kind, col, salute=k[:4] == 'hail')])
    # what the fires and the bright seats behind the players give back to them, and to them alone
    L = bpy.data.lights.new('front', 'SUN')
    L.energy, L.color, L.angle = FRONT, (1, .66, .42), .5
    o = bpy.data.objects.new('front', L)
    o.rotation_euler = (math.radians(58), 0, math.radians(-14))
    o.light_linking.receiver_collection = W.WHERE['near']
    bpy.context.scene.collection.objects.link(o)

    def at(az, d=66.0):
        a = math.radians(az)
        return math.sin(a) * d, -math.cos(a) * d

    def man(kind, az, d=66.0, turn=0.0, k=1.0):
        x, z = at(az, d)
        put(men[kind], x, 0, z, -math.radians(az) + turn, k, layer=lay)
    for i, (az, kind) in enumerate(((3.1, 'hail1'), (4.9, 'hail2'), (7.0, 'net'), (8.9, 'hail4'), (11.2, 'thraex'), (13.0, 'hail1'), (15.2, 'hail3'), (17.2, 'hail4'))):
        man(kind, az, 66 + .7 * math.sin(i * 2.3), .10 * math.sin(i * 1.7), 1.0 + .03 * math.sin(i))
        man(('hail2', 'hail1', 'hail4', 'hail3', 'murmillo', 'hail4', 'hail2', 'hail1')[i], -az, 66 + .7 * math.cos(i * 2.1), .10 * math.cos(i * 1.3), 1.0 + .03 * math.cos(i))
    for s in (-1, 1):
        for i in range(3):
            man('bearer', s * (20.2 + i * 1.7), 67, 0)
        for i in range(3):
            man('horn', s * (26.6 + i * 1.9), 66.5, 0)
        for i in range(7):
            man('guard', s * (45.0 + i * 1.7), 67, 0)
        # elephants in crimson and gold, a driver on each
        v, f, _ = S.mesh(elephant, (-.45, -.02, -.75), (.45, 1.12, .95), .024)
        w = 3.1
        x, z = at(s * 36.5, 66)
        t = -math.radians(s * 36.5) + s * -.62
        tusk = [tube([(k * .10, .66, .56), (k * .15, .50, .72), (k * .13, .46, .86), (k * .10, .50, .95)], [.030, .026, .018, .006], 7) for k in (-1, 1)]
        X, Y = np.meshgrid(np.linspace(-1.32, 1.32, 25), np.linspace(-.42, .18, 11))
        cl = np.stack([np.sin(X) * .300, .66 + np.cos(X) * .325 - .04 * np.abs(X) ** 3, Y - .06], -1).reshape(-1, 3)
        g = (np.arange(10)[:, None] * 25 + np.arange(24)[None]).reshape(-1)
        c = np.where(((np.abs(X) > 1.16) | (np.abs(Y + .12) > .26))[..., None], np.array((.80, .50, .13)), np.array((.48, .035, .028))).reshape(-1, 3)
        put(mesh('elephant', [(v, f, M['hide'], {'smooth': True}), (*heap(tusk), M['tusk'], {'smooth': True}), (cl, np.stack([g, g + 25, g + 26, g + 1], 1), M['cloth'], {'col': c, 'smooth': True}), (*slabs([(-.13, .13, .70, 1.0, .585, .60)])[:2], M['gold'])]), x, 0, z, t, w, layer=lay)
        q = folk.person(sit=True, arms=('hold', 'hold'), seed=4, long=False, cell=.024)
        dx, dz = math.sin(t), math.cos(t)
        put(mesh('driver', [(*q['cloth'], M['yellow'], {'smooth': True}), (*q['skin'], M['skin'], {'smooth': True}), (*q['hair'], M['hair'], {'smooth': True})]), x + dx * .24 * w, .72 * w, z + dz * .24 * w, t, 1.0, layer=lay)
        # a chariot
        x, z = at(s * 54.5, 64)
        t = -math.radians(s * 54.5) + s * -.8
        hv, hf, _ = S.mesh(horse, (-.35, -.02, -.85), (.35, 1.45, 1.0), .028)
        k = Kit(M)
        for hx in (-.55, .55):
            k.shape('horse', hv * 1.5 + [hx, 0, 1.6], hf, col=np.tile((.62, .56, .48) if s > 0 else (.20, .10, .05), (len(hv), 1)))
        k.add('red', (-.75, .75, .55, .68, -1.5, -.2), (-.75, .75, .68, 1.6, -.28, -.18), (-.78, -.70, .68, 1.35, -1.3, -.2), (.70, .78, .68, 1.35, -1.3, -.2)).add('gold', (-.80, .80, 1.55, 1.66, -.32, -.14), (-.12, .12, .95, 1.3, -.18, -.12)).add('wood', (-.05, .05, .5, .62, -.4, 1.9))
        for h in (-1, 1):
            v2, f2 = spun([(.50, -.05), (.62, -.05), (.62, .05), (.50, .05), (.50, -.05)], 24)
            k.shape('gold', np.stack([v2[:, 1] + h * .95, v2[:, 0] + .62, v2[:, 2] - .85], 1), f2)
            k.add('gold', *[(h * .95 - .03, h * .95 + .03, .59, .65, -.85 - .55, -.85 + .55), (h * .95 - .03, h * .95 + .03, .07, 1.17, -.88, -.82)])
        q = folk.person(arms=('hold', 'hold'), seed=6, long=False, cell=.024)
        k.shape('green' if s > 0 else 'purple', q['cloth'][0] + [0, .68, -.75], q['cloth'][1]).shape('skin', q['skin'][0] + [0, .68, -.75], q['skin'][1]).shape('gold', q['hair'][0] + [0, .68, -.75], q['hair'][1])
        put(k.mesh('chariot'), x, 0, z, t, layer=lay)
        # great fires between them, on tall stands
        for az in (10.1, 23.9, 31.6, 42.3):
            x, z = at(s * az, 68)
            v, f = spun([(.34, 0), (.30, .06), (.06, .16), (.05, 1.5), (.10, 1.56), (.05, 1.62), (.06, 2.2), (.38, 2.44), (.44, 2.62), (.36, 2.58), (0, 2.5)], 12)
            put(mesh('stand', [(v, f, M['bronze'], {'smooth': True})]), x, 0, z, layer=lay)
            torch(x, 2.52, z, 2.0, lay)


def main(out, sky, samples=48, scale=1.0, layers=('front', 'side', 'near', 'sails')):
    W.begin('roma', EYE, SUN, haze=(9000, (.42, .24, .20), (1.10, .52, .24)))
    build()
    E = np.load(os.path.join(sky, 'sky.npy'))
    E = E * np.array([1.0, 1.55, 2.0], f32) + np.array([.05, .08, .16], f32)                    # a little of the night's blue already
    W.light(E, 2.4, (1, .50, .20), .03, 3.4)
    os.makedirs(out, exist_ok=True)
    for l in layers:
        W.render(out, l, samples, scale)


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], int(a[2]) if len(a) > 2 else 48, float(a[3]) if len(a) > 3 else 1.0, a[4].split(',') if len(a) > 4 else ('front', 'side', 'near', 'sails'))
