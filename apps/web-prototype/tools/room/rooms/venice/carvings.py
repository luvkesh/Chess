"""The palace's carving, its masks and its boat.   Run with Blender's Python: carvings.py OUT [names...]
    lion        the winged lion of Saint Mark, walking, his paw on the open book: gilt
    shell       (and cockle, the same with fewer triangles, for small places) a scallop between two curling ribs, what frames, table and chimney wear in their middles: gilt
    mask, face  for the carnival: half a face with a crest, and a whole one
    gondola     with a cabin and the man who rows it, the water at y = 0, in the room's units
    distant     the same with a third of its triangles, for one that only ever lies far off
    model       the same boat, open, to stand on a table
Each faces +z (the boats' bows -z); units are the room's."""
import math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..', 'roma'), HERE, os.path.join(HERE, '..', '..')]
import carve, folk, gondola, statue
import parts as P
import sdf as S
from carve import mirrored
from sdf import f32, smin, smax

STUFFS = ['marble', 'rosso', 'gold', 'silver', 'brass', 'iron', 'walnut', 'ebony', 'cream', 'crimson', 'navy', 'teal', 'ivory', 'paper', 'leaf', 'soot']      # as in ../venice.js
W = carve.Sheet(STUFFS)
TAU, U = math.tau, 5.6


def cord(p, pts, r, n=5):
    """a rope that bends softly through its points"""
    A = np.c_[np.asarray(pts, float), r]
    A = np.vstack([2 * A[0] - A[1], A, 2 * A[-1] - A[-2]])
    t = np.arange(n)[:, None] / n
    Q = [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(A, A[1:], A[2:], A[3:])]
    Q = np.vstack([*Q, A[-2:-1]])
    return S.rope(p, Q[:, :3], np.maximum(Q[:, 3], .008))


# ---- the lion of Saint Mark -----------------------------------------------------------------------------------------
def beast(p):
    d = S.rope(p, [(0, 1.74, -1.35), (0, 1.86, -.3), (0, 1.98, .75)], [.50, .52, .64])
    d = smin(d, S.egg(p, (0, 1.88, .98), (.58, .82, .52)), .15)
    d = smin(d, S.egg(mirrored(p), (.34, 1.52, -1.38), (.36, .66, .58)), .10)
    for s, f in ((-1, .30), (1, -.28)):                                                 # the hind legs, in step
        d = smin(d, S.rope(p, [(s * .38, 1.40, -1.35), (s * .43, .98, -1.02 + f), (s * .42, .52, -1.72 + f), (s * .42, .16, -1.50 + f)], [.34, .23, .13, .15]), .07)
        d = smin(d, paw(p, (s * .42, .12, -1.30 + f)), .05)
    d = smin(d, S.rope(p, [(-.40, 1.75, .85), (-.43, 1.0, .98), (-.42, .50, .84), (-.42, .16, .90)], [.32, .20, .15, .16]), .08)
    d = smin(d, paw(p, (-.42, .12, 1.08)), .05)
    d = smin(d, S.rope(p, [(.40, 1.75, .90), (.46, 1.40, 1.50), (.42, 1.16, 1.86)], [.32, .19, .15]), .08)      # the paw on the book
    d = smin(d, paw(p, (.42, 1.13, 2.02)), .05)
    d = smin(d, statue.maned(p, (0, 2.86, 1.36), .80), .14)
    d = smin(d, cord(p, [(0, 1.80, -1.75), (.05, 1.45, -2.25), (.10, 1.75, -2.72), (.06, 2.35, -2.66), (0, 2.75, -2.40), (0, 3.10, -2.62)], [.14, .09, .075, .075, .07, .07]), .06)
    return smin(d, S.egg(p, (0, 3.16, -2.68), (.12, .24, .15)), .06)


def paw(p, c):
    d = S.egg(p, (c[0], c[1] + .02, c[2]), (.20, .15, .24))
    for i in range(4):
        d = smin(d, S.egg(p, (c[0] + (i - 1.5) * .095, c[1] - .02, c[2] + .20 - .03 * abs(i - 1.5)), (.056, .09, .10)), .02)
    return d


