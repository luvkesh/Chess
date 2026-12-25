"""What moves in the picture of the Winter Palace.   Run with Blender's Python: parts.py OUT [names...]
    pair0, pair1, pair2     a couple in a waltz, before the painted ball (from dancers.py)
    skate0, skate1, skate2  people on the ice: a couple hand in hand, three children in a row, an officer behind a lady
    troika                  three horses at a trot before a sleigh with a coachman and two under a bearskin
Each looks to +z, its feet (or runners) at y = 0, in the room's units. A few thousand triangles each: they pass in the
distance, or turn."""
import math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..', '..'), HERE]
import carve, folk
import dancers as D
import parts as P
from sdf import f32
from vista import spun, tube

STUFFS = ['marble', 'malachite', 'gold', 'silver', 'brass', 'iron', 'walnut', 'ebony', 'cream', 'crimson', 'snow', 'ivory', 'ginger', 'leaf', 'paper', 'soot']      # as in ../winter.js
MEAN = {'cream': (.875, .803, .655), 'paper': (.881, .808, .645), 'ivory': (.865, .783, .639), 'ebony': (.10, .09, .09), 'gold': (.93, .62, .25), 'snow': (.715, .782, .879), 'silver': (.90, .89, .86)}      # what each gives back: a tint is a colour over it
W, U, TAU = carve.Sheet(STUFFS), 5.6, math.tau
CLOTHS = {'cloth': 'paper', 'silk': 'cream', 'skin': 'ivory', 'hair': 'paper', 'leather': 'paper', 'linen': 'paper', 'gold': 'gold', 'gem': 'snow', 'steel': 'silver'}
PLAIN = {'skin': (.60, .38, .28), 'linen': (.80, .78, .73), 'gem': (2.2, 2.3, 2.5), 'leather': (.05, .04, .04), 'gold': MEAN['gold'], 'steel': MEAN['silver']}


def threes(F):
    """squares to triangles; a square that closes in a point gives one"""
    F = np.asarray(F)
    if F.shape[1] == 4:
        F = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    return F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]


def near(V, col, to):
    """the colour of the nearest corner, for a shape that has been thinned"""
    from scipy.spatial import cKDTree
    return col[cKDTree(V).query(to)[1]]


def dress(shape, stuff, col=None, n=None):
    """corners and faces as a piece of the sheet, thinned to about n triangles"""
    V, F = np.asarray(shape[0], f32), threes(shape[1])
    own = PLAIN.get(stuff)
    col = np.asarray(own if col is None else np.asarray(col) * (own if stuff in ('skin', 'linen') else 1), f32)      # those two are told as shares of their own colour
    if n and len(F) > n * 1.15:
        v, f = P.lighter(V, F, n)
        v, f = np.asarray(v, f32), np.asarray(f)
        if col.ndim == 2:
            col = near(V, col, v)
        V, F = v, f
    c = V[F].mean(1)
    k = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    m = V.mean(0)
    if ((c - m) * k).sum() < 0:
        F = F[:, [0, 2, 1]]
    to = CLOTHS[stuff]
    return W.dress(V, F, P.smooth(V, F), to, col / np.asarray(MEAN[to], f32), 1.0)


def scaled(gs, s=U):
    for g in gs:
        g['V'] = (g['V'] * f32(s)).astype(f32)
    return gs


def pair(i):
    coat, gown = (('white', (.80, .36, .44)), ('red', (.38, .56, .82)), ('blue', (.86, .74, .42)))[i]
    out = []
    for V, F, stuff, o in D.moved(D.gent('waltz', coat, 61 + i, .030, .06), 0, (0, 0, -.21)) + D.moved(D.lady('waltz', gown, 61 + i, .030, 60), math.pi, (0, 0, .21), .985):
        n = len(threes(F))
        out.append(dress((V, F), stuff, o.get('col'), max(28, round(n * .16)) if n > 1200 and stuff != 'silk' else round(n * .36) if stuff == 'silk' and n > 1800 else None))
    return scaled(out)


FURS, COATS = ((.05, .032, .022), (.42, .30, .20)), ((.42, .03, .05), (.05, .13, .36), (.10, .32, .17), (.60, .44, .10), (.50, .47, .43), (.34, .05, .20))
HAT, CAP = spun([(.02, .185), (.09, .18), (.125, .12), (.13, .03), (.105, -.005)], 9), spun([(.02, .15), (.07, .12), (.105, .05), (.108, 0)], 8)
BALL = spun([(math.sin(q), -math.cos(q)) for q in np.linspace(.05, math.pi - .05, 5)], 8)


def at(shape, p, s=1.0):
    return np.asarray(shape[0]) * s + p, shape[1]


