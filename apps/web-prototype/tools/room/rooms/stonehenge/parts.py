"""The hound by the fire at Stonehenge.   Run with Blender's Python: parts.py OUT [names...]
    hound   a rough-coated hunting dog lying with its forepaws crossed, its head up and turned to its right (-x)
    tail    its tail, a piece of its own that beats slowly on the grass
In metres: it lies on y = 0 and looks to +z. Solids (../../sdf.py) thinned to some thousand triangles that keep the fine
ones' normals (../../carve.py)."""
import math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..', '..'), HERE]
import carve
import sdf as S
from sdf import f32, smin, smax, egg, bar, rope, step

STUFFS = ['oak', 'bark', 'cut', 'rope', 'hide', 'fur', 'flint', 'antler', 'clay', 'chalk', 'berry', 'hazel', 'apple', 'soot', 'wool', 'straw']      # as in ../stonehenge.js
W = carve.Sheet(STUFFS)
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)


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


# ---- how it holds its head ------------------------------------------------------------------------------------------------
HEAD, YAW, PITCH, ROLL, SCALE = np.array([-.035, .600, .455]), math.radians(-34), math.radians(-7), math.radians(-7), 1.12
AHEAD = unit([math.sin(YAW) * math.cos(PITCH), math.sin(PITCH), math.cos(YAW) * math.cos(PITCH)])
RIGHT = unit(np.cross([math.sin(ROLL), 1, 0], AHEAD))
FRAME = np.stack([RIGHT, np.cross(AHEAD, RIGHT), AHEAD])         # rows: its left, up, ahead
local = lambda p: ((p - HEAD) @ FRAME.T / SCALE).astype(f32)


def leaf(p, root, along, across, long, wide, thick):
    """a flat thing with a round end, from `root`"""
    a, c = unit(along), unit(across)
    c = unit(c - a * (c @ a))
    n = np.cross(a, c)
    q = p - np.asarray(root, f32)
    l, u, v = q @ a.astype(f32), q @ c.astype(f32), q @ n.astype(f32)
    h = np.clip(l / long, 0, 1)
    w = wide * np.sqrt(np.clip(1 - h ** 2.6, 0, 1)) * (.72 + .28 * np.sin(np.pi * np.minimum(1, h * 1.6))) + .004
    t = thick * (1 - .55 * h)
    r = np.sqrt((u / w) ** 2 + ((v + 3.0 * u * u) / t) ** 2)
    return np.maximum((r - 1) * np.minimum(w, t) * .8, np.maximum(-l - .01, l - long))


def head(p):
    q = local(p)
    m = q.copy()
    m[:, 0] = np.abs(m[:, 0])
    d = egg(q, (0, .010, -.025), (.064, .058, .088))
    d = smin(d, bar(q, (0, .002, .050), (0, -.018, .178), .043, .0285), .030)         # the long muzzle
    d = smin(d, egg(m, (.040, -.018, .010), (.030, .036, .050)), .025)                # cheeks
    d = smin(d, bar(q, (0, -.050, .020), (0, -.052, .160), .026, .0175), .012)        # the jaw below it
    d = smin(d, egg(m, (.029, .037, .046), (.024, .015, .026)), .014)                 # brows
    d = smax(d, -egg(m, (.0365, .019, .066), (.0125, .0098, .0125)), .005)            # the hollows of its eyes
    d = smax(d, -rope(m, [(.0, -.040, .214), (.020, -.040, .190), (.032, -.038, .140), (.038, -.030, .085)], .0035), .004)      # where its mouth shuts
    d = smin(d, egg(q, (0, -.006, .205), (.019, .0145, .015)), .008)                  # the nose
    # the ears stand up a little, then fold over
    d = smin(d, leaf(m, (.040, .040, -.034), (.74, .52, -.36), (0, .3, 1), .062, .034, .012), .012)
    d = smin(d, leaf(m, (.080, .068, -.052), (.42, -.80, .40), (.2, .4, 1), .074, .032, .010), .008)
    # a beard and brows of coarse hair
    for x, z, l in ((0, .160, .034), (.007, .148, .030), (.012, .128, .030), (.015, .106, .027), (.017, .084, .024), (.019, .062, .020)):
        d = smin(d, rope(m, [(x, -.052, z), (x * 1.15, -.058 - l * .5, z - .003), (x * 1.05, -.058 - l, z - .012)], [.018, .0135, .005]), .016)
    d = smax(d, -(np.abs(np.mod(q[:, 2] * 1.0 + q[:, 0] * .35 + q[:, 1] * .3, .0125) - .00625) + step(-.074, -.052, q[:, 1]) * .02 + .0012), .006)      # combed into strands
    for a, b in ((.018, .070), (.030, .066), (.041, .058)):
        d = smin(d, rope(m, [(a, .040, b - .014), (a * 1.05, .047, b + .004), (a * 1.15, .041, b + .020)], [.009, .006, .0015]), .006)
    return d * SCALE