def pinions(p):
    q = mirrored(p)
    u, v = -(q[:, 2] - .45), q[:, 1] - 2.20
    return statue.feathers(u, v, q[:, 0] - .44 - .24 * np.clip(u, 0, 1.6), (0, -.05), (.30, .85), (.62, 1.30), 1.62, (8, 7), .115, 66, -30)


def book(p):
    q = mirrored(p)
    r = S.turn(q, -.26, 1, (0, 0, 2.10))
    d = S.box(r, (.36, .54, 2.10), (.37, .54, .075), .02)
    d = smax(d, -(np.abs(np.mod(q[:, 1] * 9, 1) - .5) * .11 - .018 + 1e3 * ((q[:, 2] < 2.10) | (np.abs(q[:, 0] - .36) > .25) | (np.abs(p[:, 1] - .56) > .38))), .01)
    return smin(d, S.box(p, (0, .06, .0), (.62, .07, 2.36), .03), .02)


def lion():
    return [W.solid(beast, (-.95, -.02, -3.0), (.95, 4.0, 2.4), .036, 2900, 'gold', [1, .97, .90]), W.solid(pinions, (-1.5, 1.3, -2.8), (1.5, 5.3, .8), .030, 1500, 'gold', [1.04, 1.0, .92]), W.solid(book, (-.8, -.02, -2.5), (.8, 1.2, 2.5), .034, 500, 'gold', [.92, .86, .74])]


# ---- the shell --------------------------------------------------------------------------------------------------------
def scallop(p):
    q = mirrored(p)
    d = np.full(len(p), 9., f32)
    for i in range(6):
        a, l = i * .285, 1.06 - .012 * i * i
        d = smin(d, S.bar(q, (.04 * i, -.02, .10), (math.sin(a) * l, math.cos(a) * l - .04, .20 + .02 * i), .045, .155), .012)
    d = smin(d, cord(q, [(.10, -.16, .16), (.52, -.34, .18), (1.00, -.24, .20), (1.30, .10, .20), (1.26, .46, .20), (1.00, .54, .22), (.90, .34, .24), (1.04, .26, .26)], [.13, .17, .17, .15, .12, .10, .08, .07]), .03)
    for x, y, a, l in ((.55, -.36, 2.3, .52), (.95, -.24, 1.75, .56), (1.30, .16, 1.15, .44), (1.24, .48, .30, .42), (.26, -.30, 2.85, .58)):      # leaves on their backs
        e = (x + math.sin(a) * l, y + math.cos(a) * l, .10)
        c = np.array([math.cos(a), -math.sin(a)]) * .13                                          # each bends back a little
        d = smin(d, cord(q, [(x, y, .13), ((x + e[0]) / 2 + c[0], (y + e[1]) / 2 + c[1], .25), (*e[:2], .16)], [.11, .125, .045]), .03)
    d = smin(d, S.bar(p, (0, -.10, .16), (0, -.95, .10), .15, .03), .04)
    d = smin(d, S.egg(p, (0, -.08, .30), (.19, .19, .15)), .02)
    return smax(d, -p[:, 2], .02)


def shell(most=1150):
    return [W.solid(scallop, (-1.95, -1.05, -.02), (1.95, 1.3, .60), .024, most, 'gold')]


