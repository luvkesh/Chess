"""The library's cat, asleep.   Run with Blender's Python: parts.py OUT [names...]
    cat     curled up, its nose under the tip of its tail; it lies on y = 0, its back to -z, two units wide
A solid (../../sdf.py) thinned to some thousand triangles that keep the fine one's normals (../../carve.py)."""
import math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..', '..'), HERE]
import carve
import parts as P
import sdf as S
from sdf import f32, smin, smax, egg, bar, rope, step
from vista import tube

STUFFS = ['walnut', 'gold', 'brass', 'iron', 'navy', 'emerald', 'paper', 'cream', 'leather', 'ebony', 'marble', 'fur', 'silver', 'ivory', 'wine', 'soot']      # as in ../library.js
W, TAU = carve.Sheet(STUFFS), math.tau
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)

# ---- how it lies -------------------------------------------------------------------------------------------------------------
SPINE = np.array([(-.56, .24, .36), (-.76, .28, .06), (-.68, .33, -.28), (-.32, .37, -.48), (.14, .36, -.49), (.50, .32, -.32), (.64, .30, -.02), (.60, .31, .24)], f32)
THICK = [.22, .285, .325, .345, .33, .295, .25, .20]
HEAD, AHEAD, SCALE = np.array([.41, .345, .50]), unit([-.42, -.22, .88]), 1.2      # the middle of the skull, where it looks, how big it is
ROLL = .22
RIGHT = unit(np.cross([math.sin(ROLL) * .9, 1, 0], AHEAD))
ABOVE = np.cross(AHEAD, RIGHT)
FRAME = np.stack([RIGHT, ABOVE, AHEAD])                          # rows: its left ear's side, up, ahead
TAIL = np.array([(-.70, .19, .30), (-.80, .13, .52), (-.68, .105, .76), (-.36, .10, .93), (.02, .10, 1.00), (.34, .10, .98), (.56, .105, .90)], f32)
TAILR = [.13, .11, .102, .10, .097, .09, .055]


def curve(P, n):
    """a smooth line through points"""
    P = np.asarray(P, float)
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for t in np.arange(n) / n:
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out + [P[-2]], f32)


BACK, BACKR = curve(SPINE, 6), np.interp(np.linspace(0, 1, (len(SPINE) - 1) * 6 + 1), np.linspace(0, 1, len(THICK)), THICK).astype(f32)
TIP, TIPR = curve(TAIL, 6), np.interp(np.linspace(0, 1, (len(TAIL) - 1) * 6 + 1), np.linspace(0, 1, len(TAILR)), TAILR).astype(f32)
WAY = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(BACK, axis=0), axis=1))])
TWAY = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(TIP, axis=0), axis=1))])


def along(p, line, way):
    """how far along a line the nearest place lies, and how far off"""
    best, at = np.full(len(p), 1e9, f32), np.zeros(len(p), f32)
    for i in range(len(line) - 1):
        d = line[i + 1] - line[i]
        t = np.clip(((p - line[i]) @ d) / float(d @ d), 0, 1)
        q = np.sqrt(((p - line[i] - t[:, None] * d) ** 2).sum(1))
        k = q < best
        best[k], at[k] = q[k], (way[i] + t * (way[i + 1] - way[i]))[k]
    return at, best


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


def local(p):
    return ((p - HEAD) @ FRAME.T / SCALE).astype(f32)


