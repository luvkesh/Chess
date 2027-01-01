"""Mohenjo-daro about 2500 BC, an hour after sunrise, seen from the citadel:
    /opt/bv/bin/python rooms/indus/far.py OUT SKY SAMPLES SCALE LAYERS
Three layers all round (far.json): town, to the east, the lower town on its grid of streets, the Indus and the sun; north and
south, the other buildings of the citadel, fields and palms, and the hills in the west.
One unit is a metre here; the citadel stands twice as high over the plain as it did, so that one sees into the streets."""
import importlib.util, math, os, sys
import numpy as np
here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(here, '../..'), here]
import bpy
import vista as W
from surfaces import ss
from vista import TAU, heap, material, mesh, put, scatter, slabs, spun, tube


def borrow(name):
    s = importlib.util.spec_from_file_location(name + '_far', os.path.join(here, '..', name, 'far.py'))
    m = importlib.util.module_from_spec(s)
    s.loader.exec_module(m)
    return m


NILE = borrow('nile')                                     # its date palms, people and oxen
f32 = np.float32
EYE, G, P = (0.0, 5.5, 0.0), -27.0, 1.4                   # the plain, and the top of the citadel
WATER = G - 1.4
az, up = math.radians(66), math.radians(21)
SUN = np.array((math.sin(az) * math.cos(up), math.sin(up), -math.cos(az) * math.cos(up)))
HAZE = (3300, (1.06, 1.02, 1.02), (2.55, 1.78, 1.10))

MADDER, INDIGO, TURMERIC, WHITE, TEAL, UNDYED = (.50, .075, .045), (.045, .095, .28), (.66, .36, .05), (.76, .71, .62), (.05, .25, .25), (.56, .46, .33)
CLOTH = np.array([MADDER, INDIGO, TURMERIC, WHITE, WHITE, UNDYED, TEAL, MADDER])
BRICK = np.array([(.43, .205, .115), (.47, .235, .135), (.40, .185, .105), (.50, .270, .165), (.45, .25, .16)])
CLAY = np.array([(.52, .385, .255), (.56, .43, .30), (.49, .35, .23)])
LIME = np.array([(.74, .68, .58), (.70, .63, .52)])
ROOF = np.array([(.52, .40, .275), (.47, .35, .24), (.56, .45, .32), (.50, .36, .245)])


# ---- the land --------------------------------------------------------------------------------------------------------------------

def middle(z):
    """where the middle of the river runs, and half its width"""
    return 712 + 70 * np.sin(z / 760 + .5) + 26 * np.sin(z / 300), 288 + 22 * np.sin(z / 410 + 2)


BARS = [(790, -470, 50, 190), (760, 330, 40, 210), (700, 980, 70, 260), (760, -1400, 80, 300)]      # sandbanks


def rim(z):
    """how far east the citadel's top reaches: it falls away close to the court, so that one looks down on the town"""
    return 27 - 17 * near(z, -44, 47, 12)


def near(v, a, b, soft):
    return ss(a - soft, a + soft, v) * ss(b + soft, b - soft, v)


def land(x, z):
    x, z = np.asarray(x, float), np.asarray(z, float)
    n, m = W.look(W.BIG, x, z, 900), W.look(W.FINE, x, z, 170)
    h = G + .55 * n + .16 * m
    town = near(x, 98, 388, 9) * near(z, -486, 486, 9)
    h = h * (1 - town) + (G + 2.6) * town
    c, half = middle(z)
    d = np.abs(x - c) - half - 7 * m
    h = np.where(d < 60, h * ss(-26, 26, d) + (WATER - 2.6) * (1 - ss(-26, 26, d)), h)
    for bx, bz, rx, rz in BARS:
        h = np.maximum(h, WATER - 2.6 + 3.7 * np.exp(-((x - bx) / rx) ** 2 - ((z - bz) / rz) ** 2) + .15 * m)
    h = h + (EYE[1] - .5 - G) * ss(5000, 8950, np.hypot(x, z))                                          # the edge of the plain meets the sky
    hill = near(x, -128, rim(z), 11) * near(z, -226, 160, 13)
    return h * (1 - hill) + (P + .03 * m) * hill


def ground(M):
    a = np.radians(np.linspace(-180, 180, 1441))
    d = np.concatenate([np.linspace(14, 480, 230), np.geomspace(482, 9000, 210)])
    X, Z = np.sin(a)[None] * d[:, None], -np.cos(a)[None] * d[:, None]
    Y = land(X, Z)
    n = len(a)
    i = (np.arange(len(d) - 1)[:, None] * n + np.arange(n - 1)[None]).reshape(-1)
    n1, n2, n3 = W.look(W.BIG, X, Z, 1300), W.look(W.FINE, X, Z, 210), W.look(W.FINE, Z, X, 47)
    # fields between their little dams
    t = .06 * np.sin(X / 900)
    u, v = X * np.cos(t) + Z * np.sin(t), -X * np.sin(t) + Z * np.cos(t)
    a_, b_ = np.floor(u / 62), np.floor(v / 94 + .5 * (a_ % 2) if False else v / 94)
    pick = np.floor(np.abs(np.sin(a_ * 127.1 + b_ * 311.7)) * 43758.5) % 7
    tone = np.array([(.150, .225, .060), (.115, .190, .055), (.42, .325, .125), (.30, .29, .095), (.235, .165, .105), (.17, .25, .075), (.37, .28, .12)])
    c = tone[pick.astype(int)] * (1 + .10 * np.sin(u * 1.1) * (d[:, None] < 900) + .12 * n2 + .10 * n3)[..., None]
    edge = np.minimum(np.abs(u / 62 - np.round(u / 62)) * 62, np.abs(v / 94 - np.round(v / 94)) * 94)
    c = np.where((edge < 1.8)[..., None], np.array((.33, .27, .15)), c)
    wild = ss(.35, .75, W.look(W.BIG, Z, X, 1700) + .4 * n2)[..., None]                               # rough grazing and tamarisk between them
    c = c * (1 - wild) + np.array((.30, .265, .135)) * (1 + .22 * n2 + .16 * n3)[..., None] * wild
    dust = np.array((.50, .385, .255)) * (1 + .10 * n2 + .07 * n3)[..., None]
    town = (near(X, 88, 398, 9) * near(Z, -500, 500, 9))
    hill = near(X, -132, rim(Z) + 13, 9) * near(Z, -234, 168, 11)
    road = ss(7.5, 4.5, np.abs(X - 66 - 7 * np.sin(Z / 130))) + ss(6.5, 4, np.abs(Z + 21 + 5 * np.sin(X / 90))) * (X > 30) * (X < 105) + ss(7, 4, np.abs(Z - 34 - 30 * np.sin(X / 260))) * (X < -125)
    k = np.clip(town + hill + road, 0, 1)[..., None]
    c = c * (1 - k) + dust * k
    top = (near(X, -128, rim(Z), 11) * near(Z, -226, 160, 13))
    g = ss(.25, .7, n2 * .7 + n3 * .5 + .15)[..., None]                                                # the citadel: trodden brick, grass where nobody walks, its slopes overgrown
    c = c * (1 - top[..., None]) + (np.array((.41, .255, .165)) * (1 + .12 * n3)[..., None] * (1 - .55 * g) + np.array((.185, .215, .075)) * .55 * g) * top[..., None]
    k = np.clip(4 * top * (1 - top), 0, 1)[..., None] * .9
    c = c * (1 - k) + np.array((.20, .225, .08)) * (1 + .3 * n3 + .2 * n2)[..., None] * k
    e, half = middle(Z)
    e = np.abs(X - e) - half
    k = (ss(62, 12, e) * ss(-60, -10, e + 40) + (e < 0))[..., None].clip(0, 1)
    c = c * (1 - k) + np.array((.54, .45, .325)) * (1 + .09 * n2 + .06 * n3)[..., None] * k           # silt and sand along the river
    k = (ss(16, 5, np.abs(e - 34)) * ss(.0, .5, n2 + .3))[..., None]
    c = c * (1 - k * .8) + np.array((.14, .20, .055)) * k * .8                                         # and its green edge
    put(mesh('land', [(np.stack([X, Y, Z], -1).reshape(-1, 3), np.stack([i, i + 1, i + n + 1, i + n], 1), M['land'], {'col': c.reshape(-1, 3), 'smooth': True})]))
    s = 9000
    put(mesh('river', [(np.array([(60, WATER, s), (s, WATER, s), (s, WATER, -s), (60, WATER, -s)], float), np.array([(0, 1, 2, 3)]), M['water'])]))
    for az0, az1, far, high, seed, col, foot in ((-152, -24, 8600, 1.55, 1, (.86, .80, .92), (1.10, 1.02, .98)), (-140, -40, 7600, .95, 2, (.76, .68, .74), (1.04, .95, .90))):       # the hills in the west
        q = np.linspace(az0, az1, 1000)
        rise = np.sin(np.pi * (q - az0) / (az1 - az0)) ** .5
        ridge = high * rise * (.62 + .26 * W.look(W.BIG, q * 9 + seed * 300, q * 0 + 50 * seed, 700) + .13 * W.look(W.FINE, q * 9, q * 0 + 20 * seed, 700))
        ts = np.linspace(-.8, 1, 9)
        x, z = far * np.sin(np.radians(q)), -far * np.cos(np.radians(q))
        V = np.stack([np.stack([x, EYE[1] + far * np.tan(np.radians(np.where(t > 0, ridge * t, .8 * t))), z], 1) for t in ts])
        lit = 1 + .10 * W.look(W.FINE, q * 31, q * 0 + 7 * seed, 700)
        C = np.stack([(np.array(col) * ss(-.3, .9, t) + np.array(foot) * (1 - ss(-.3, .9, t)))[None] * (1 + (lit - 1) * max(t, 0))[:, None] for t in ts])
        i = (np.arange(len(ts) - 1)[:, None] * len(q) + np.arange(len(q) - 1)[None]).ravel()
        put(mesh('hills', [(V.reshape(-1, 3), np.stack([i, i + 1, i + 1 + len(q), i + len(q)], 1), M['painted'], {'col': C.reshape(-1, 3)})]))