# ---- masks -----------------------------------------------------------------------------------------------------------------
def visage(p, whole):
    q = mirrored(p)
    x, y, z = q[:, 0], q[:, 1], q[:, 2]
    d = S.egg(q, (0, .05, -.10), (.98, 1.34, .92))
    d = smin(d, S.egg(q, (.42, -.32, .46), (.36, .32, .26)), .16)                            # cheeks
    d = smin(d, S.rope(q, [(.10, .30, .74), (.42, .40, .66), (.78, .28, .36)], [.09, .10, .07]), .10)      # brows
    d = smin(d, S.rope(p, [(0, .28, .78), (0, .02, .92), (0, -.22, 1.03)], [.085, .095, .13]), .07)
    d = smin(d, S.egg(q, (.10, -.24, .92), (.09, .07, .10)), .04)
    if whole:
        d = smin(d, S.egg(p, (0, -1.02, .52), (.30, .24, .26)), .12)
        d = smin(d, S.rope(q, [(0, -.545, .90), (.10, -.53, .885), (.27, -.60, .78)], [.055, .06, .02]), .03)
        d = smin(d, S.rope(q, [(0, -.705, .87), (.12, -.69, .84), (.27, -.61, .76)], [.075, .065, .02]), .03)
    eye = S.egg(S.turn(q, .24, 2, (.40, .10, 0)), (.40, .10, .70), (.225, .105, .50))
    d = smax(d, -eye, .03)
    return smax(d, -(S.egg(q, (0, .05, -.18), (.92, 1.28, .90))), .02)


def halfmask(p):
    q = mirrored(p)
    x, y = q[:, 0], q[:, 1]
    low = -.40 + .16 * np.clip((x - .16) / .3, 0, 1) ** 2 * (x > .16) - .10 * np.exp(-((x - .55) / .2) ** 2) + .42 * np.clip(x - .62, 0, 1)
    top = .52 + .34 * np.clip(x, 0, 1) ** 1.6 + .035 * np.abs(np.sin(x * 11))
    return smax(smax(smax(visage(p, False), (low - y) * .8, .03), (y - top) * .8, .03), .08 - q[:, 2], .03)


def trimmed(p):                                                                                        # gilt cord round its edge and its eyes, a crest
    q = mirrored(p)
    on = lambda x, y: float(np.interp(math.hypot(x / .98, (y - .05) / 1.34), [0, .3, .6, .8, .9, .97, 1.0], [.84, .80, .66, .47, .32, .16, .04]))
    a = np.linspace(0, TAU, 25)[:-1]
    e = [(.40 + .25 * math.cos(t) * .97 - .125 * math.sin(t) * -.24, .10 + .125 * math.sin(t) + .25 * math.cos(t) * .24, 0) for t in a]
    d = S.rope(q, [(x, y, on(x, y) + .02 + .06 * (abs(x - .4) < .2)) for x, y, _ in e], .032, True)
    d = np.minimum(d, S.rope(q, [(x, .52 + .34 * x ** 1.6, on(x, .52 + .34 * x ** 1.6) + .02) for x in np.linspace(0, .84, 9)], [.055] * 5 + [.05, .045, .04, .035]))
    for i in range(4):
        t = i * .34
        d = smin(d, S.rope(q, [(.06 * i, .56, .66), (.06 * i + math.sin(t) * .28, .56 + math.cos(t) * .34, .74), (.06 * i + math.sin(t) * (.60 - .05 * i), .56 + math.cos(t) * (.74 - .06 * i), .60)], [.05, .095, .02]), .015)
    return smin(d, S.egg(p, (0, .60, .76), (.10, .12, .09)), .015)


def mask():
    return [W.solid(halfmask, (-1.1, -.6, .02), (1.1, 1.0, 1.3), .022, 1200, 'ivory'), W.solid(trimmed, (-1.2, -.3, .02), (1.2, 1.5, 1.2), .020, 1000, 'gold')]


def face():
    return [W.solid(lambda p: smax(visage(p, True), .02 - p[:, 2], .03), (-1.1, -1.4, -.02), (1.1, 1.5, 1.3), .028, 1500, 'ivory')]


# ---- the boats --------------------------------------------------------------------------------------------------------------
def skin(V, F, stuff, soft=True, tint=None, out=None, wide=2.4):
    """a mesh of gondola.py as a part. out: which way its open skins look, a function of their corners; tubes and boxes look outward"""
    V, F = np.asarray(V, f32), np.asarray(F)
    T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F
    a, b, c = (V[T[:, i]] for i in range(3))
    n = np.cross(b - a, c - a)
    k = np.linalg.norm(n, axis=1) > 1e-9
    m = (a + b + c) / 3
    if ((out(m) if out else m - V.mean(0)) * n).sum() < 0:
        T, n = T[:, [0, 2, 1]], -n
    T, n = T[k], n[k]
    if soft:
        return W.dress(V, T, P.smooth(V, T), stuff, tint, wide)
    n = np.repeat(n / np.linalg.norm(n, axis=1, keepdims=True), 3, 0).astype(f32)
    return W.dress(V[T].reshape(-1, 3), np.arange(T.size).reshape(-1, 3), n, stuff, tint, wide)