def head(p):
    q = local(p)
    m = q.copy()
    m[:, 0] = np.abs(m[:, 0])
    d = egg(q, (0, .015, -.01), (.225, .185, .215))
    d = smin(d, egg(m, (.105, -.045, .075), (.105, .095, .110)), .06)                 # cheeks
    d = smin(d, egg(m, (.088, .030, .140), (.062, .050, .052)), .035)                 # the eyes under their lids
    d = smin(d, bar(q, (0, .055, .150), (0, -.030, .222), .046, .030), .05)           # the bridge of the nose
    d = smin(d, egg(m, (.040, -.072, .196), (.054, .043, .050)), .022)                # the muzzle's two cushions
    d = smin(d, egg(q, (0, -.112, .165), (.046, .034, .046)), .022)                   # the chin
    d = smax(d, -(rope(m, [(.040, .016, .207), (.070, .002, .2035), (.105, -.001, .188), (.140, .011, .160)], .0075)), .008)      # shut eyes
    # ears: a leaf, hollow before
    e = m - np.array([.130, .120, -.030], f32)
    a = .36
    u = np.stack([e[:, 0] * math.cos(a) - e[:, 1] * math.sin(a), e[:, 0] * math.sin(a) + e[:, 1] * math.cos(a), e[:, 2]], 1)
    h = np.clip(u[:, 1] / .205, 0, 1)
    wide, thick = .112 * (1 - h) ** .70 + .012, .040 * (1 - .62 * h)
    r = np.sqrt((u[:, 0] / wide) ** 2 + ((u[:, 2] + 1.4 * u[:, 0] ** 2) / thick) ** 2)
    ear = np.maximum((r - 1) * np.minimum(wide, thick) * .8, np.maximum(-u[:, 1] - .04, u[:, 1] - .205))
    hollow = np.sqrt((u[:, 0] / (wide * .74)) ** 2 + ((u[:, 2] - .030 + 1.4 * u[:, 0] ** 2) / (thick * 1.05)) ** 2)
    ear = smax(ear, -np.maximum((hollow - 1) * thick * .7, -(u[:, 1] - .012)), .008)
    return smin(d, ear, .030) * SCALE


def legs(p):
    d = smin(bar(p, (.66, .17, .28), (.40, .100, .74), .105, .078), egg(p, (.30, .080, .790), (.112, .074, .084)), .04)      # the arm its head lies on
    return smin(d, smin(bar(p, (-.34, .10, .56), (-.06, .080, .74), .092, .066), egg(p, (.010, .076, .765), (.102, .068, .074)), .035), .01)


# shoulder, thigh and belly: a middle, how far it is turned, how big it is
SHOULDER, THIGH, BELLY = ((.46, .28, .08), .35, (.25, .285, .31)), ((-.46, .27, .30), -.62, (.37, .285, .235)), ((.02, .27, -.02), 0, (.62, .295, .44))
lump = lambda p, l: egg(S.turn(p, l[1], 1, l[0]), l[0], l[2])


def body(p):
    d = rope(p, BACK, BACKR)
    d = smin(d, lump(p, BELLY), .10)                                                # its legs are drawn up to it
    d = smin(d, lump(p, SHOULDER), .045)
    return smin(d, smin(lump(p, THIGH), egg(p, (-.18, .20, .46), (.15, .16, .14)), .08), .028)      # and its knee


def cat(p):
    p = p.astype(f32)
    d = smin(body(p), head(p), .055)
    d = smin(d, legs(p), .03)
    d = smin(d, rope(p, TIP, TIPR), .02)
    # its coat lies in locks
    calm = step(.02, .16, np.abs(head(p)))                                         # smooth on its face
    d = d - (.0065 * noise(p * 6.5) + .0040 * noise(p * 15 + 7, 5)) * (.2 + .8 * calm)
    return smax(d, -p[:, 1] - .0 + .004, .03)


# ---- its coat ---------------------------------------------------------------------------------------------------------------
WHITE = np.array([1.75, 2.35, 3.6], f32)                          # what makes the ginger of the picture cream