# ---- houses of brick, by the thousand ---------------------------------------------------------------------------------------------------

def bulk(B):
    """boxes like vista's slabs, many at once: rows x0 x1 y0 y1 z0 z1"""
    x0, x1, y0, y1, z0, z1 = np.asarray(B, float).reshape(-1, 6).T
    c = lambda *q: np.stack(q, 1)
    V = np.stack([c(x0, y0, z0), c(x1, y0, z0), c(x1, y0, z1), c(x0, y0, z1), c(x0, y1, z0), c(x1, y1, z0), c(x1, y1, z1), c(x0, y1, z1)], 1).reshape(-1, 3)
    b = np.arange(len(x0))[:, None] * 8
    F = np.concatenate([b + np.array(q) for q in ((3, 2, 6, 7), (2, 1, 5, 6), (1, 0, 4, 5), (0, 3, 7, 4), (7, 6, 5, 4))], 1).reshape(-1, 4)
    U = [c(x0, y0), c(x1, y0), c(x1, y1), c(x0, y1), c(z1, y0), c(z0, y0), c(z0, y1), c(z1, y1), c(x1, y0), c(x0, y0), c(x0, y1), c(x1, y1), c(z0, y0), c(z1, y0), c(z1, y1), c(z0, y1), c(x0, z1), c(x1, z1), c(x1, z0), c(x0, z0)]
    return V, F, np.stack(U, 1).reshape(-1, 2)