# ---- how it lies ---------------------------------------------------------------------------------------------------------
BACK = np.array([(0, .225, -.49), (0, .262, -.38), (0, .280, -.18), (0, .298, .04), (0, .340, .20), (-.004, .420, .315), (-.018, .520, .385), (-.028, .575, .425)], f32)
BACKR = [.095, .125, .128, .142, .135, .108, .084, .076]


def paw(p, at, way):
    """a foot of four toes at `at`, pointing along `way` (level)"""
    f = unit([way[0], 0, way[1]])
    s = np.cross([0, 1, 0], f)
    d = egg(S.turn(p, -math.atan2(f[0], f[2]), 1, at), at, (.036, .029, .045))
    for i, (x, z) in enumerate(((-.024, .026), (-.009, .039), (.009, .039), (.024, .026))):
        d = smin(d, egg(p, np.asarray(at) + s * x + f * z + [0, -.006, 0], (.0135, .017, .0165)), .004)
    return d


def legs(p):
    d = rope(p, [(-.118, .110, .185), (-.110, .060, .300), (-.078, .046, .480), (-.055, .040, .560)], [.050, .040, .031, .030])
    d = smin(d, paw(p, (-.045, .034, .605), (.25, 1)), .012)
    e = rope(p, [(.118, .110, .185), (.118, .062, .300), (.090, .072, .450), (.045, .090, .530)], [.050, .040, .031, .030])
    e = smin(e, paw(p, (.010, .092, .568), (-.75, 1)), .012)
    d = np.minimum(d, e)
    for s, k in ((1, 1.0), (-1, .97)):                                               # the hind legs folded under it
        d = np.minimum(d, smin(rope(p, [(s * .150, .115, -.165), (s * .192, .078, -.300), (s * .205, .062, -.425)], [.056, .044, .034]), smin(rope(p, [(s * .205, .058, -.425), (s * .222, .040, -.330), (s * .232, .036, -.235)], [.033, .029, .029]), paw(p, (s * .238, .032, -.185), (s * .22, 1)), .012), .010) * k)
    return d


def body(p):
    d = rope(p, BACK, BACKR)
    d = smin(d, egg(p, (0, .205, .130), (.122, .185, .215)), .05)                     # the deep chest
    d = smin(d, egg(p, (0, .165, -.130), (.108, .140, .240)), .05)
    d = smin(d, egg(p, (0, .185, -.400), (.128, .160, .150)), .05)
    m = p.copy()
    m[:, 0] = np.abs(m[:, 0])
    d = smin(d, egg(m, (.098, .205, .215), (.050, .120, .085)), .030)                 # shoulders
    return smin(d, egg(S.turn(m, .22, 1, (.108, .170, -.315)), (.108, .170, -.315), (.066, .128, .165)), .026)      # thighs


def locks(p, d, calm):
    """its coat hangs in locks that run back and down"""
    q = np.stack([p[:, 0] * 26, p[:, 1] * 15 + p[:, 2] * 9, p[:, 2] * 12 - p[:, 1] * 7], 1)
    return d - (.0030 * noise(q) + .0022 * noise(q * 2.1 + 5, 5)) * calm


def hound(p):
    p = p.astype(f32)
    h = head(p)
    d = smin(body(p), h, .035)
    d = smin(d, legs(p), .018)
    d = locks(p, d, .16 + .84 * step(.0, .09, h))
    return smax(d, -p[:, 1] + .003, .02)


TAIL = [(0, .235, -.545), (.050, .150, -.665), (.160, .070, -.770), (.320, .048, -.795), (.470, .046, -.730)]


def tail(p):
    p = p.astype(f32)
    return smax(locks(p, rope(p, TAIL, [.050, .046, .042, .036, .014]), 1.5), -p[:, 1] + .003, .02)


