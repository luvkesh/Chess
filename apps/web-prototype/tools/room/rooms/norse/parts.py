"""What is carved for the Norse Fireside.   Run with Blender's Python: parts.py OUT [names...]     (LOOK=folder: a quick look)
    dragon   the head of a beast on its bent neck, as on the ship of Oseberg: it grows out of a post, stands on y = 0 and looks to +z,
             3.1 high; ribbons of red and yellow are plaited round its neck, its mouth is open
    ship     the same head in few triangles, for the longship on the fjord
    raven    a raven at rest, on y = 0, looking to +z, a little to its left; one long from beak to tail
Solids (../../sdf.py) thinned to some thousand triangles that keep the fine ones' normals (../../carve.py)."""
import math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..', '..'), HERE]
import carve
import sdf as S
from sdf import f32, smin, smax, egg, bar, ball, rope, step
from carve import mirrored

STUFFS = ['oak', 'birch', 'cut', 'rope', 'iron', 'fur', 'bronze', 'bone', 'gold', 'silver', 'red', 'ochre', 'apple', 'soot', 'wool', 'leather']      # as in ../norse.js
W = carve.Sheet(STUFFS)
TAU = 2 * math.pi


def spline(pts, n):
    """a smooth way through the points, `n` places on it"""
    P = np.asarray(pts, float)
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    t = np.linspace(0, len(P) - 1, n)
    i = np.minimum(t.astype(int), len(P) - 2)
    u = (t - i)[:, None]
    a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]
    return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3)


# ---- the dragon's neck: a bent oval rod in the plane x = 0 -------------------------------------------------------------------
WAY = spline([(-.5, .02), (0, .02), (.62, -.12), (1.22, -.22), (1.78, -.10), (2.20, .18), (2.46, .50)], 72)       # y, z
STEP = np.r_[0, np.cumsum(np.linalg.norm(np.diff(WAY, axis=0), axis=1))]
LONG = STEP[-1]


def along(p):
    """for every point: how far along the neck it is, how far before (+) or behind the neck's middle line, and to the side"""
    q = p[:, 1:].astype(f32)
    best, v, a = np.full(len(q), 1e9, f32), np.zeros(len(q), f32), np.zeros(len(q), f32)
    for i in range(len(WAY) - 1):
        o, d = WAY[i].astype(f32), (WAY[i + 1] - WAY[i]).astype(f32)
        l = float(np.hypot(*d))
        w = q - o
        t = np.clip(w @ d / (l * l), 0, 1)
        e = w - t[:, None] * d
        r = np.hypot(e[:, 0], e[:, 1])
        k = r < best
        best[k], v[k] = r[k], (STEP[i] + t * l)[k]
        a[k] = (r * np.sign(w[:, 1] * d[0] - w[:, 0] * d[1]))[k]
    return v, a


def neck(p, grow=0.0):
    """distance to its skin; the angle round it (0 before, pi behind); how far along"""
    v, a = along(p)
    rx = np.interp(v, [0, .5, 1.1, 1.8, 2.5, LONG], [.36, .36, .33, .30, .30, .34]).astype(f32) + grow
    ra = np.interp(v, [0, .5, 1.1, 1.8, 2.5, LONG], [.44, .44, .41, .38, .38, .36]).astype(f32) + grow
    k = np.sqrt((p[:, 0] / rx) ** 2 + (a / ra) ** 2)
    return (k - 1) * np.minimum(rx, ra), np.arctan2(p[:, 0] / rx, a / ra), v


TURNS = 2.55            # how fast the ribbons wind: radians a unit


def ribbon(way):
    """one of the two pairs of ribbons that wind round the neck against each other"""
    def fn(p):
        d, u, v = neck(p)
        w = np.angle(np.exp(2j * (u - way * TURNS * v))) / 2                                       # two of them, half a turn apart
        over = way * np.cos(2 * TURNS * v)
        side = np.abs(w) * .345 / math.hypot(1, TURNS * .345)
        band = smax(d - .034 - .026 * over, side - .080, .045)
        return smax(smax(band, -(d + .05), .02), smax(.40 - v, v - 2.30, .02), .02)
    return fn


def pearls(p):
    """a gilt boss in every lozenge between the ribbons"""
    d, u, v = neck(p)
    k = TAU / 4
    j = np.round(u / k)
    w = v * 2 * TURNS / math.pi                                                                         # crossings lie at whole numbers for the front and back, at halves for the sides
    odd = np.mod(j, 2) * 1.0
    m = np.round(w - .5 - odd * .0) + .5
    q = np.sqrt(((u - j * k) * .345) ** 2 + ((w - m) * math.pi / (2 * TURNS)) ** 2 + d * d) - .056
    return smax(q, smax(.62 - v, v - 2.12, .01), .01)