class Town:
    """what the houses are made of, gathered: walls and roofs with their colours, wood, holes, cloth, and where people and jars stand"""

    def __init__(self, seed):
        self.r = np.random.default_rng(seed)
        self.box = {k: [] for k in ('wall', 'roof', 'wood', 'dark')}
        self.col = {'wall': [], 'roof': []}
        self.cloth, self.poles, self.folk, self.jars, self.trees, self.palms = [], [], [], [], [], []

    def add(self, stuff, *b, col=None):
        self.box[stuff].append(b)
        if stuff in self.col:
            self.col[stuff].append(col)

    def sheet(self, P, Q, down, col, sag=.0, stripe=None):
        """a cloth from the line P..Q hanging by the vector `down`"""
        self.cloth.append((np.array(P, float), np.array(Q, float), np.array(down, float), col, sag, stripe))

    def wing(self, x0, x1, z0, z1, y, h, tone, roof, fine=1, sides='wns', rich=1.0):
        r = self.r
        self.add('wall', x0, x1, y - 2, y + h, z0, z1, col=tone)
        w = .30
        self.add('roof', x0 + w, x1 - w, y + h - .1, y + h + .03, z0 + w, z1 - w, col=roof)
        p = y + h + r.uniform(.55, 1.0)
        for b in ((x0, x1, z0, z0 + w), (x0, x1, z1 - w, z1), (x0, x0 + w, z0 + w, z1 - w), (x1 - w, x1, z0 + w, z1 - w)):
            self.add('wall', b[0], b[1], y + h - .05, p, b[2], b[3], col=tone * 1.03)
        floors = [q for q in (1.7, 4.7, 7.7) if q < h - 1.0]
        for s in sides:
            long = (z1 - z0) if s in 'we' else (x1 - x0)
            n = int(long / r.uniform(2.3, 3.4))
            for f in floors:
                if f < 2 and fine < 2:
                    continue
                for i in range(n):
                    if r.random() > .72:
                        continue
                    t = (i + .5 + r.uniform(-.12, .12)) / n * long
                    a, b, wide = y + f - .42, y + f + .55, r.choice([.34, .40, .5])
                    q = {'w': lambda o, e, lo, hi: (x0 - o, x0 + e, lo, hi, z0 + t - wide * 1, z0 + t + wide), 'e': lambda o, e, lo, hi: (x1 - e, x1 + o, lo, hi, z0 + t - wide, z0 + t + wide),
                         'n': lambda o, e, lo, hi: (x0 + t - wide, x0 + t + wide, lo, hi, z0 - o, z0 + e), 's': lambda o, e, lo, hi: (x0 + t - wide, x0 + t + wide, lo, hi, z1 - e, z1 + o)}[s]
                    self.add('dark', *q(.03, .2, a, b))
                    k = q(.09, .1, b, b + .16)
                    self.add('wood', *(np.array(k) + ([0, 0, 0, 0, -.18, .18] if s in 'we' else [-.18, .18, 0, 0, 0, 0])))
                    k = q(.07, .1, a - .10, a)
                    self.add('wood', *(np.array(k) + ([0, 0, 0, 0, -.1, .1] if s in 'we' else [-.1, .1, 0, 0, 0, 0])))
                    if fine > 1:                                                                    # a lattice in it
                        for u in np.linspace(-wide, wide, 5)[1:-1]:
                            self.add('wood', *((x0 - .06, x0 + .1, a, b, z0 + t + u - .03, z0 + t + u + .03) if s == 'w' else (x1 - .1, x1 + .06, a, b, z0 + t + u - .03, z0 + t + u + .03) if s == 'e' else (x0 + t + u - .03, x0 + t + u + .03, a, b, z0 - .06, z0 + .1) if s == 'n' else (x0 + t + u - .03, x0 + t + u + .03, a, b, z1 - .1, z1 + .06)))
                        for v in np.linspace(a, b, 5)[1:-1]:
                            self.add('wood', *q(.055, .1, v - .025, v + .025))
            if r.random() < (.55 if fine == 1 else .85) and h > 3:                                   # the ends of the roof's beams
                for t in np.arange(.5, long - .3, .85 if fine == 1 else .7):
                    b = {'w': (x0 - .30, x0, z0 + t - .08, z0 + t + .08), 'e': (x1, x1 + .30, z0 + t - .08, z0 + t + .08), 'n': (x0 + t - .08, x0 + t + .08, z0 - .30, z0), 's': (x0 + t - .08, x0 + t + .08, z1, z1 + .30)}[s]
                    self.add('wood', b[0], b[1], y + h - .42, y + h - .26, b[2], b[3])
            if h > 5 and r.random() < .15 * rich and long > 5:                                       # a balcony of wood
                t0 = r.uniform(.5, long - 4.4)
                t1, o = t0 + r.uniform(3, 3.9), 1.15
                def bal(lo, hi, a, b, p0, p1):
                    return {'w': (x0 - b, x0 - a, lo, hi, z0 + p0, z0 + p1), 'e': (x1 + a, x1 + b, lo, hi, z0 + p0, z0 + p1), 'n': (x0 + p0, x0 + p1, lo, hi, z0 - b, z0 - a), 's': (x0 + p0, x0 + p1, lo, hi, z1 + a, z1 + b)}[s]
                yb = y + (3.1 if h < 8 else 6.1)
                self.add('wood', *bal(yb - .16, yb, 0, o, t0, t1))
                for q in np.linspace(t0, t1, 5):
                    self.add('wood', *bal(yb, yb + (2.2 if q in (t0, t1) else .85), o - .1, o, q - .05, q + .05))
                self.add('wood', *bal(yb + .82, yb + .92, o - .1, o, t0, t1))
                self.add('wood', *bal(yb + 2.15, yb + 2.27, 0, o + .15, t0 - .1, t1 + .1))
                self.add('dark', *bal(yb, yb + 1.9, -.1, .04, (t0 + t1) / 2 - .5, (t0 + t1) / 2 + .5))
                a = bal(yb + .1, yb + .8, o - .06, o + .06, t0 + .3, t1 - .8)
                if s in 'we':
                    self.sheet((a[0 if s == 'w' else 1], yb + .93, a[4]), (a[0 if s == 'w' else 1], yb + .93, a[5]), (0, -1.0, 0), CLOTH[r.integers(len(CLOTH))])
                else:
                    self.sheet((a[0], yb + .93, a[4 if s == 'n' else 5]), (a[1], yb + .93, a[4 if s == 'n' else 5]), (0, -1.0, 0), CLOTH[r.integers(len(CLOTH))])
        self.top(x0 + .5, x1 - .5, z0 + .5, z1 - .5, y + h, tone, roof, fine)

    def top(self, x0, x1, z0, z1, y, tone, roof, fine):
        """life on the roofs"""
        r = self.r
        a, b = x1 - x0, z1 - z0
        if min(a, b) < 2.2:
            return
        k = r.random()
        if k < .24 and max(a, b) > 5:                                                                # the head of the stair
            w, d = r.uniform(1.9, 2.4), r.uniform(2.0, 2.8)
            x, z = x0 + r.uniform(0, max(.01, a - w)), z0 + r.uniform(0, max(.01, b - d))
            self.add('wall', x, x + w, y, y + 2.1, z, z + d, col=tone * .98)
            self.add('roof', x - .12, x + w + .12, y + 2.1, y + 2.24, z - .12, z + d + .12, col=roof)
            self.add('dark', x - .03, x + .1, y, y + 1.65, z + d / 2 - .4, z + d / 2 + .4)
        elif k < .50:                                                                                # a cloth or palm leaves on poles
            w, d, h = min(a, r.uniform(2.6, 4.2)), min(b, r.uniform(2.4, 3.8)), r.uniform(2.0, 2.5)
            x, z = x0 + r.uniform(0, max(.01, a - w)), z0 + r.uniform(0, max(.01, b - d))
            col = CLOTH[r.integers(len(CLOTH))] if r.random() < .66 else np.array((.40, .30, .15))
            self.sheet((x, y + h, z), (x, y + h, z + d), (w, r.uniform(-.35, .1), 0), col, .22, CLOTH[3] if r.random() < .4 else None)
            self.poles += [(q, y, s, h) for q in (x, x + w) for s in (z, z + d)]
        elif k < .70:                                                                                # washing on a line
            z = z0 + r.uniform(.15, .85) * b
            n = int(a / 1.25)
            if n > 1:
                self.poles += [(x0, y, z, 2.0), (x1, y, z, 2.0)]
                for i in range(n):
                    if r.random() < .8:
                        w = r.uniform(.7, 1.05)
                        self.sheet((x0 + i * 1.25 + .1, y + 1.95, z), (x0 + i * 1.25 + .1 + w, y + 1.95, z), (0, -r.uniform(.8, 1.55), .12), CLOTH[r.integers(len(CLOTH))])
        for i in range(r.poisson(.34 if fine == 1 else .5)):
            self.folk.append((x0 + r.random() * a, y, z0 + r.random() * b))
        if r.random() < .45:
            x, z = x0 + r.random() * a * .6, z0 + (.1 if r.random() < .5 else .9) * b
            for i in range(r.integers(2, 6)):
                self.jars.append((x + i * .55, y, z + r.uniform(-.1, .1)))

    def house(self, x0, x1, z0, z1, y, fine=1, sides='wns', rich=1.0, tall=1.0, low=False):
        """rooms round an open court"""
        r = self.r
        k = r.random()
        tone = (BRICK[r.integers(len(BRICK))] if k < .60 else CLAY[r.integers(3)] if k < .87 else LIME[r.integers(2)]) * r.uniform(.90, 1.10)
        roof = ROOF[r.integers(4)] * r.uniform(.92, 1.08)
        a, b = x1 - x0, z1 - z0
        if min(a, b) < 9.5:
            self.wing(x0, x1, z0, z1, y, (3.4 if low else r.choice([3.4, 6.3, 6.6])) * tall, tone, roof, fine, sides, rich)
            return
        t, s = min(5.2, a * .34), min(5.2, b * .34)
        H = lambda: float(r.choice([3.3, 3.5, 6.2, 6.5, 6.9, 9.4], p=[.42, .46, .12, 0, 0, 0] if low else [.17, .15, .24, .20, .15, .09])) * tall
        gap = r.integers(0, 6)
        for i, q in enumerate(((x0, x1, z0, z0 + s), (x0, x1, z1 - s, z1), (x0, x0 + t, z0 + s, z1 - s), (x1 - t, x1, z0 + s, z1 - s))):
            if i == gap:                                                                             # only a wall here
                w = .4
                e = {0: (x0, x1, z0, z0 + w), 1: (x0, x1, z1 - w, z1), 2: (x0, x0 + w, z0 + s, z1 - s), 3: (x1 - w, x1, z0 + s, z1 - s)}[i]
                self.add('wall', e[0], e[1], y - 2, y + 2.7, e[2], e[3], col=tone)
                continue
            if i < 2 and a > 12 and r.random() < .6:
                m = x0 + a * r.uniform(.38, .62)
                self.wing(q[0], m, q[2], q[3], y, H(), tone, roof, fine, sides, rich)
                self.wing(m, q[1], q[2], q[3], y, H(), tone * r.uniform(.94, 1.06), roof, fine, sides, rich)
            else:
                self.wing(*q, y, H(), tone, roof, fine, sides, rich)
        if r.random() < .42:
            (self.trees if r.random() < .74 else self.palms).append(((x0 + x1) / 2, y - .2, (z0 + z1) / 2))
        elif r.random() < .6:
            self.folk.append(((x0 + x1) / 2, y, (z0 + z1) / 2))

    def lots(self, x0, x1, z0, z1, y, big, **o):
        """a block divided into houses, with lanes here and there"""
        r = self.r
        a, b = x1 - x0, z1 - z0
        if max(a, b) > big * r.uniform(.95, 1.45):
            g = r.choice([0.02, 1.7, 2.3], p=[.45, .35, .20])
            if a > b:
                m = x0 + a * r.uniform(.40, .60)
                self.lots(x0, m - g / 2, z0, z1, y, big, **o)
                self.lots(m + g / 2, x1, z0, z1, y, big, **o)
            else:
                m = z0 + b * r.uniform(.40, .60)
                self.lots(x0, x1, z0, m - g / 2, y, big, **o)
                self.lots(x0, x1, m + g / 2, z1, y, big, **o)
            return
        self.house(x0, x1, z0, z1, y, **o)

    def build(self, M, name, X, layer='both'):
        parts = []
        for s, b in self.box.items():
            if b:
                V, F, U = bulk(b)
                parts.append((V, F, M[s], {'uv': U, **({'col': np.repeat(np.array(self.col[s], f32), 8, 0)} if s in self.col else {})}))
        put(mesh(name, parts), layer=layer)
        V, F, C, n = [], [], [], 0
        for p, q, down, col, sag, stripe in self.cloth:
            a, b = np.meshgrid(np.linspace(0, 1, 9), np.linspace(0, 1, 6), indexing='ij')
            v = p + (q - p) * a[..., None] + down * b[..., None]
            v[..., 1] -= sag * 4 * a * (1 - a) + sag * 4 * b * (1 - b)
            hung = down[0] == 0
            if hung:
                v[..., 2 if abs(q[0] - p[0]) > .01 else 0] += .06 * np.sin(a * 17 + p[0]) * (.4 + b)
            V.append(v.reshape(-1, 3))
            i = (np.arange(8)[:, None] * 6 + np.arange(5)[None]).ravel()
            F.append(np.stack([i, i + 1, i + 7, i + 6], 1) + n)
            c = np.broadcast_to(np.array(col, float), v.shape).copy()
            if stripe is not None:
                c[(np.arange(9) % 2 == 0)] = stripe
            elif hung and self.r.random() < .5:
                c[:, 4] = WHITE
            C.append(c.reshape(-1, 3))
            n += 54
        if V:
            put(mesh(name + '.cloth', [(np.concatenate(V), np.concatenate(F), M['cloth'], {'col': np.concatenate(C), 'smooth': True})]), layer=layer)
        if self.poles:
            p = np.array(self.poles)
            put(mesh(name + '.poles', [(*bulk(np.stack([p[:, 0] - .05, p[:, 0] + .05, p[:, 1], p[:, 1] + p[:, 3], p[:, 2] - .05, p[:, 2] + .05], 1))[:2], M['wood'])]), layer=layer)
        r = self.r
        spread(X['folk'], self.folk, r, .86, layer)
        spread(X['jars'], self.jars, r, (.55, .85), layer)
        spread(X['tree'], self.trees, r, (.85, 1.45), layer)
        spread(X['palm'], self.palms, r, (.62, .85), layer)


