"""A gondola of about 1700, 10.9 m long: the same boat lies in the far view (far.py), glides over the game's own water and
stands in glass on the table (venice.js). The bow with its iron looks to -z, the water is at 0.
    parts(cabin, fine) -> { stuff: [(V, F, smooth), ...] }      stuff: hull, floor, gold, iron, seat, cloth, wood"""
import math
import numpy as np

L = 5.45                                                          # half its length


def wide(t):
    return .73 * np.maximum(1 - np.abs(t) ** 2.7, 0) ** .92


def edge(t):                                                      # the height of its rim, bow (t < 0) and stern
    a = np.abs(t)
    return .46 + np.where(t < 0, .86 * a ** 3.0, 1.10 * a ** 2.9)


def keel(t):
    a = np.maximum(np.abs(t) - .30, 0) / .70
    return -.12 + np.where(t < 0, 1.28, 1.48) * a ** 2.5


def strip(rows, close=False):
    """a skin over rows of points of one length"""
    R = np.asarray(rows, float)
    n, m = R.shape[:2]
    i = (np.arange(n - 1)[:, None] * m + np.arange(m - 1)[None]).reshape(-1)
    return R.reshape(-1, 3), np.stack([i, i + 1, i + m + 1, i + m], 1)


def boxes(B):
    V, F = [], []
    for x0, x1, y0, y1, z0, z1 in B:
        n = len(V)
        V += [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), (x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)]
        F += [(n + a, n + b, n + c, n + d) for a, b, c, d in ((3, 2, 6, 7), (2, 1, 5, 6), (1, 0, 4, 5), (0, 3, 7, 4), (7, 6, 5, 4), (0, 1, 2, 3))]
    return np.array(V, float), np.array(F)


def plate(P, thick, at=0.0):
    """an iron blade: P pairs of points (z, y) along it, front edge and back edge"""
    P = np.asarray(P, float)
    n = len(P)
    a, b = P[:, 0], P[:, 1]
    V = np.concatenate([np.stack([np.full(n, at + s * thick / 2), q[:, 1], q[:, 0]], 1) for s in (1, -1) for q in (a, b)])
    i = np.arange(n - 1)
    return V, np.concatenate([np.stack([i, i + 1, n + i + 1, n + i], 1), np.stack([2 * n + i, 3 * n + i, 3 * n + i + 1, 2 * n + i + 1], 1), np.stack([i, 2 * n + i, 2 * n + i + 1, i + 1], 1), np.stack([n + i, n + i + 1, 3 * n + i + 1, 3 * n + i], 1)])


def rope(P, r, seg=8):
    P = np.asarray(P, float)
    R = np.broadcast_to(np.asarray(r, float), (len(P),))
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
    side = np.cross(T, [.31, .2, .93])
    side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
    up = np.cross(side, T)
    a = np.arange(seg + 1) / seg * math.tau
    return strip(P[:, None] + (side[:, None] * np.cos(a)[None, :, None] + up[:, None] * np.sin(a)[None, :, None]) * R[:, None, None])


def turned(P, at=(0, 0, 0), seg=10):
    a = np.arange(seg + 1) / seg * math.tau
    return strip([[(r * math.cos(q) + at[0], y + at[1], -r * math.sin(q) + at[2]) for q in a] for r, y in P])