UP, AXIS, BOW = lambda m: np.array([[0, 1, 0]]), lambda m: m * [1, 1, 0] - [0, .35, 0], lambda m: np.array([[0, .5, -1]])
OPEN = {('hull', 0): AXIS, ('hull', 1): AXIS, ('hull', 2): UP, ('hull', 3): UP, ('floor', 0): UP, ('floor', 1): UP, ('cloth', 0): AXIS, ('cloth', 1): lambda m: np.array([[0, 0, 1]]), ('seat', 0): BOW, ('seat', 1): BOW}      # the skins that are no tubes, by their number


BOAT = {'hull': ('ebony', None), 'floor': ('walnut', [.6, .5, .45]), 'gold': ('gold', None), 'iron': ('silver', None), 'seat': ('crimson', None), 'cloth': ('ebony', [.8, .8, .85]), 'wood': ('walnut', None), 'glass': ('gold', [3.2, 2.2, 1.0])}


def boat(cabin, fine, s, man=None, keep=1.0):
    """keep: the share of its triangles, for a boat only ever seen far off"""
    gs = []
    for n, l in gondola.parts(cabin, fine).items():
        for i, (V, F, soft) in enumerate(l):
            if keep < 1 and len(F) > 20:
                F = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F
                V, F = P.lighter(V, F, len(F) * keep)
            g = skin(V, F, *BOAT[n][:1], soft, BOAT[n][1], (lambda m: np.array([[0, 0, 1]])) if n == 'wood' and i == 3 else OPEN.get((n, i)))
            g['V'] = g['V'] * f32(s)
            gs.append(g)
    if man is not None:
        a = folk.person(arms=('hold', 'hold'), long=False, seed=4, cell=.034)
        for n, (stuff, tint) in {'cloth': ('crimson', [1.1, 1.0, 1.0]), 'skin': ('ivory', [.62, .40, .27]), 'hair': ('ebony', None)}.items():
            V, F = a[n]
            v, f = P.lighter(np.asarray(V, f32), np.asarray(F), {'cloth': 420, 'skin': 260, 'hair': 90}[n] * keep)
            q = np.array(v)
            q[:, 0], q[:, 2] = -v[:, 0], -v[:, 2]                                   # he looks where he is going
            f = np.asarray(f)
            gs.append(W.dress(((q + man) * s).astype(f32), f, P.smooth(q.astype(f32), f), stuff, tint))
    return gs


ALL = {'lion': (lion, (1, .12, .30), (1000, 800)), 'shell': (shell, (.2, .1, 1), (900, 600)), 'cockle': (lambda: shell(380), (.2, .1, 1), (900, 600)), 'mask': (mask, (.25, .1, 1), (800, 700)), 'face': (face, (.3, .05, 1), (700, 800)),
       'gondola': (lambda: boat(True, .62, U, np.array([.05, 1.02, 4.15])), (.8, .35, -.6), (1200, 600)), 'distant': (lambda: boat(True, .34, U, np.array([.05, 1.02, 4.15]), .45), (.8, .35, -.6), (1200, 600)), 'model': (lambda: boat(False, .8, 1.0), (.8, .35, -.6), (1200, 600))}


def main(out, *what):
    os.makedirs(out, exist_ok=True)
    for n in what or ALL:
        fn, eye, size = ALL[n]
        gs = fn()
        W.save(f'{out}/{n}.part', gs)
        print(n, sum(len(g['F']) for g in gs), 'triangles', flush=True)
        if os.environ.get('LOOK'):
            carve.lit(gs, f"{os.environ['LOOK']}/{n}.png", size, eye, {})


if __name__ == '__main__':
    main(*sys.argv[1:])