def spread(kinds, at, r, size, layer='both'):
    if not len(at):
        return
    at = np.asarray(at, float)
    k = r.integers(0, len(kinds), len(at))
    for i, me in enumerate(kinds):
        m = k == i
        if m.any():
            scatter(me, at[m], r.uniform(0, TAU, m.sum()), size if np.isscalar(size) else r.uniform(*size, m.sum()), layer=layer)


# ---- people, beasts, boats -----------------------------------------------------------------------------------------------------------------

def crowd(M):
    out = []
    r = np.random.default_rng(4)
    for i in range(12):
        V, F, c = NILE.person((0, 1, 2, 1, 0, 1, 1, 0, 2, 1, 0, 1)[i])
        c = np.array(c, float)
        c[np.abs(c - (.78, .72, .60)).sum(1) < .02] = CLOTH[i % len(CLOTH)]
        V = np.array(V, float)
        if i % 2:                                                                                    # a shawl over one shoulder
            k = (V[:, 1] > 1.05) & (V[:, 1] < 1.62) & (V[:, 0] < .16)
            c[k] = CLOTH[(i * 3 + 1) % len(CLOTH)]
        out.append(mesh('one%d' % i, [(V, F, M['skin'], {'col': c, 'smooth': True})]))
    return out


def cart(M):
    """the ox cart of the clay toys: two solid wheels, a bed of poles, a curved shaft and two humped oxen"""
    V, F = NILE.ox()
    ox = [(V * 1.02 + [s * .62, 0, 3.0], F) for s in (-1, 1)]
    wheel = [(np.stack([v[:, 1] + s * 1.05, v[:, 0] + .78, v[:, 2]], 1), f) for s in (-1, 1) for v, f in (spun([(.0, -.06), (.78, -.06), (.78, .06), (.0, .06)], 18),)]
    bed = [(-.85, .85, .92, 1.02, -1.5, 1.4), (-.9, -.8, 1.02, 1.75, -1.5, 1.4), (.8, .9, 1.02, 1.75, -1.5, 1.4), (-1.2, 1.2, .72, .84, -.1, .1), (-.95, .95, 1.28, 1.36, 2.75, 2.88)]
    v = slabs(bed)
    grain = [(spun([(.05, 0), (.36, .08), (.40, .5), (.22, .85), (.05, .95)], 9)[0] + [x, 1.02, z], spun([(.05, 0), (.36, .08), (.40, .5), (.22, .85), (.05, .95)], 9)[1]) for x in (-.38, .40) for z in (-1.05, -.25, .6)]
    pole = tube([(0, .9, -1.2), (0, .95, 1.4), (0, 1.30, 2.9)], .07, 6)
    man, f, c = NILE.person(1)
    c = np.array(c, float)
    c[np.abs(c - (.78, .72, .60)).sum(1) < .02] = WHITE
    return mesh('cart', [(*heap(ox), M['beast'], {'col': (.62, .55, .45), 'smooth': True}), (*heap(wheel), M['wood']), (v[0], v[1], M['wood'], {'uv': v[2]}), (*heap(grain), M['clay'], {'smooth': True}), (*pole, M['wood']), (np.array(man) * .9 + [.3, .95, .9], f, M['skin'], {'col': c, 'smooth': True})])