def collars(p):
    d, u, v = neck(p)
    out = np.full(len(p), 1e9, f32)
    for c in (.34, 2.36):
        out = np.minimum(out, smax(np.abs(v - c) - .085, np.abs(d - .02) - .035 - .018 * np.cos((v - c) * 60), .02))
    return out


def mane(p):
    """a crest down the back of the neck that breaks into rolling locks"""
    v, a = along(p)
    back = -a - np.interp(v, [0, .5, 1.1, 1.8, 2.5, LONG], [.44, .44, .41, .38, .38, .36]).astype(f32)
    q = np.stack([p[:, 0] * .62, v, back], 1).astype(f32)
    d = rope(q, np.c_[np.zeros(24), np.linspace(.42, 2.90, 24), np.full(24, .0)], .062)
    n = 30
    for i, v0 in enumerate((2.94, 2.52, 2.10, 1.68, 1.26, .84)):
        k = 1 - .05 * i
        t = np.linspace(0, 1, n)
        th, r = math.radians(40) + t * 1.42 * TAU, .150 * k * (1 - .82 * t)
        c = (v0 - .205 * k, .165 * k)
        pts = np.vstack([[0, v0 + .06, -.03], np.stack([0 * t, c[0] + np.cos(th) * r, c[1] + np.sin(th) * r], 1)])
        d = np.minimum(d, rope(q, pts, np.r_[.070, np.linspace(.062, .034, n)] * k))
    return d


# ---- the head, cut after its outline from the side (z, y), as the carvers did
TOP = spline([(.02, 2.62), (.18, 2.86), (.42, 3.00), (.66, 2.99), (.94, 2.84), (1.26, 2.72), (1.56, 2.72), (1.80, 2.84), (1.96, 2.92),
              (2.09, 2.84), (2.10, 2.66), (1.98, 2.50), (1.74, 2.42), (1.42, 2.385), (1.12, 2.33), (.90, 2.22), (.74, 2.06), (.48, 1.98), (.16, 2.06), (-.05, 2.30)], 150)
LOW = spline([(.60, 2.16), (.90, 2.075), (1.20, 2.03), (1.50, 2.055), (1.74, 2.16), (1.89, 2.15), (1.965, 2.02), (1.92, 1.88), (1.79, 1.82), (1.68, 1.87), (1.68, 1.96), (1.76, 1.985), (1.80, 1.945), (1.77, 1.90), (1.735, 1.925),
              (1.66, 1.93), (1.50, 1.86), (1.20, 1.81), (.90, 1.82), (.62, 1.88), (.44, 2.00)], 100)
WIDE = ([-.1, .2, .62, .95, 1.30, 1.70, 2.0, 2.2], [.30, .35, .375, .315, .245, .195, .150, .12])


def cut(p, line, slim=1.0, k=.20, at=0):
    """a board of the given outline, its edges rounded off to `k`"""
    lo, hi = line.min(0) - .3, line.max(0) + .3
    zy = p[:, [2, 1]]
    near = ((zy > lo) & (zy < hi)).all(1)
    d2 = np.linalg.norm(np.maximum(np.maximum(lo - zy, zy - hi), 0), axis=1) + .3
    if near.any():
        d2[near] = S.outline(zy[near], line)
    w = np.interp(p[:, 2], *WIDE).astype(f32) * slim
    return smax(d2, np.abs(p[:, 0]) - w, k)


def side(p, pts, r, out=0.0, slim=1.0):
    """a cord laid on the side of the head: pts are (z, y)"""
    q = mirrored(p)
    P = np.asarray(pts, float)
    x = np.interp(P[:, 0], *WIDE) * slim + out
    return rope(q, np.c_[x, P[:, 1], P[:, 0]], r)


EYE = (.90, 2.70)


def almond(p, long, high):
    """the eye's shape seen from the side, its point turned to the nose: how far outside"""
    q = mirrored(p)
    z, y = q[:, 2] - EYE[0], q[:, 1] - EYE[1]
    a = -.34
    u, v = z * math.cos(a) + y * math.sin(a), -z * math.sin(a) + y * math.cos(a)
    r = (long * long + high * high) / (2 * high)
    return np.maximum(np.hypot(u, v - (high - r)) - r, np.hypot(u, v + (high - r)) - r), q[:, 0]