# ---- its coat -------------------------------------------------------------------------------------------------------------
def coat(V, N):
    q = local(V)
    ax, near = np.abs(q[:, 0]), step(.05, .01, head(V))
    g = noise(np.stack([V[:, 0] * 14, V[:, 1] * 10, V[:, 2] * 34 + V[:, 1] * 12], 1), 8)                    # brindled
    t = np.array([.92, .98, 1.10], f32) * (1 + .30 * np.clip(g, -1, 1))[:, None]
    t = t * (1 - .38 * step(.24, .40, V[:, 1]) * (1 - near))[:, None]                                        # darker along its back
    pale = np.maximum.reduce([step(.24, .02, V[:, 1]) * .42, near * step(-.02, .16, q[:, 2]) * .55, near * step(-.01, -.07, q[:, 1]) * .7, step(.05, .02, np.abs(V[:, 0])) * step(.10, .30, V[:, 2]) * step(.42, .30, V[:, 1]) * .4])
    t = t * (1 - pale[:, None]) + np.array([1.9, 2.1, 2.5], f32) * (1 + .15 * np.clip(g, -1, 1))[:, None] * pale[:, None]
    mask = near * np.maximum(step(.020, .010, np.sqrt((ax - .0365) ** 2 + (q[:, 1] - .019) ** 2 + ((q[:, 2] - .066) * .6) ** 2)), step(.0045, .0015, np.abs(np.where(q[:, 2] < .214, q[:, 1] + .040, 1)) + np.maximum(0, .08 - q[:, 2])))
    nose = near * step(.024, .018, np.sqrt(ax ** 2 + (q[:, 1] + .006) ** 2 + (q[:, 2] - .207) ** 2))
    ears = near * step(.062, .085, ax) * .45
    t = t * (1 - .72 * mask - .0 * nose)[:, None] * (1 - ears)[:, None]
    t = t * (1 - nose[:, None]) + .10 * nose[:, None]
    return (t * (1 - .35 * step(.09, .0, V[:, 1]) * step(.2, -.4, N[:, 1]))[:, None]).astype(f32)


def laid(g, tail=False):
    """the hairs of the picture run up and down it: here they run along the dog, from its nose to its tail"""
    V, F, out, k = g['V'], g['F'], [], STUFFS.index('fur')
    fold = lambda t: np.abs(np.mod(t, 2) - 1)
    near = (np.abs(head(V[F].mean(1).astype(f32))) < .012) & (not tail)
    for on in (near, ~near):
        if not on.any():
            continue
        ids, f = np.unique(F[on], return_inverse=True)
        v = V[ids]
        if on is near:
            q = local(v)
            a, b = np.arctan2(q[:, 0], q[:, 1] + .02) * .080 / .34, q[:, 2] / .40
        elif tail:
            a, b = v[:, 1] / .30, (np.maximum(0, v[:, 0]) - np.minimum(0, v[:, 2] + .5)) / .5
        else:
            a, b = np.arctan2(v[:, 0], v[:, 1] - .10) * .20 / .5, (v[:, 2] + .9 * np.maximum(0, v[:, 1] - .32)) / .55
        out.append(dict(g, V=v, F=f.reshape(-1, 3), N=g['N'][ids], UV=np.stack([(k % 4 + .05 + .90 * fold(a)) / 4, 1 - (k // 4 + .05 + .90 * fold(b)) / 4], 1).astype(f32), tint=g['tint'][ids]))
    return out


def make(name):
    cell, many = float(os.environ.get('CELL', .0085)), int(os.environ.get('MANY', 5600))
    if name == 'tail':
        return laid(W.solid(tail, (-.09, -.01, -.88), (.52, .32, -.46), cell, many // 11, 'fur', lambda V, N: np.array([.72, .77, .86], f32) * (1 + .3 * noise(V * 18, 8).clip(-1, 1))[:, None], .5), True)
    out = laid(W.solid(hound, (-.33, -.01, -.66), (.34, .82, .76), cell, many, 'fur', coat, .5))
    for s in (-1, 1):                                                                                         # its eyes
        g = W.solid(lambda p: egg(p, (0, 0, 0), (.0118, .0110, .0118)), (-.016, -.016, -.016), (.016, .016, .016), .003, 60, 'flint', np.array([.42, .24, .13], f32), .06)
        g['V'], g['N'] = ((g['V'] + np.array([s * .0350, .0185, .0615], f32)) * SCALE @ FRAME + HEAD).astype(f32), (g['N'] @ FRAME).astype(f32)
        out.append(g)
    return out


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for name in sys.argv[2:] or ('hound', 'tail'):
        gs = make(name)
        W.save(f'{out}/{name}.part', gs)
        print(name, sum(len(g['F']) for g in gs), 'triangles', flush=True)
        if os.environ.get('LOOK') and name == 'hound':
            for i, eye in enumerate(((.55, .35, 1), (1, .4, -.1), (-.8, .5, .6), (.2, 1.6, .5))):
                carve.lit(gs + make('tail'), f"{os.environ['LOOK']}/{name}{i}.png", (760, 560), eye, {})