def boat(M, seed, sail=None):
    """a flat boat of planks, both ends drawn up high, with a hut of reeds amidships and two steering oars"""
    r = np.random.default_rng(seed)
    n, m = 30, 9
    L, w = 15.0, 2.0
    T, A = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, m), indexing='ij')
    B = w * np.maximum(1 - np.abs(T) ** 2.6, .05) ** .7
    Y0 = 3.1 * np.abs(T) ** 3.4 + .25
    prof = np.clip(np.abs(A) * 1.5 - .5, 0, 1)                                                       # flat below, its sides nearly upright
    V = np.stack([T * L / 2 * (1 - .10 * np.abs(T) ** 8), Y0 - .95 * np.maximum(B / w, .3) * (1 - prof), B * np.sign(A) * np.minimum(np.abs(A) * 1.35, 1)], -1)
    i = (np.arange(n - 1)[:, None] * m + np.arange(m - 1)[None]).reshape(-1)
    F = np.stack([i, i + 1, i + m + 1, i + m], 1)
    inner = V.reshape(-1, 3) * [.98, 1, .90] + [0, .10, 0]
    parts = [(np.concatenate([V.reshape(-1, 3), inner]), np.concatenate([F, F[:, ::-1] + n * m]), M['wood'], {'smooth': True})]
    deck = slabs([(-4.6, 4.6, -.10, .02, -1.55, 1.55)])
    parts.append((deck[0], deck[1], M['plank'], {'uv': deck[2]}))
    a = np.linspace(0, math.pi, 10)                                                                   # the hut: a vault of reeds
    x = np.linspace(-1.7, 1.7, 6)
    C = np.stack([np.stack([np.full(10, q), .05 + 1.9 * np.sin(a) ** .7, -1.25 * np.cos(a)], 1) for q in x])
    i = (np.arange(5)[:, None] * 10 + np.arange(9)[None]).ravel()
    parts.append((C.reshape(-1, 3), np.stack([i, i + 1, i + 11, i + 10], 1), M['reed'], {'smooth': True}))
    parts.append((*tube([(-5.9, 2.4, 1.3), (-7.4, -1.0, 2.6)], .07, 5), M['wood']))
    parts.append((*tube([(-5.9, 2.4, -1.3), (-7.4, -1.0, -2.6)], .07, 5), M['wood']))
    if sail is not None:
        H, S = 9.0, 6.6
        parts.append((*tube([(2.1, 0, 0), (2.1, H + .5, 0)], .11, 6), M['wood']))
        for y in (2.3, H):
            parts.append((*tube([(2.2, y, -S / 2), (2.2, y, S / 2)], .08, 5), M['wood']))
        s, t = np.meshgrid(np.linspace(0, 1, 13), np.linspace(0, 1, 11), indexing='ij')
        v = np.stack([2.25 + 1.15 * np.sin(np.pi * s) ** .8 * np.sin(np.pi * t) ** .8, 2.3 + (H - 2.3) * t, (s - .5) * S], -1)
        c = np.where((np.floor(t * 5.001).astype(int) % 2 == 0)[..., None], np.array(sail), np.array(WHITE))
        i = (np.arange(12)[:, None] * 11 + np.arange(10)[None]).ravel()
        parts.append((v.reshape(-1, 3), np.stack([i, i + 1, i + 12, i + 11], 1), M['cloth'], {'col': c.reshape(-1, 3), 'smooth': True}))
    for x_, k in ((-5.2, 1), (3.6, 1), (4.3, 2)):
        V, F, c = NILE.person(k)
        c = np.array(c, float)
        c[np.abs(c - (.78, .72, .60)).sum(1) < .02] = CLOTH[r.integers(len(CLOTH))]
        parts.append((np.array(V) * .86 + [x_, .1, r.uniform(-.4, .4)], F, M['skin'], {'col': c, 'smooth': True}))
    if sail is None:                                                                                 # jars and bales
        j = [(spun([(.05, 0), (.36, .1), (.44, .5), (.22, .9), (.28, 1.0)], 9)[0] + [q, .05, s], spun([(.05, 0), (.36, .1), (.44, .5), (.22, .9), (.28, 1.0)], 9)[1]) for q in (2.2, 3.1, 4.0, -2.6, -3.5) for s in (-.75, .15, .9)]
        parts.append((*heap(j), M['clay'], {'smooth': True}))
    return mesh('boat', parts)


def plume(name, col, most, scale=5.0):
    """smoke, or a bank of mist: picture coordinates across it and from its foot to its head"""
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
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = scale, 5
    y = xyz.outputs[1]
    clump = op('MINIMUM', op('MAXIMUM', op('MULTIPLY', op('SUBTRACT', n.outputs['Fac'], .30), 2.6), 0.0), 1.0)
    if name == 'mist':
        a = op('MULTIPLY', op('MULTIPLY', op('MINIMUM', op('MULTIPLY', y, 4.0), 1.0), op('POWER', op('MAXIMUM', op('SUBTRACT', 1.0, y), 0.0), 1.4)), clump)
    else:
        x = op('SUBTRACT', op('MULTIPLY', xyz.outputs[0], 2.0), 1.0)
        a = op('MULTIPLY', op('MULTIPLY', op('SUBTRACT', 1.0, op('MULTIPLY', x, x)), op('POWER', op('MAXIMUM', op('SUBTRACT', 1.0, y), 0.0), 1.1)), clump)
    e = N.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = (*col, 1)
    lp, t, mx = N.new('ShaderNodeLightPath'), N.new('ShaderNodeBsdfTransparent'), N.new('ShaderNodeMixShader')
    k.new(op('MULTIPLY', op('MULTIPLY', a, most), lp.outputs['Is Camera Ray']), mx.inputs['Fac'])
    k.new(t.outputs[0], mx.inputs[1])
    k.new(e.outputs[0], mx.inputs[2])
    k.new(mx.outputs[0], N['Material Output'].inputs['Surface'])
    return m


def smoke(M, x, y, z, h, w, lean, stuff='smoke'):
    """a plume, drawn out by the wind; it stands across the way one looks"""
    q = np.array((-z, x)) / math.hypot(x, z)
    a, b = np.linspace(-1, 1, 9), np.linspace(0, 1, 15)
    S, T = np.meshgrid(a, b)
    o = S * w * (.14 + .86 * T ** .8) + lean * T ** 1.5
    V = np.stack([x + o * q[0], y + T * h, z + o * q[1]], -1).reshape(-1, 3)
    i = (np.arange(14)[:, None] * 9 + np.arange(8)[None]).reshape(-1)
    f = np.stack([i, i + 1, i + 10, i + 9], 1)
    uv = np.stack([(S + 1) / 2 + x * .37, T * 1.0], -1)
    uv[..., 0] = (S + 1) / 2
    put(mesh('smoke', [(V, f, M[stuff], {'uv': uv.reshape(-1, 2)[f]})]))


def mist(M, z0, z1, x, h, y):
    """a low bank over the river, along it"""
    q = np.linspace(z0, z1, 40)
    V = np.concatenate([np.stack([x + 20 * np.sin(q / 90), np.full(40, y + k * h), q], 1) for k in np.linspace(0, 1, 7)])
    i = (np.arange(6)[:, None] * 40 + np.arange(39)[None]).ravel()
    f = np.stack([i, i + 1, i + 41, i + 40], 1)
    uv = np.concatenate([np.stack([(q - z0) / 60, np.full(40, k)], 1) for k in np.linspace(0, 1, 7)])
    put(mesh('mist', [(V, f, M['mist'], {'uv': uv[f]})]))


# ---- the citadel's other buildings ------------------------------------------------------------------------------------------------------------