def coat(V, N):
    q = local(V)
    ax = np.abs(q[:, 0])
    m = np.zeros(len(V), f32)
    near_head = step(.10, .02, head(V))
    muzzle = step(.095, .055, np.sqrt((ax / 1.15) ** 2 + (q[:, 1] + .085) ** 2)) * step(.09, .14, q[:, 2])
    blaze = step(.030, .012, ax + np.maximum(q[:, 1] - .02, 0) * .22) * step(.12, .03, q[:, 1]) * step(.12, .16, q[:, 2])
    m = np.maximum(m, near_head * np.maximum(muzzle, blaze))
    m = np.maximum(m, step(.05, .015, legs(V)) * np.maximum(step(.60, .68, V[:, 2]), 0) * step(.30, .20, V[:, 1]))      # white feet
    at, off = along(V, TIP, TWAY)
    m = np.maximum(m, step(-.35, -.75, N[:, 1]) * .5)                                 # paler below
    t = 1 + (WHITE - 1) * m[:, None]
    t = t * (1 - .55 * (step(.16, .12, off) * step(TWAY[-1] - .34, TWAY[-1] - .16, at))[:, None])      # the tip of its tail is dark
    inner = near_head * step(.10, .13, q[:, 1]) * step(.30, .7, N @ AHEAD.astype(f32)) * step(.05, .085, ax)      # inside the ears
    t = t * (1 - inner[:, None]) + np.array([1.05, 1.15, 1.9], f32) * .55 * inner[:, None]
    dusk = 1 - .30 * step(.75, .1, V[:, 1]) * step(.2, -.3, N[:, 1])
    return (t * dusk[:, None]).astype(f32)


def round_line(v, line, way):
    """how far along a line, and how far round it"""
    at, _ = along(v, line, way)
    on = np.stack([np.interp(at, way, line[:, k]) for k in range(3)], 1)
    go = np.stack([np.interp(np.minimum(at + .05, way[-1]), way, line[:, k]) for k in range(3)], 1) - np.stack([np.interp(np.maximum(at - .05, 0), way, line[:, k]) for k in range(3)], 1)
    out = np.cross([0, 1, 0], go)
    out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-6)
    q = v - on
    return at, np.arctan2(q[:, 1], (q * out).sum(1))


def round_lump(v, l, axis):
    q = S.turn(v, l[1], 1, l[0]) - np.asarray(l[0], f32)
    a, b = [(1, 2), None, (0, 1)][axis]
    return q[:, axis], np.arctan2(q[:, b], q[:, a])


