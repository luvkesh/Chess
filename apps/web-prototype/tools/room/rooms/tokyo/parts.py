"""What is sculpted for the Tokyo Sky Garden.   Run with Blender's Python: parts.py OUT [names...]     (LOOK=folder: a quick look)
    fox      a messenger of the rice shrine in white stone: it sits upright on y = 0, looks to +z, its tail stands like a flame behind
             it; one high to the tips of its ears; a red bib round its neck, a golden jewel in its mouth
    rock0-3  boulders as gardeners choose them: a standing one, a turtle, a broad step, a small one; moss lies where rain stays;
             they are about one wide and reach below y = 0;   stone0-3: the same in fewer triangles, for the shore
Solids (../../sdf.py) thinned to some hundred triangles that keep the fine ones' normals (../../carve.py)."""
import math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..', '..'), HERE]
import carve
import sdf as S
from sdf import f32, smin, smax, egg, bar, ball, rope, step
from carve import mirrored

STUFFS = ['granite', 'moss', 'bark', 'culm', 'cedar', 'verm', 'black', 'gold', 'paper', 'shell', 'steel', 'glaze', 'straw', 'indigo', 'copper', 'sweet']      # as in ../tokyo.js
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


def noise(p, seed=3, n=32):
    """soft bumps, one to a unit"""
    g = np.random.default_rng(seed).standard_normal((n, n, n)).astype(f32)
    i = np.floor(p).astype(int)
    f = (p - i).astype(f32)
    f = f * f * (3 - 2 * f)
    out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = np.where(a, f[:, 0], 1 - f[:, 0]) * np.where(b, f[:, 1], 1 - f[:, 1]) * np.where(c, f[:, 2], 1 - f[:, 2])
                out = out + w * g[(i[:, 0] + a) % n, (i[:, 1] + b) % n, (i[:, 2] + c) % n]
    return out


# ---- the fox ---------------------------------------------------------------------------------------------------------------
def ears(q):
    """tall and pointed, hollow to the front"""
    a, b = np.array([.040, .835, .060]), np.array([.078, 1.005, .038])
    l = np.linalg.norm(b - a)
    u = (b - a) / l
    side = np.array([.93, -.20, .30])
    side = side - u * (side @ u)
    side /= np.linalg.norm(side)
    out = np.cross(side, u)
    w = q - a.astype(f32)
    t, x, z = w @ u.astype(f32) / l, w @ side.astype(f32), w @ out.astype(f32)
    wide = .046 * np.clip(1.04 - np.clip(t, 0, 1), 0, 1) ** .72 + .003
    z = z + 5.0 * x * x
    d = np.maximum(np.sqrt((x / wide) ** 2 + (z / .019) ** 2) - 1, 0) * np.minimum(wide, .019) * .9
    d = np.where((np.abs(x) < wide) & (np.abs(z) < .019), np.maximum(np.abs(x) - wide, np.abs(z) - .015), d)
    return np.maximum(d, np.maximum(-t - .15, t - 1) * l)


def skull(p):
    q = mirrored(p)
    d = egg(p, (0, .792, .095), (.076, .066, .086))
    d = smin(d, rope(p, spline([(0, .782, .130), (0, .772, .190), (0, .760, .250), (0, .752, .282)], 9), np.linspace(.050, .017, 9)), .030)
    d = smin(d, egg(q, (.048, .764, .115), (.036, .036, .052)), .025)                 # ruff of its cheeks
    d = smin(d, bar(q, (.070, .760, .085), (.100, .738, .045), .024, .004), .016)
    d = smin(d, egg(q, (.026, .822, .150), (.020, .012, .030)), .012)                 # brows
    for a in (0, 1):                                                                  # slanting eyes: a groove round a long almond
        e = rope(q, spline([(.036, .796, .196), (.050, .806, .176), (.066, .818, .150)], 9), np.interp(np.arange(9) / 8, [0, .5, 1], [.003, .0085, .003]))
        d = smax(d, -(e - .005), .003) if a == 0 else np.minimum(d, e)
    d = smax(d, -rope(q, [(0, .742, .292), (.014, .744, .262), (.026, .746, .220), (.038, .752, .176)], .0032), .003)      # its mouth
    d = smin(d, egg(p, (0, .764, .290), (.0135, .0105, .010)), .004)
    return np.minimum(d, ears(q))


def seat(p):
    q = mirrored(p)
    d = rope(p, spline([(0, .165, -.150), (0, .300, -.085), (0, .430, .010), (0, .560, .060), (0, .690, .070)], 16), np.interp(np.arange(16) / 15, [0, .3, .6, .85, 1], [.150, .150, .128, .088, .066]))
    d = smin(d, egg(p, (0, .420, .085), (.105, .150, .085)), .05)                     # its chest
    d = smin(d, egg(S.turn(q, .10, 1, (.105, .165, -.075)), (.105, .165, -.075), (.078, .150, .165)), .035)      # haunches
    legs = rope(q, [(.066, .420, .100), (.062, .230, .140), (.058, .060, .165)], [.054, .036, .029])
    legs = smin(legs, egg(q, (.058, .030, .195), (.034, .030, .052)), .012)
    hind = smin(egg(q, (.132, .030, .080), (.036, .030, .092)), bar(q, (.130, .100, -.02), (.134, .035, .06), .05, .03), .02)
    d = smin(d, np.minimum(legs, hind), .022)
    for x in (.044, .058, .072):                                                      # toes
        d = smax(d, -rope(q, [(x, .044, .238), (x, .020, .252)], .0028), .004)
    for x in (.120, .134, .148):
        d = smax(d, -rope(q, [(x, .044, .158), (x, .020, .176)], .0028), .004)
    return d