def citadel(M, X):
    t = Town(77)
    r = t.r
    big = dict(fine=2, sides='wnse', rich=2.2)
    # the wall along its edge with square towers
    for z0, z1 in ((-222, -58), (62, 156)):
        t.add('wall', 24.6, 25.6, G, P + .3, z0, z1, col=BRICK[1])
        for z in np.arange(z1 - 4, z0, -46) if z0 < 0 else np.arange(z0 + 4, z1, 46):
            t.add('wall', 22, 30, G, P + 2.6, z - 4, z + 4, col=BRICK[0])
            for a, b, c, d in ((22, 30, z - 4, z - 3.5), (22, 30, z + 3.5, z + 4), (22, 22.5, z - 4, z + 4), (29.5, 30, z - 4, z + 4)):
                t.add('wall', a, b, P + 2.5, P + 3.5, c, d, col=BRICK[1])
    for z in (-224, 158):
        t.add('wall', -128, 27, G, P + 1.6, z - 1.7, z + 1.7, col=BRICK[1])
        for x in np.arange(-122, 20, 36):
            t.add('wall', x - 5, x + 5, G, P + 3.6, z - 5, z + 5, col=BRICK[0])
    t.add('wall', -131, -127.5, G, P + 1.6, -226, 160, col=BRICK[1])
    # north: a long house of many rooms, houses, the hall behind the bath
    t.lots(-16, 20, -92, -44, P, 20, tall=1.25, **big)
    t.lots(-14, 19, -150, -100, P, 19, tall=1.1, **big)
    t.lots(-14, 19, -214, -158, P, 21, tall=1.1, **big)
    t.lots(-74, -28, -214, -160, P, 20, tall=1.1, **big)
    t.lots(-120, -84, -214, -120, P, 21, **big)
    # the granary: a great block of brick piers with air between them, a store of wood on it
    gx0, gx1, gz0, gz1 = -88, -34, -96, -58
    t.add('wall', gx0 - 3, gx1 + 3, P - 2, P + .9, gz0 - 3, gz1 + 3, col=BRICK[2])
    n, m = 9, 3
    for i in range(n):
        for j in range(m):
            a, b = gx0 + (gx1 - gx0) * i / n, gz0 + (gz1 - gz0) * j / m
            t.add('wall', a + .7, a + (gx1 - gx0) / n - .7, P + .8, P + 4.6, b + .7, b + (gz1 - gz0) / m - .7, col=BRICK[i % 3] * (1 + .05 * j))
    t.add('wood', gx0, gx1, P + 4.6, P + 5.0, gz0, gz1)
    for x in np.arange(gx0 + .4, gx1, 1.05):                                                          # its walls of upright planks
        for z in (gz0, gz1):
            t.add('wood', x, x + .92, P + 5.0, P + 10.4, z - .16, z + .16)
    for z in np.arange(gz0 + .4, gz1, 1.05):
        for x in (gx0, gx1):
            t.add('wood', x - .16, x + .16, P + 5.0, P + 10.4, z, z + .92)
    for i in range(n + 1):
        x = gx0 + (gx1 - gx0) * i / n
        for z in (gz0 - .35, gz1 + .35):
            t.add('wood', x - .28, x + .28, P + 4.6, P + 11.0, z - .28, z + .28)
    for i in range(n):                                                                                # doors high up, where the sacks go in
        x = gx0 + (gx1 - gx0) * (i + .5) / n
        t.add('dark', x - .9, x + .9, P + 5.2, P + 7.7, gz1 + .1, gz1 + .24)
        t.add('dark', x - .6, x + .6, P + 8.9, P + 9.7, gz1 + .1, gz1 + .24)
    t.add('roof', gx0 - 1.6, gx1 + 1.6, P + 10.9, P + 11.5, gz0 - 1.6, gz1 + 1.6, col=ROOF[0])
    for z in np.arange(gz0, gz1, 1.3):
        t.add('wood', gx0 - 2.2, gx1 + 2.2, P + 10.55, P + 10.9, z, z + .3)
    # west and south
    t.lots(-124, -96, -50, 60, P, 20, **big)
    t.lots(-78, -46, 34, 74, P, 19, **big)
    # the hall of pillars: twenty square piers in rows of five
    for i in range(5):
        for j in range(5):
            x, z = -14 + i * 6.6, 62 + j * 6.6
            t.add('wall', x - .8, x + .8, P - 1, P + 6.2, z - .8, z + .8, col=BRICK[1])
    for j in range(5):
        t.add('wood', -17, 15.5, P + 6.2, P + 6.7, 62 + j * 6.6 - .3, 62 + j * 6.6 + .3)
    t.add('roof', -17.6, 16.2, P + 6.7, P + 7.2, 58.5, 92, col=ROOF[2])
    for b in ((-17.6, 16.2, 58.5, 58.9), (-17.6, 16.2, 91.6, 92), (-17.6, -17.2, 58.5, 92), (15.8, 16.2, 58.5, 92)):
        t.add('wall', b[0], b[1], P + 7.1, P + 8.1, b[2], b[3], col=BRICK[3])
    for i in range(6):
        t.folk.append((-12 + i * 5, P + 7.2, 60 + r.random() * 26))
    t.lots(-44, 18, 104, 150, P, 20, tall=1.1, **big)
    t.lots(-120, -56, 90, 150, P, 21, **big)
    for i in range(46):                                                                               # people going about
        t.folk.append((r.uniform(-92, 18), P, r.choice([r.uniform(-56, -30), r.uniform(28, 56), r.uniform(94, 102)])))
    t.build(M, 'citadel', X)
    spots = [(-24, -46), (-31, -40), (22, -96), (-22, -98), (-27, -118), (21, -154), (-79, -52), (-93, -70), (-24, 40), (-30, 52), (20, 54), (-40, 84), (-86, 22), (-90, 80), (-50, 98), (22, 98), (-108, 70), (-80, -112), (-30, -152), (4, 98), (-60, -130), (-112, -112)]
    spread(X['palm'], [(x, P - .3, z) for x, z in spots], r, (.62, .95))
    spread(X['big'], [(-26, P - .2, -64), (-90, P - .2, 6), (-36, P - .2, 66), (22, P - .2, 36), (-74, P - .2, -30), (-20, P - .2, 100), (-50, P - .2, -140)], r, (.85, 1.15))