def one(seed, arms, coat, fur=0, long=True, size=1.0, to=(0, 0), turn=0.0, lean=.42, child=False):
    """somebody in a winter coat, on skates"""
    q = folk.person(arms=arms, long=long, hair='short', lean=lean, seed=seed, cell=.034)
    v = np.array(q['cloth'][0])
    low = np.clip((1.0 - v[:, 1]) / .9, 0, 1)
    v[:, 0] *= 1 + low * (.55 if long else .22)
    v[:, 2] *= 1 + low * (.45 if long else .15)
    head = q['hair'][0].mean(0)
    V, F = q['skin']
    c = V[F].mean(1)
    legs, face = c[:, 1] < .62, np.linalg.norm(c - head, axis=1) < .20
    fur = FURS[fur]
    G = [((v, q['cloth'][1]), 'cloth', coat, 260), ((V, F[face]), 'skin', None, 70), ((V * [1.08, 1.0, 1.08], F[~legs & ~face]), 'cloth', np.array(coat) * .55, 90), ((V * [1.25, 1, 1.25], F[legs]), 'leather', None, 90), (at(CAP if child else HAT, head), 'cloth', COATS[(seed + 1) % 6] if child else fur, None), (at(BALL, head - [0, .20, .02], [.155, .07, .145]), 'cloth', COATS[(seed + 2) % 6] if child else fur, None)]
    if long:
        a, e = np.arange(13) / 12 * TAU, v[v[:, 1] < .24]
        G.append((tube(np.stack([np.abs(e[:, 0]).max() * np.cos(a), 0 * a + .16, (e[:, 2].max() + e[:, 2].min()) / 2 + np.ptp(e[:, 2]) / 2 * np.sin(a)], 1), .035, 4), 'cloth', fur, None))
    for s in (-1, 1):
        G.append((D.egg((s * .10, .0, .05), (.012, .022, .19), 5), 'steel', None, None))
    c, s, out = math.cos(turn), math.sin(turn), []
    for (V, F), stuff, col, n in G:
        g = dress((V, F), stuff, col, n)
        for k in ('V', 'N'):
            x = g[k]
            g[k] = np.stack([x[:, 0] * c + x[:, 2] * s, x[:, 1], -x[:, 0] * s + x[:, 2] * c], 1).astype(f32)
        g['V'] = (g['V'] * size + np.array([to[0], 0, to[1]])).astype(f32)
        out.append(g)
    return out


def skate(i):
    if i == 0:
        gs = one(80, ('fold', 'out'), COATS[1], long=False, to=(-.42, 0)) + one(81, ('out', 'fold'), COATS[0], 1, to=(.42, .10), size=.96)
    elif i == 1:
        gs = [g for j, z in enumerate((1.1, 0, -1.1)) for g in one(82 + j, ('out', 'out') if j != 1 else ('wave', 'out'), COATS[(3 + 2 * j) % 6], long=False, size=.70 - .05 * j, to=((-.12, .10, 0)[j], z), child=True)]
    else:
        gs = one(86, ('down', 'out'), COATS[5], 1, to=(.10, .75), size=.96) + one(87, ('out', 'fold'), COATS[2], long=False, to=(-.28, -.55), size=1.03)
    return scaled(gs)