TAILWAY = spline([(0, .080, -.255), (0, .130, -.375), (0, .300, -.440), (0, .520, -.420), (0, .720, -.355), (0, .890, -.335), (0, 1.010, -.385)], 40)


def tail(p):
    q = p * np.array([1.0, 1, 1], f32)
    d = rope(q, TAILWAY, np.interp(np.arange(40) / 39, [0, .15, .45, .7, .88, 1], [.050, .072, .108, .098, .050, .006]))
    a = np.arctan2(p[:, 0], -(p[:, 2] + .40))
    return d + .0075 * np.cos(a * 7 + p[:, 1] * 13) * step(.12, .30, p[:, 1]) * step(1.0, .8, p[:, 1])      # locks that wind up it like flames


def fox(p):
    p = p.astype(f32)
    d = smin(seat(p), skull(p), .030)
    d = smin(d, tail(p), .018)
    q = mirrored(p)
    d = d + .0035 * np.cos(q[:, 0] * 120 + p[:, 1] * 30) * step(.09, .05, np.hypot(q[:, 0] / 1.1, (p[:, 1] - .50) / 1.6)) * step(.08, .13, p[:, 2])
    return smax(d, -p[:, 1] + .002, .008)


def bib(p):
    """a cloth hung round its neck by a cord"""
    p = p.astype(f32)
    d = smin(seat(p), skull(p), .030)
    r = np.hypot(p[:, 0] * 1.05, p[:, 1] - .640)
    cloth = smax(np.abs(d - .0145 - .004 * np.cos(p[:, 0] * 95)) - .0065, smax(r - .205, .02 - p[:, 2], .006), .006)
    cloth = smax(cloth, p[:, 1] - .642, .006)
    cord = smax(np.abs(p[:, 1] - .642 + .10 * (.07 - p[:, 2])) - .012, np.abs(d - .010) - .013, .006)
    return np.minimum(cloth, cord)


def lids(p):
    """the painted line of its eyes"""
    return rope(mirrored(p), spline([(.036, .797, .199), (.051, .808, .178), (.068, .821, .150)], 9), np.interp(np.arange(9) / 8, [0, .5, 1], [.003, .0075, .003]))


def foxes(k=1.0):
    n = lambda x: int(x * k)
    old = lambda V, N: np.tile(np.array([1.55, 1.56, 1.58], f32), (len(V), 1)) * (1 - .35 * step(.1, -.6, N[:, 1:2])) * (1 - .30 * step(.10, .0, V[:, 1:2]))
    return [W.solid(fox, (-.24, -.02, -.60), (.24, 1.06, .34), .0092, n(2300), 'granite', old, .5),
            W.solid(bib, (-.20, .38, -.06), (.20, .70, .26), .0072, n(420), 'paper', (.60, .050, .030), .5),
            W.solid(lids, (-.10, .76, .10), (.10, .86, .24), .0035, n(60), 'black'),
            W.solid(lambda p: ball(p, (0, .728, .272), .026), (-.05, .68, .22), (.05, .78, .32), .008, n(90), 'gold')]


# ---- boulders ----------------------------------------------------------------------------------------------------------------
def boulder(seed, size, cuts=13, soft=.05, rough=.020):
    r = np.random.default_rng(seed)
    N = r.standard_normal((cuts, 3))
    N[:, 1] *= .8
    N /= np.linalg.norm(N, axis=1)[:, None]
    far = r.uniform(.40, .52, cuts)

    def fn(p):
        q = (p / np.asarray(size, f32)).astype(f32)
        d = np.full(len(q), -1e9, f32)
        for n, f in zip(N, far):
            d = smax(d, q @ n.astype(f32) - f32(f), soft)
        d = smax(d, np.linalg.norm(q, axis=1) - .60, .10)
        return (d - rough * noise(p * 4.5 + seed, seed) - rough * .45 * noise(p * 11 + seed, seed + 1) - rough * .20 * np.abs(noise(p * np.array([9, 26, 9], f32), seed + 2))) * min(size) * .9
    return fn


ROCKS = [(4, (.78, 1.55, .66)), (13, (1.25, .70, .92)), (22, (1.30, .46, 1.00)), (31, (.95, .72, .85))]


def rock(i, k=1.0):
    seed, size = ROCKS[i]

    def coat(V, N):
        m = np.clip(step(.38, .82, N[:, 1] + .22 * noise(V * 5, 9) + .12 * noise(V * 14, 10)), 0, 1)[:, None]
        wet = step(-.02, -.10, V[:, 1:2] / size[1])
        stone = np.array([.66, .66, .70], f32) * (1 + .20 * noise(V * 3, 12)[:, None]) * (1 - .45 * wet)
        return stone * (1 - m) + np.array([.30, .46, .11], f32) * m
    h = [s * .62 for s in size]
    return [W.boxed(W.solid(boulder(seed, size), [-x for x in h], h, max(size) / 46, int([520, 460, 420, 300][i] * k), 'granite', coat, 1.3), 'granite', max(size) * 1.12)]


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    for name in sys.argv[2:] or ('fox', 'rock0', 'rock1', 'rock2', 'rock3', 'stone0', 'stone1', 'stone2', 'stone3'):
        gs = foxes() if name == 'fox' else rock(int(name[-1]), .42 if name.startswith('stone') else 1.0)
        W.save(f'{sys.argv[1]}/{name}.part', gs)
        print(name, sum(len(g['F']) for g in gs), 'triangles')
        if os.environ.get('LOOK'):
            for i, e in enumerate([(1, .15, .35), (.35, .10, 1)] if name == 'fox' else [(.6, .5, 1)]):
                carve.lit(gs, f"{os.environ['LOOK']}/{name}{i}.png", (620, 760), e, {})