def lower_town(M, X):
    t = Town(2500)
    r = t.r
    y = G + 2.6
    xs = [(104, 166), (171, 236), (246, 309), (314, 380)]                                              # the great street runs north between 236 and 246
    zs = [(-478, -402), (-396, -318), (-311, -232), (-226, -152), (-146, -80), (-74, -7.5), (5.5, 74), (80, 152), (158, 232), (239, 316), (322, 396), (402, 478)]
    for i, (x0, x1) in enumerate(xs):
        for j, (z0, z1) in enumerate(zs):
            if (i, j) == (1, 7):                                                                      # a market
                for k in range(34):
                    a, b = x0 + 5 + (k % 7) * 8.4 + r.uniform(-1, 1), z0 + 6 + (k // 7) * 12.5 + r.uniform(-1, 1)
                    c = CLOTH[r.integers(len(CLOTH))]
                    t.sheet((a, y + 2.6, b), (a, y + 2.6, b + 3.6), (3.4, -.5, 0), c, .18, WHITE if r.random() < .5 else None)
                    t.poles += [(a + p, y, b + q, 2.6 - .13 * p) for p in (0, 3.4) for q in (0, 3.6)]
                    t.folk += [(a + r.uniform(-1, 5), y, b + r.uniform(-1.5, 5)) for _ in range(4)]
                    t.jars += [(a + 1 + q * .5, y, b + 1) for q in range(4)]
                continue
            t.lots(x0, x1, z0, z1, y, 17.5, rich=1.6 if j in (5, 6) else 1.0, low=i == 3)
    for x in np.arange(108, 392, 5.5):                                                                 # people along the two great streets
        if r.random() < .7:
            t.folk.append((x, y, r.uniform(-6.5, 4.5)))
    for z in np.arange(-380, 380, 7.0):
        if r.random() < .5:
            t.folk.append((r.uniform(238, 244), y, z))
    # the landing place, where the street comes to the river: steps, and a store with a roof of leaves
    for k in range(9):
        t.add('wall', 391 + k * 1.5, 420, WATER - 3, y - .3 - k * .5, -52, 50, col=BRICK[k % 5] * 1.04)
    for z in np.arange(-48, 48, 6.4):
        t.folk += [(394 + r.uniform(0, 10), y - .4 - 1.6, z + r.uniform(-2, 2))]
        t.jars += [(392 + q * .7, y - .3, z + 2) for q in range(5)]
    for a, b in ((-46, -22), (18, 44)):
        for z in np.linspace(a, b, 5):
            t.poles += [(378, y, z, 4.4), (389, y, z, 3.4)]
        t.sheet((377, y + 4.5, a - 1), (377, y + 4.5, b + 1), (13, -1.2, 0), (.42, .32, .16), .1)
    t.build(M, 'town', X)
    # wells at the corners of the streets
    v = heap([(spun([(1.35, -1), (1.35, 1.0), (.95, 1.0), (.95, 0)], 16)[0] + [x, y, z], spun([(1.35, -1), (1.35, 1.0), (.95, 1.0), (.95, 0)], 16)[1]) for x, z in ((168.5, -77), (240, -149), (311, 77), (168.5, 155), (243, 77), (168.5, -229))])
    put(mesh('wells', [(*v, M['wall'], {'col': BRICK[1]})]))
    for i in range(11):                                                                                # breakfast fires
        x, z = r.uniform(120, 370), r.uniform(-330, 330)
        smoke(M, x, y + 6, z, r.uniform(20, 32), r.uniform(3.0, 4.6), r.uniform(16, 28))
    for x, z in ((84, -250), (70, 268), (420, 560), (88, 330), (430, -620)):                           # the brick makers' kilns outside the town
        v = spun([(4.6, -1), (4.1, 3.0), (3.2, 5.2), (1.5, 6.2), (1.2, 6.2), (1.1, 5)], 20)
        put(mesh('kiln', [(*v, M['wall'], {'col': BRICK[2] * .8, 'smooth': True})]), (x, float(land(x, z)), z))
        smoke(M, x, float(land(x, z)) + 6, z, 62, 6.5, 40)


def country(M, X):
    """gardens between citadel and town, the road with its carts, the river with its boats, and the green land beyond"""
    r = np.random.default_rng(8)
    lay = lambda x, z, dy=0.0: np.stack([x, land(x, z) + dy, z], 1)
    n = 190
    x, z = r.uniform(42, 97, n), r.uniform(-470, 470, n)
    ok = (np.abs(x - 66 - 7 * np.sin(z / 130)) > 9) & (np.abs(z + 21) > 9)
    spread(X['palm'], lay(x[ok], z[ok], -.3), r, (.60, 1.0))
    z = r.uniform(-215, 150, 520)                                                                      # bushes on the citadel's slope
    x = rim(z) + r.uniform(-5, 21, 520)
    spread(X['tree'], lay(x, z, -.9), r, (.24, .62))
    n = 210
    x, z = r.uniform(42, 97, n), r.uniform(-470, 470, n)
    ok = (np.abs(x - 66 - 7 * np.sin(z / 130)) > 10) & (np.abs(z + 21) > 10)
    spread(X['tree'], lay(x[ok], z[ok], -.2), r, (.85, 1.6))
    for i, (z, turn) in enumerate(((-150, 0), (-96, math.pi), (-46, 0), (18, 0), (58, math.pi), (124, 0), (210, math.pi), (-240, 0))):
        x = 66 + 7 * math.sin(z / 130) + (2.2 if turn else -2.2)
        put(X['cart'], (x, float(land(x, z)), z), turn + .02 * i)
    for i in range(70):
        z = r.uniform(-330, 330)
        x = 66 + 7 * math.sin(z / 130) + r.uniform(-4, 4)
        spread([X['folk'][i % 12]], [(x, float(land(x, z)), z)], r, .86)
    # boats: at the landing place, and on the river
    B = X['boats']
    for i, z in enumerate((-46, -37, -27, -12, 2, 13, 27, 38, 47)):
        put(B[3 + i % 2], (430 + (i % 3) * 3, WATER + .75, z), r.normal(0, .10) + (0 if i % 2 else math.pi), 1.0)
    for x, z, k, turn, s in ((560, -160, 0, 1.2, 1.5), (640, -40, 1, 1.85, 1.5), (590, 118, 2, 1.3, 1.45), (720, -285, 0, 1.45, 1.6), (780, 70, 1, 1.4, 1.6), (650, 250, 3, 1.75, 1.5), (600, -350, 2, 1.62, 1.5), (850, -120, 2, 1.8, 1.7), (560, 300, 4, 1.35, 1.4), (760, 470, 0, 1.5, 1.6), (690, -660, 1, 1.5, 1.7), (590, 610, 1, 1.62, 1.6),
                            (575, -235, 4, 1.75, 1.4), (700, 165, 4, 1.4, 1.5), (640, 380, 2, 1.45, 1.6), (880, 250, 1, 1.5, 1.8), (610, 40, 3, 1.72, 1.4), (740, -500, 3, 1.4, 1.5), (860, -330, 0, 1.75, 1.8), (560, -70, 4, 1.45, 1.4)):
        put(B[k], (x, WATER + .75, z), turn, s)
    # the river's edges and the far bank: palms, tamarisks, high grass
    def bank(n, lo, hi, z0, z1, kinds, size):
        z = r.uniform(z0, z1, n)
        c, half = middle(z)
        x = c + half * np.sign(lo) + r.uniform(lo, hi, n) * 1.0
        spread(kinds, lay(x, z, -.3), r, size)
    bank(330, 30, 260, -1700, 1700, X['palm'], (.75, 1.15))
    bank(1500, 20, 300, -1900, 1900, X['tree'], (.8, 1.7))
    bank(240, 340, 1500, -2400, 2400, X['palm'], (.8, 1.2))
    bank(1800, 260, 2600, -3200, 3200, X['tree'], (.9, 2.1))
    bank(1500, 8, 34, -900, 900, X['grass'], (.8, 1.5))
    bank(800, -40, -9, -900, 900, X['grass'], (.7, 1.3))
    bank(70, -46, -12, -900, -520, X['palm'], (.75, 1.1))
    bank(70, -46, -12, 520, 900, X['palm'], (.75, 1.1))
    bank(60, -60, -14, -900, -500, X['tree'], (.6, 1.1))
    bank(60, -60, -14, 500, 900, X['tree'], (.6, 1.1))
    # west, north and south: trees along the fields, groves
    n = 1500
    a, d = r.uniform(0, TAU, n), 190 + 3400 * r.random(n) ** 1.5
    x, z = np.sin(a) * d, -np.cos(a) * d
    ok = ((x < 20) | (np.abs(z) > 520)) & (x < 330) & ~((np.abs(x + 50) < 90) & (np.abs(z + 33) < 205))
    x, z = np.where(r.random(n) < .6, np.round(x / 62) * 62, x), z
    ok &= x < 330
    spread(X['tree'], lay(x[ok], z[ok], -.2), r, (.7, 1.4))
    for cx, cz, m in ((-190, -60, 40), (-240, 90, 44), (-330, -170, 50), (-160, 210, 36), (-420, 30, 46), (-90, -330, 40), (60, -560, 44), (-60, 300, 44), (90, 620, 46), (-520, -330, 60), (-560, 260, 60), (-260, -520, 60), (-230, 520, 60), (-900, -100, 80), (-860, 420, 80), (-800, -620, 80)):
        spread(X['palm'], lay(cx + r.normal(0, 26 + m * .3, m), cz + r.normal(0, 26 + m * .3, m), -.3), r, (.7, 1.1))
    # villages
    t = Town(31)
    for cx, cz, m in ((-300, -30, 9), (-420, 190, 8), (-250, -330, 8), (-640, -120, 10), (980, -160, 9), (1050, 210, 9), (960, -620, 8), (1000, 640, 8), (-330, 420, 8), (120, 700, 8), (110, -680, 8)):
        for i in range(m):
            x, z = cx + (i % 4) * 14 + r.uniform(-3, 3), cz + (i // 4) * 15 + r.uniform(-3, 3)
            t.house(x, x + r.uniform(8, 12), z, z + r.uniform(8, 12), float(land(x, z)), sides='wnse')
        smoke(M, cx + 20, float(land(cx, cz)) + 5, cz + 12, 34, 3.2, 20)
    t.build(M, 'villages', X)
    n = 60                                                                                            # cattle at pasture
    a, d = r.uniform(math.pi * 1.05, math.pi * 1.95, n), r.uniform(170, 420, n)
    spread([X['cow']], lay(np.sin(a) * d, -np.cos(a) * d), r, (.9, 1.1))
    for z0, z1, x, h in ((-1500, -200, 820, 8), (-420, 620, 900, 7), (150, 1500, 860, 9), (-2600, -900, 800, 12), (900, 2600, 800, 12), (-1200, 1200, 985, 13)):
        mist(M, z0, z1, x, h, WATER)


def build():
    q = material
    M = {
        'land': q('land', None, .97, noise=.16, scale=.05, bump=.25), 'water': q('water', (.030, .062, .058), .06), 'wall': q('wall', None, .93, noise=.13, scale=.45, bump=.03, courses=(.13, .42)), 'roof': q('roof', None, .95, noise=.16, scale=.6, bump=.03),
        'wood': q('wood', (.16, .088, .045), .8, noise=.3, scale=1.5), 'dark': q('dark', (.022, .015, .012), .95), 'cloth': q('cloth', None, .9, thin=.35), 'skin': q('skin', None, .8), 'beast': q('beast', None, .8), 'clay': q('clay', (.46, .20, .10), .8),
        'plank': q('plank', (.24, .15, .085), .85, noise=.2, scale=2), 'reed': q('reed', (.42, .32, .16), .9, noise=.25, scale=3), 'bark': q('bark', (.15, .10, .065), .95, noise=.2, scale=3), 'palm': q('palm', (.095, .150, .045), .6, thin=.28, vary=.25), 'rib': q('rib', (.22, .22, .09), .7), 'dry': q('dry', (.32, .22, .10), .9, thin=.2), 'date': q('date', (.42, .17, .04), .6),
        'neem': q('neem', (.075, .135, .035), .7, thin=.30, vary=.35), 'tamarisk': q('tamarisk', (.15, .185, .085), .8, thin=.25, vary=.3), 'pipal': q('pipal', (.105, .185, .045), .55, thin=.34, vary=.15), 'grass': q('grass', (.30, .30, .115), .8, thin=.3, vary=.3), 'ear': q('ear', (.66, .58, .42), .9, thin=.4),
        'painted': W.lamp('painted', None, (1, .9, .8)), 'smoke': plume('smoke', (1.25, 1.12, 1.06), .62, 4.0), 'mist': plume('mist', (2.0, 1.55, 1.15), .46, 3.0),
    }
    N, k = W.links(M['water'])                                                                        # small waves, drawn out across the wind
    b, n, mp, c = N['Principled BSDF'], N.new('ShaderNodeTexNoise'), N.new('ShaderNodeMapping'), N.new('ShaderNodeTexCoord')
    mp.inputs['Scale'].default_value = (.22, .075, .2)
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Roughness'].default_value = 1.0, 6, .62
    u = N.new('ShaderNodeBump')
    u.inputs['Distance'].default_value, u.inputs['Strength'].default_value = 1.1, .55
    k.new(c.outputs['Object'], mp.inputs['Vector'])
    k.new(mp.outputs['Vector'], n.inputs['Vector'])
    k.new(n.outputs['Fac'], u.inputs['Height'])
    k.new(u.outputs['Normal'], b.inputs['Normal'])
    ox, f = NILE.ox()
    pot = lambda s: spun([(.05, 0), (.34, .06), (.46, .42), (.26, .86), (.22, .98), (.30, 1.06)], 10)
    X = {
        'palm': [NILE.palm('palm%d' % i, 20 + i, M, h, lean, n, L) for i, (h, lean, n, L) in enumerate(((13, 1.2, 38, 5.2), (16, 2.4, 40, 5.6), (10, .6, 34, 5.0), (18, 1.4, 42, 5.4), (14, 3.2, 36, 5.2)))],
        'tree': [W.tree('tree%d' % i, 50 + i, M, M[('neem', 'tamarisk', 'neem', 'tamarisk')[i]], (3.4, 3.0, 4.2, 3.8)[i], (3.0, 1.6, 3.6, 2.0)[i], (.80, .70, .72, .62)[i], 1.25) for i in range(4)],
        'big': [W.tree('pipal%d' % i, 60 + i, M, M['pipal'], 6.4, 5.0, .82, 2.1) for i in range(2)],
        'grass': [W.tuft('grass%d' % i, 70 + i, M['grass'], 60, 1.7, 3.0, .055, (M['ear'], 5, .10)) for i in range(3)],
        'folk': crowd(M), 'jars': [mesh('pot', [(*pot(1), M['clay'], {'smooth': True})])], 'cart': cart(M), 'cow': mesh('cow', [(ox, f, M['beast'], {'col': (.60, .52, .42), 'smooth': True})]),
        'boats': [boat(M, 1, MADDER), boat(M, 2, INDIGO), boat(M, 3, TURMERIC), boat(M, 4), boat(M, 5)],
    }
    ground(M)
    lower_town(M, X)
    citadel(M, X)
    country(M, X)


def main(out, sky, samples=48, scale=1.0, layers=('town', 'north', 'south')):
    W.begin('indus', EYE, SUN, haze=HAZE)
    build()
    W.light(os.path.join(sky, 'sky.npy'), 5.6, (1, .76, .49), .012, 3.2)
    os.makedirs(out, exist_ok=True)
    for l in layers:
        W.render(out, l, samples, scale)


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], int(a[2]) if len(a) > 2 else 48, float(a[3]) if len(a) > 3 else 1.0, a[4].split(',') if len(a) > 4 else ('town', 'north', 'south'))