def troika():
    out = []
    add = lambda shape, stuff, col=None, n=None: out.append(dress(shape, stuff, col, n))
    red, gold, black = (.46, .030, .030), PLAIN['gold'], (.03, .025, .025)
    for j, (x, turn, coat, hair) in enumerate(((-.98, -.14, (.27, .095, .035), (.040, .022, .014)), (0, 0, (.62, .60, .57), (.40, .38, .36)), (.98, .14, (.060, .045, .045), (.028, .024, .024)))):
        H, c, s, z = folk.steed('trot' if j == 1 else 'gallop', j, .030, .5), math.cos(turn), math.sin(turn), 2.75 + (.18 if j == 1 else 0)
        go = lambda V: (lambda V: np.stack([V[:, 0] * c + V[:, 2] * s + x, V[:, 1], -V[:, 0] * s + V[:, 2] * c + z], 1))(np.asarray(V, f32))
        add((go(H['body'][0]), H['body'][1]), 'cloth', coat, 430)
        add((go(H['dark'][0]), H['dark'][1]), 'cloth', black, 60)
        add((go(H['hair'][0]), H['hair'][1]), 'cloth', hair, 120)
        loop = lambda at_, a, b, tilt, r: tube([(a * math.cos(q), at_[1] + b * math.sin(q), at_[2] + tilt * math.sin(q)) for q in np.linspace(0, TAU, 10)], r, 3)
        for shape in (loop((0, 1.50, .72), .205, .34, -.16, .050), loop((0, 1.23, .06), .285, .325, 0, .026), loop((0, 1.80, 1.30), .095, .088, .075, .018), at(BALL, (0, 2.26, .98), [.045, .13, .045])):
            add((go(shape[0]), shape[1]), 'cloth', red)
        for q in (-1, 1):
            V, F = tube([(q * .25, 1.32, .66), (q * .30, 1.22, -.60), (q * .30, .85, -2.3)], .020, 3)
            add((go(V), F), 'cloth', (.10, .045, .025))
    bow = [(.46 * math.cos(q) * (1 + .12 * math.sin(q)), 1.36 + 1.42 * math.sin(q) ** .8, 3.62) for q in np.linspace(.02, math.pi - .02, 15)]
    add(tube(bow, .080, 6), 'cloth', red)
    add(tube([(x, y + .02, z + .07) for x, y, z in bow], .030, 4), 'gold')
    for q in (-.22, 0, .22):
        add(at(BALL, (q, 2.42 - abs(q) * .5, 3.64), .070), 'gold')
    # the sleigh: carved red sides, gilt runners and rims
    L = [(-1.60, .40), (-1.78, .85), (-1.92, 1.52), (-1.70, 1.60), (-1.35, 1.12), (-.55, .92), (-.10, .80), (.35, .95), (.62, 1.28), (.80, 1.30), (.72, .85), (.45, .40)]
    n = len(L)
    for q in (-1, 1):
        add(tube([(q * .62, .06, -1.75), (q * .62, .06, .60), (q * .62, .16, .98), (q * .62, .48, 1.16), (q * .58, .80, .82)], .040, 5), 'gold')
        add(tube([(q * .62, y, z) for z, y in L + L[:1]], .035, 4), 'gold')
        V = np.array([(q * .60, y, z) for z, y in L] + [(q * .60, .75, -.6)], f32)
        F = np.array([(n, i, (i + 1) % n) for i in range(n)])
        for flip in (0, 1):                                       # a flat board, seen from both sides
            f = F[:, [0, 2, 1]] if flip else F
            k = np.cross(V[f[0, 1]] - V[f[0, 0]], V[f[0, 2]] - V[f[0, 0]])
            out.append(W.dress(V, f, np.broadcast_to(k / np.linalg.norm(k), V.shape).astype(f32), 'paper', np.array(red, f32) / np.array(MEAN['paper'], f32), 1.0))
        for z in (-1.3, -.2):
            add(tube([(q * .62, .06, z), (q * .60, .42, z)], .035, 4), 'gold')
    B = np.array([(x, y, z) for z, y in L for x in (-.6, .6)], f32)      # its back, floor and front, one skin
    F = np.array([t for i in range(n) for a, b, c, d in ((2 * i, 2 * i + 1, 2 * ((i + 1) % n) + 1, 2 * ((i + 1) % n)),) for t in ((a, b, c), (a, c, d)) if i not in (4, 5, 6)])
    for flip in (0, 1):
        v, f = B[F].reshape(-1, 3), np.arange(F.size).reshape(-1, 3)
        f = f[:, [0, 2, 1]] if flip else f
        k = np.repeat(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), 3, 0)
        N = np.zeros_like(v)
        N[f.reshape(-1)] = k / np.maximum(np.linalg.norm(k, axis=1, keepdims=True), 1e-9)
        out.append(W.dress(v, f, N.astype(f32), 'paper', np.array(red, f32) / np.array(MEAN['paper'], f32), 1.0))
    # coachman, an officer, a lady in white furs, the bearskin
    def rider(seed, arms, coat, fur, p, turn):
        q = folk.person(sit=True, arms=arms, hair='short', seed=seed, cell=.036)
        head, c, s = q['hair'][0].mean(0), math.cos(turn), math.sin(turn)
        go = lambda V: (lambda V: np.stack([V[:, 0] * c + V[:, 2] * s, V[:, 1], -V[:, 0] * s + V[:, 2] * c], 1) + np.array(p, f32))(np.asarray(V, f32))
        for (V, F), stuff, col, n in ((q['cloth'], 'cloth', coat, 230), (q['skin'], 'skin', None, 110), (at(HAT, head), 'cloth', fur, None), (at(BALL, head - [0, .20, .02], [.15, .075, .14]), 'cloth', fur, None)):
            add((go(V), F), stuff, col, n)
    rider(31, ('hold', 'hold'), (.05, .12, .30), (.46, .03, .03), (0, .55, .28), 0)
    rider(20, ('fold', 'fold'), (.62, .58, .52), (.70, .66, .60), (-.28, .35, -1.10), .15)
    rider(25, ('down', 'fold'), (.05, .10, .08), FURS[0], (.29, .35, -1.10), -.15)
    add(at(BALL, (0, .95, -.62), [.60, .17, .50]), 'cloth', FURS[0])
    return scaled(out)


ALL = {**{f'pair{i}': ((lambda i=i: pair(i)), (.9, .3, 1)) for i in range(3)}, **{f'skate{i}': ((lambda i=i: skate(i)), (.7, .25, 1)) for i in range(3)}, 'troika': (troika, (.9, .35, .8))}

if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for name in sys.argv[2:] or ALL:
        fn, eye = ALL[name]
        gs = fn()
        W.save(f'{out}/{name}.part', gs)
        print(name, sum(len(g['F']) for g in gs), 'triangles', flush=True)
        if os.environ.get('LOOK'):
            carve.lit(gs, f"{os.environ['LOOK']}/{name}.png", (700, 700), eye, {})