def parts(cabin=True, fine=1.0):
    o = {n: [] for n in ('hull', 'floor', 'gold', 'iron', 'seat', 'cloth', 'wood', 'glass')}
    n = int(44 * fine) // 2 * 2
    t = np.linspace(-1, 1, n + 1)
    t = np.sign(t) * np.abs(t) ** .86
    b, y1, y0 = wide(t), edge(t), np.minimum(keel(t), edge(t) - .10)
    h, z = y1 - y0, t * L
    out = lambda q: np.stack([np.stack([x, y, z], 1) for x, y in q], 1)
    for s in (1, -1):                                             # a flat bottom, sides that lean out, a round rim, the inside
        skin = out([(0 * b, y0), (s * b * .56, y0), (s * b * .74, y0 + h * .22), (s * b * .90, y0 + h * .60), (s * b, y1 - .05), (s * (b + .022), y1 - .02), (s * (b + .015), y1 + .025), (s * np.maximum(b - .045, 0), y1 + .03), (s * np.maximum(b - .055, 0), y1 - .04)])
        V, F = strip(skin if s > 0 else skin[:, ::-1])
        o['hull'].append((V, F, True))
        k = np.abs(t) < .70
        q = np.stack([np.stack([x[k], y[k], z[k]], 1) for x, y in ((s * (b - .055), y1 - .04), (s * b * .84, y0 + h * .52), (s * b * .56, np.maximum(y0 + .10, .02)), (0 * b, np.maximum(y0 + .10, .02)))], 1)
        V, F = strip(q if s > 0 else q[:, ::-1])
        o['floor'].append((V, F, True))
        g = np.stack([s * (b + .026), y1 - .115, z], 1)[1:-1]      # a gilt line along the side
        o['gold'].append((*rope(g, .011, 5), True))
    for lo, hi, step in ((-1, -.52, 1), (.58, 1, 1)):              # the decks over bow and stern, carved
        k = np.where((t >= lo - .02) & (t <= hi + .02))[0]
        u = np.linspace(-1, 1, 7)
        rows = np.stack([np.stack([u * max(b[i] - .02, .004), y1[i] + .02 + .07 * (1 - u ** 2) * min(1, b[i] / .3), np.full(7, z[i])], 1) for i in k])
        o['hull'].append((*strip(rows), True))
        e = k[-1] if lo < 0 else k[0]
        o['gold'].append((*rope(np.stack([u * (b[e] - .02), y1[e] + .03 + .07 * (1 - u ** 2), np.full(7, z[e])], 1), .022, 6), True))
        for i in k[2:-2:2]:
            w = max(b[i] * .55, .02)
            o['gold'].append((*rope(np.array([(-w, y1[i] + .075, z[i] - .05), (-w * .4, y1[i] + .096, z[i] + .06), (0, y1[i] + .102, z[i] - .06), (w * .4, y1[i] + .096, z[i] + .06), (w, y1[i] + .075, z[i] - .05)]), .010, 4), True))
    # the iron of the bow: a tall S with six teeth before it and one behind, the doge's cap on its head
    zb, yb = -L, float(edge(np.array(-1.0)))
    c = np.array([(-.02, -.62), (.03, -.40), (-.02, -.15), (-.09, .10), (-.12, .34), (-.07, .52), (.00, .62)])
    o['iron'].append((*plate([((zb + x - .045, yb + y), (zb + x + .055, yb + y)) for x, y in c], .024), False))
    o['iron'].append((*boxes([(-.012, .012, yb + y, yb + y + .062, zb - .36, zb - .10) for y in (-.12, -.025, .07, .165, .26, .355)] + [(-.012, .012, yb + .20, yb + .27, zb - .12, zb + .22)]), False))
    a = np.linspace(-.9, 2.5, 13)
    o['iron'].append((*plate([((zb - .02 - .29 * math.sin(q), yb + .70 - .29 * math.cos(q)), (zb + .06 - .10 * math.sin(q), yb + .72 - .09 * math.cos(q))) for q in a], .022), False))
    zs, ys = L, float(edge(np.array(1.0)))
    o['iron'].append((*plate([((zs - .10, ys - .35), (zs - .02, ys - .35)), ((zs - .03, ys - .10), (zs + .05, ys - .12)), ((zs + .01, ys + .10), (zs + .09, ys + .08)), ((zs - .03, ys + .26), (zs + .06, ys + .30))], .024), False))
    # the rowlock, the oar in the water, the little brass horses
    o['wood'].append((*rope([(.70, .52, 2.55), (.74, .82, 2.58), (.70, 1.02, 2.50), (.76, 1.16, 2.56)], [.05, .045, .055, .03], 7), True))
    o['wood'].append((*rope([(.12, 2.30, 3.95), (.45, 1.68, 3.20), (.74, 1.12, 2.52), (1.16, .30, 1.50), (1.40, -.16, .92)], [.022, .026, .028, .026, .026], 7), True))
    o['wood'].append((*strip([[(1.16 + .24 * q - w * .5, .30 - .46 * q, 1.50 - .58 * q), (1.16 + .24 * q + w * .5, .30 - .46 * q, 1.50 - .58 * q)] for q, w in ((0, .05), (.3, .13), (.8, .17), (1.3, .18))]), False))
    for s in (-1, 1):
        o['gold'].append((*rope([(s * .60, .52, -.95), (s * .60, .70, -.98), (s * .60, .78, -1.10), (s * .60, .74, -1.18)], [.04, .035, .05, .02], 7), True))
    if cabin:                                                     # the black cabin with its round roof, curtains and a gilt edge
        z0, z1, w, y, u = -.80, 1.15, .60, .50, np.linspace(0, math.pi, 13)
        arch = lambda r, g: [(-r * math.cos(q), y + .72 + g * math.sin(q)) for q in u]
        ring = [(-w, y)] + arch(w, .40) + [(w, y)]
        o['cloth'].append((*strip([[(x, h_, zz) for x, h_ in ring] for zz in np.linspace(z0, z1, 5)]), True))
        for zz in (z0, z1):
            o['gold'].append((*rope([(x, h_, zz) for x, h_ in ring], .028, 6), True))
            if zz == z1:
                o['cloth'].append((*strip([[(x * k_, y + (h_ - y) * k_, zz) for x, h_ in ring] for k_ in (1, .01)]), False))
            else:                                                 # two curtains held aside
                for s in (-1, 1):
                    rows = [[(s * (w - .02 - q * (.40 * (1 - v) ** 1.5 + .10)), y + .02 + v * (.72 + .30 * (1 - q * .8)), zz + .02 + .03 * math.sin(q * 14)) for q in np.linspace(0, 1, 9)] for v in np.linspace(0, 1, 6)]
                    o['seat'].append((*strip(rows), True))
        for s in (-1, 1):
            o['gold'].append((*boxes([(min(s * (w + .005), s * (w + .02)), max(s * (w + .005), s * (w + .02)), y + .28, y + .33, zz - .34, zz + .34) for zz in (-.25, .60)] + [(min(s * (w + .005), s * (w + .02)), max(s * (w + .005), s * (w + .02)), y + .74, y + .79, zz - .34, zz + .34) for zz in (-.25, .60)]), False))
            o['glass'].append((*boxes([(min(s * (w + .002), s * (w + .008)), max(s * (w + .002), s * (w + .008)), y + .33, y + .74, zz - .30, zz + .30) for zz in (-.25, .60)]), False))
        o['gold'].append((*turned([(.05, 0), (.06, .03), (.02, .06), (.05, .12), (.055, .17), (.02, .23), (.004, .32)], (0, y + 1.12, .18), 8), True))
    else:                                                         # an open boat: a crimson seat for two with a high gilt back, two stools
        a = np.linspace(-1, 1, 13)
        back = [[(q * .56, .34 + v * (.62 + .22 * math.cos(q * 1.5)), 1.02 + .10 * v - .16 * q * q) for q in a] for v in np.linspace(0, 1, 5)]
        o['seat'].append((*strip(back), True))
        o['seat'].append((*strip([[(q * .56, h_, zz - .16 * q * q) for q in a] for h_, zz in ((.12, .46), (.38, .44), (.44, .50), (.45, .75), (.42, 1.00))]), True))
        o['gold'].append((*rope([(q * .57, .34 + .62 + .22 * math.cos(q * 1.5), 1.12 - .16 * q * q) for q in a], .030, 6), True))
        o['wood'].append((*strip([[(p[0], p[1], p[2] + .05) for p in r] for r in back[::-1]]), True))
        for s in (-1, 1):
            o['seat'].append((*boxes([(s * .34 - .17, s * .34 + .17, .10, .40, -.62, -.26)]), False))
    return {k: v for k, v in o.items() if v}


def lantern(at, s=1.0):
    """a small lantern on a bracket: { stuff: ... }, and where its light is"""
    x, y, z = at
    o = {'gold': [(*turned([(.05 * s, 0), (.085 * s, .02 * s), (.085 * s, .04 * s)], at, 6), False), (*turned([(.10 * s, .27 * s), (.085 * s, .30 * s), (.03 * s, .38 * s), (.012 * s, .44 * s)], at, 6), False)] + [(*rope([(x + .078 * s * math.cos(a), y + .03 * s, z + .078 * s * math.sin(a)), (x + .092 * s * math.cos(a), y + .28 * s, z + .092 * s * math.sin(a))], .007 * s, 4), False) for a in np.arange(6) * math.tau / 6]}
    return o, (x, y + .15 * s, z)