def head(p):
    d = cut(p, TOP)
    d = smin(d, cut(p, LOW, .92, .14), .03)
    d = smax(d, -cut(p, np.array([(.98, 2.24), (1.75, 2.30), (2.30, 2.30), (2.30, 2.12), (1.74, 2.17), (1.2, 2.06)]), .52, .05), .03)      # hollow between the jaws
    t = np.linspace(0, 1, 26)
    th, r = -.35 + t * 1.45 * TAU, .165 * (1 - .80 * t)
    d = smin(d, rope(p * np.array([.55, 1, 1], f32), np.vstack([spline([(0, 2.72, 1.80), (0, 2.86, 1.98), (0, 3.02, 2.03)], 8)[:-1], np.stack([0 * t, 3.11 + np.sin(th) * r, 1.875 + np.cos(th) * r], 1)]), np.r_[np.linspace(.085, .066, 7), np.linspace(.064, .032, 26)]), .05)      # the nose rolls up at its end
    e, x = almond(p, .215, .125)
    d = smax(d, -np.maximum(e, .275 - x), .025)                                                       # the eye lies in a hollow with a raised rim
    d = smin(d, smax(np.abs(e - .030) - .024, np.abs(x - .310) - .050, .02), .012)
    d = smin(d, side(p, spline([(.99, 2.265), (1.16, 2.375), (1.44, 2.425), (1.74, 2.465), (1.95, 2.55), (2.03, 2.68), (2.00, 2.84), (1.90, 2.93)], 22), .034, -.045), .018)      # the lip
    d = smin(d, side(p, spline([(.66, 2.03), (.92, 1.98), (1.20, 1.945), (1.50, 1.97), (1.70, 2.06)], 14), .028, -.045, .92), .018)
    t = np.linspace(0, 1, 30)
    d = smin(d, side(p, np.c_[.47 + np.cos(-.6 + t * 1.5 * TAU) * .185 * (1 - .8 * t), 2.36 + np.sin(-.6 + t * 1.5 * TAU) * .185 * (1 - .8 * t)], np.linspace(.040, .026, 30), -.025), .012)      # a spiral on the cheek
    d = smin(d, side(p, np.c_[1.80 + np.cos(2.4 - t * 1.3 * TAU) * .095 * (1 - .75 * t), 2.70 + np.sin(2.4 - t * 1.3 * TAU) * .095 * (1 - .75 * t)], np.linspace(.026, .017, 30), -.035), .010)      # and on the nose
    for i in range(3):                                                                                     # wrinkles over the snout
        d = d + .016 * np.exp(-((p[:, 2] - 1.18 - .13 * i + .25 * (2.75 - p[:, 1])) / .020) ** 2) * step(2.50, 2.58, p[:, 1])
    return d


def body(p):
    d, u, v = neck(p)
    return smin(d, head(p), .06)


def lappets(p):
    """over each eye a band begins that sweeps back past the ear and rolls up"""
    q = mirrored(p) * np.array([.72, 1, 1], f32)
    t = np.linspace(0, 1, 26)
    pts = np.vstack([spline([(.200, 2.80, 1.20), (.275, 2.90, 1.02), (.325, 2.93, .80), (.345, 2.84, .56), (.350, 2.80, .30), (.350, 2.90, .04), (.345, 3.05, -.12)], 26)[:-1],
                     np.stack([np.full(26, .345), 3.12 + np.sin(-.55 - math.pi / 2 - t * 1.35 * TAU + .1) * .165 * (1 - .8 * t) + .07, -.235 + np.cos(-.55 - math.pi / 2 - t * 1.35 * TAU + 1.75) * .165 * (1 - .8 * t)], 1)[:0]])
    # the roll at its end
    c = np.array([3.13, -.27])
    a = math.atan2(3.05 - c[0], -.12 - c[1])
    roll = np.stack([np.full(26, .345), c[0] + np.sin(a + t * 1.5 * TAU) * .17 * (1 - .8 * t), c[1] + np.cos(a + t * 1.5 * TAU) * .17 * (1 - .8 * t)], 1)
    pts = np.vstack([pts, roll])
    pts[:, 0] *= .72
    r = np.r_[np.interp(np.linspace(0, 1, 25), [0, .3, 1], [.030, .062, .074]), np.linspace(.074, .036, 26)]
    return rope(q, pts, r)


def eyes(p):
    e, x = almond(p, .20, .112)
    return smax(e, np.sqrt((x - .245) ** 2 + (p[:, 2] - EYE[0]) ** 2 * .25 + (p[:, 1] - EYE[1]) ** 2 * .3) - .062, .02)