def laid(g):
    """the stripes of its coat run round it: picture coordinates along the back, the tail, the limbs and over the brow, each a piece of its own"""
    V, F = g['V'], g['F']
    c = V[F].mean(1)
    d = np.stack([np.abs(rope(c, BACK, BACKR)), np.abs(head(c)) * .8, np.abs(legs(c)), np.abs(rope(c, TIP, TIPR)), np.abs(lump(c, BELLY)) + .01, np.minimum(np.abs(lump(c, THIGH)), np.abs(egg(c, (-.18, .20, .46), (.15, .16, .14)))), np.abs(lump(c, SHOULDER)) + .01])
    which, out, k = d.argmin(0), [], STUFFS.index('fur')
    fold = lambda t: np.abs(np.mod(t, 2) - 1)
    for j in range(len(d)):
        f = F[which == j]
        if not len(f):
            continue
        ids, f = np.unique(f, return_inverse=True)
        v = V[ids]
        q = local(v)
        u, w = (lambda: (lambda a, t: (a / 1.05, t * .32 + .5))(*round_line(v, BACK, WAY)), lambda: (q[:, 0] / .62 + .02, (q[:, 2] - q[:, 1]) / .95 + .5), lambda: ((v[:, 2] - v[:, 0]) / .9, v[:, 1] / .8), lambda: (lambda a, t: (a / .95, t * .14 + .5))(*round_line(v, TIP, TWAY)),
                lambda: (lambda a, t: (a / 1.0 + .3, t * .32 + .5))(*round_lump(v, BELLY, 0)), lambda: (lambda a, t: (a / .8 + .1, t * .28 + .5))(*round_lump(v, THIGH, 0)), lambda: (lambda a, t: (a / .9, t * .28 + .5))(*round_lump(v, SHOULDER, 2)))[j]()
        uv = np.stack([(k % 4 + .05 + .90 * fold(u)) / 4, 1 - (k // 4 + .05 + .90 * fold(w)) / 4], 1).astype(f32)
        out.append(dict(g, V=v, F=f.reshape(-1, 3), N=g['N'][ids], UV=uv, tint=g['tint'][ids]))
    return out


def make():
    lo, hi = (-1.14, -.03, -1.0), (1.0, .82, 1.08)
    cell = float(os.environ.get('CELL', .014))
    out = laid(W.solid(cat, lo, hi, cell, int(os.environ.get('MANY', 5400)), 'fur', coat))
    go = lambda P: np.asarray(P, float) * SCALE @ FRAME + HEAD
    add = lambda line, r, n, tint, stuff='ebony': out.append(W.dress(*(lambda s: (np.asarray(s[0], f32), tris(s[1]), np.asarray(s[2], f32)))(tube3(go(line), r, n)), stuff, np.array(tint, f32), .5))
    for s in (-1, 1):
        add([(s * .036, .018, .2135), (s * .068, .004, .2115), (s * .105, .000, .196), (s * .146, .012, .166)], [.002, .0052, .0052, .002], 4, (1.0, .8, .6))      # lashes
        add([(0, -.056, .2475), (s * .012, -.082, .2440), (s * .050, -.099, .2240)], [.003, .0036, .0014], 4, (1.6, 1.0, .8))      # its mouth
        for i in range(3):                                          # whiskers
            a = (s * (.062 + .006 * i), -.066 - .012 * i, .222 - .01 * i)
            add([a, (s * .16, -.055 - .035 * i, .235 - .02 * i), (s * .30, -.095 - .055 * i, .215 - .03 * i)], [.0022, .0019, .0006], 3, (1.3, 1.3, 1.3), 'ivory')
    n = lambda p: smax(egg(p, (0, 0, 0), (.021, .0135, .011)), p[:, 1] * .0 - 1, .001)
    g = W.solid(n, (-.03, -.02, -.02), (.03, .02, .02), .003, 60, 'ivory', np.array([.80, .42, .38], f32), .3)      # its nose
    g['V'], g['N'] = (g['V'] + np.array([0, -.040, .2475], f32)) * SCALE @ FRAME.astype(f32) + HEAD.astype(f32), g['N'] @ FRAME.astype(f32)
    out.append(g)
    for g in out:
        g['V'], g['N'] = g['V'].astype(f32), g['N'].astype(f32)
    return out


def tris(F):
    F = np.asarray(F)
    return np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F


def tube3(line, r, n):
    """a thin rod along a smooth line: corners, squares, normals"""
    P = curve(line, 4)
    R = np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(r)), r)
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    A = np.cross(T, [0, 1, .1])
    A /= np.linalg.norm(A, axis=1, keepdims=True)
    B = np.cross(A, T)
    a = np.arange(n) / n * TAU
    N = A[:, None] * np.cos(a)[None, :, None] + B[:, None] * np.sin(a)[None, :, None]
    V = P[:, None] + N * R[:, None, None]
    F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(P) - 1) for j in range(n)]
    f = np.array(F)
    c = np.cross(V.reshape(-1, 3)[f[:, 1]] - V.reshape(-1, 3)[f[:, 0]], V.reshape(-1, 3)[f[:, 3]] - V.reshape(-1, 3)[f[:, 0]])
    if (c * N.reshape(-1, 3)[f[:, 0]]).sum() < 0:
        f = f[:, ::-1]
    return V.reshape(-1, 3), f, N.reshape(-1, 3)


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for name in sys.argv[2:] or ('cat',):
        gs = make()
        W.save(f'{out}/{name}.part', gs)
        print(name, sum(len(g['F']) for g in gs), 'triangles', flush=True)
        if os.environ.get('LOOK'):
            for i, eye in enumerate(((.1, .45, 1), (-.7, .35, .8), (.2, 1.4, .5), (.75, .3, .45))):
                carve.lit(gs, f"{os.environ['LOOK']}/{name}{i}.png", (760, 520), eye, {})