def pupils(p):
    return egg(mirrored(p), (.300, 2.70, .905), (.024, .062, .062))


def teeth(p):
    q = mirrored(p)
    d = np.full(len(p), 1e9, f32)
    x = lambda z, s: float(np.interp(z, *WIDE)) * s - .055
    up, lo = lambda z: float(np.interp(z, [.9, 1.12, 1.42, 1.74, 1.98], [2.25, 2.34, 2.40, 2.43, 2.51])), lambda z: float(np.interp(z, [.9, 1.2, 1.5, 1.74], [2.06, 2.02, 2.04, 2.13]))
    for z, l in ((1.13, .12), (1.27, .14), (1.41, .14), (1.55, .14)):
        d = np.minimum(d, bar(q, (x(z, 1), up(z), z), (x(z, 1), up(z) - l, z - .02), .046, .006))
    for z, l in ((1.06, .10), (1.20, .13), (1.34, .14), (1.48, .13)):
        d = np.minimum(d, bar(q, (x(z, .92), lo(z), z), (x(z, .92), lo(z) + l, z - .02), .042, .006))
    return np.minimum(d, rope(q, [(x(1.78, 1), 2.46, 1.80), (x(1.78, 1), 2.32, 1.80), (x(1.78, 1), 2.17, 1.74)], [.060, .046, .006]))


def tongue(p):
    return rope(p * np.array([.58, 1, 1], f32), spline([(0, 2.16, .92), (0, 2.17, 1.25), (0, 2.215, 1.60), (0, 2.25, 1.95), (0, 2.18, 2.22), (0, 2.04, 2.30), (0, 1.98, 2.20), (0, 2.05, 2.13)], 26), np.interp(np.arange(26) / 25, [0, .5, .85, 1], [.060, .062, .044, .022]))


def dragon(k=1.0):
    n = lambda x: int(x * k)
    dark = lambda V, N: np.tile(np.array([.92, .86, .80], f32), (len(V), 1)) * (1 - .45 * step(.0, -.7, N[:, 1:2]))
    return [
        W.solid(body, (-.50, -.44, -.80), (.50, 3.44, 2.24), .018, n(2500), 'oak', dark, 1.6),
        W.solid(ribbon(1), (-.60, .20, -.90), (.60, 2.90, 1.10), .017, n(620), 'ochre', None, 1.4),
        W.solid(ribbon(-1), (-.60, .20, -.90), (.60, 2.90, 1.10), .017, n(620), 'red', None, 1.4),
        W.solid(pearls, (-.60, .50, -.90), (.60, 2.60, .80), .016, n(260), 'gold'),
        W.solid(collars, (-.60, .10, -.90), (.60, 2.95, 1.00), .017, n(380), 'gold'),
        W.solid(mane, (-.24, .20, -1.10), (.24, 3.60, .40), .017, n(1050), 'red', None, 1.4),
        W.solid(lappets, (-.60, 2.60, -.60), (.60, 3.45, 1.35), .015, n(640), 'ochre', None, 1.4),
        W.solid(eyes, (-.40, 2.50, .60), (.40, 2.90, 1.20), .012, n(110), 'gold'),
        W.solid(pupils, (-.40, 2.60, .80), (.40, 2.80, 1.02), .008, n(60), 'soot'),
        W.solid(teeth, (-.32, 1.95, .90), (.32, 2.62, 1.95), .011, n(400), 'bone'),
        W.solid(tongue, (-.25, 1.85, .80), (.25, 2.40, 2.45), .014, n(190), 'red'),
    ]


# ---- the raven ------------------------------------------------------------------------------------------------------------------
HEAD = np.array([0, .690, .185], f32)
LOOK = .46                                                                                             # it looks a little to its left


def trunk(p):
    return rope(p, spline([(0, .190, -.330), (0, .300, -.185), (0, .400, -.030), (0, .480, .075), (0, .580, .140), (0, .650, .165)], 18), np.interp(np.arange(18) / 17, [0, .25, .5, .75, 1], [.052, .120, .152, .140, .088]))


def bill(p):
    h = S.turn(p, LOOK, 1, HEAD)
    e = rope(h * np.array([1.15, 1, 1], f32), spline([(0, .700, .245), (0, .700, .320), (0, .684, .392), (0, .650, .432)], 10), np.interp(np.arange(10) / 9, [0, .5, .85, 1], [.046, .036, .020, .006]))
    return smax(e, -(np.abs(h[:, 1] - .676 + 1.3 * np.maximum(h[:, 2] - .30, 0) ** 2) - .003), .004)


def raven(p):
    q = mirrored(p)
    t = trunk(p)
    h = S.turn(p, LOOK, 1, HEAD)
    hq = np.concatenate([np.abs(h[:, :1]), h[:, 1:]], 1)
    e = egg(h, HEAD + np.array([0, .004, .012], f32), (.074, .074, .094))
    e = smin(e, egg(h, (0, .700, .262), (.044, .042, .050)), .03)                                     # bristles over the bill
    e = smax(e, -ball(hq, (.086, .712, .232), .022), .012)
    e = smin(e, egg(h, (0, .600, .232), (.050, .062, .046)), .05)                                     # the beard under its throat
    d = smin(t, e, .055)
    # folded wings: a layer on the body in the shape of a long drop, in three tiers of feathers
    z, y = q[:, 2], q[:, 1]
    u, v = (z * .80 + (y - .40) * .60), (-(z) * .60 + (y - .40) * .80)                                # along the back (forward up), across
    drop = np.sqrt(((u + .10) / .345) ** 2 + ((v - .012 + .05 * np.clip(-u, 0, 1)) / .118) ** 2) - 1
    tier = .010 + .010 * step(.05, .02, u - .5 * v) + .010 * step(-.10, -.13, u - .5 * v)
    ribs = .0045 * np.cos(v * 190) * step(-.06, -.14, u - .5 * v)
    wing = smax(t - .016 - tier - ribs, drop * .115, .016)
    d = smin(d, wing, .008)
    blade = lambda a, b, wa, wb, th: rope(q * np.array([1 / th, 1, 1], f32), [(a[0] / th, a[1], a[2]), (b[0] / th, b[1], b[2])], [wa, wb])
    d = smin(d, blade((.080, .280, -.250), (.040, .150, -.560), .058, .020, .34), .02)                  # the long feathers over the tail
    tail = S.turn(p, -.345, 0, (0, .215, -.34))
    d = smin(d, smax(S.box(tail, (0, .205, -.500), (.085, .014, .200), .010), np.abs(p[:, 0]) - .050 - .16 * (-.30 - p[:, 2]).clip(0, .22), .01), .02)
    return smin(d, bar(q, (.062, .300, -.010), (.068, .185, .022), .062, .026), .035)


def feet(p):
    q = mirrored(p)
    d = bar(q, (.068, .20, .018), (.072, .022, .046), .0155, .0135)
    for a, l in ((-.42, .115), (0, .135), (.42, .115), (math.pi, .085)):
        e = (.072 + math.sin(a) * l, .012, .046 + math.cos(a) * l)
        d = np.minimum(d, rope(q, [(.072, .022, .046), (.072 + math.sin(a) * l * .55, .026, .046 + math.cos(a) * l * .55), e, (e[0] + math.sin(a) * .022, .003, e[2] + math.cos(a) * .022)], [.014, .013, .010, .003]))
    return d


def eye(p):
    h = S.turn(p, LOOK, 1, HEAD)
    return ball(np.concatenate([np.abs(h[:, :1]), h[:, 1:]], 1), (.064, .712, .232), .0175)


def ravens(k=1.0):
    n = lambda x: int(x * k)
    coat = lambda V, N: np.array([.050, .054, .080], f32) * (1 + .55 * np.clip(N[:, 1:2], -.6, 1))
    return [W.solid(raven, (-.30, -.02, -.78), (.30, .84, .60), .0072, n(1900), 'bone', coat, .4), W.solid(bill, (-.10, .60, .10), (.30, .78, .46), .005, n(200), 'bone', (.11, .10, .10), .4),
            W.solid(feet, (-.18, -.01, -.10), (.18, .22, .26), .006, n(330), 'bone', (.10, .09, .085)), W.solid(eye, (-.12, .66, .10), (.20, .78, .34), .005, n(50), 'gold', (.45, .26, .09))]


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    for name in sys.argv[2:] or ('dragon', 'raven', 'ship'):
        gs = {'dragon': dragon, 'raven': ravens, 'ship': lambda: dragon(.24)}[name]()
        W.save(f'{sys.argv[1]}/{name}.part', gs)
        print(name, sum(len(g['F']) for g in gs), 'triangles')
        if os.environ.get('LOOK'):
            for i, e in enumerate([(1, .15, .55), (.35, .10, 1)]):
                carve.lit(gs, f"{os.environ['LOOK']}/{name}{i}.png", (760, 900), e, {})
