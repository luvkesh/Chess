"""The Great Sphinx as it stood new-painted in 1330 BC: a lion at rest with a pharaoh's face, striped cloth,
cobra and beard.   python3 sphinx.py OUT HEADM.npz    -> OUT/sphinx.npz (V, F, N, C: colour a corner)
Units are the far bank's own (one is about 0.85 m before it is scaled): it lies along z, facing +z, feet at y = 0."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
import sdf as S
from sdf import f32, smin, smax, step

STONE, PALE = np.array([.62, .42, .21], f32), np.array([.74, .55, .32], f32)
BLUE, GOLD, RED = np.array([.13, .20, .40], f32), np.array([.80, .52, .16], f32), np.array([.52, .19, .09], f32)


def mirrored(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    return q


def body(p):
    q = mirrored(p)
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    d = S.bar(p, (0, 5.0, -21), (0, 5.9, -4), 4.5, 4.7)                              # the barrel
    d = smin(d, S.bar(p, (0, 5.6, -5), (0, 7.6, .8), 4.9, 4.0), 2.2)                 # chest and shoulders
    d = smin(d, S.egg(q, (3.9, 5.6, -.6), (2.0, 3.9, 3.5)), 1.1)                     # shoulder blades
    d = smin(d, S.egg(q, (3.9, 4.5, -17.6), (2.5, 4.4, 5.6)), 1.0)                   # haunches
    d = smin(d, S.bar(q, (5.5, 3.4, -13.4), (5.6, 1.5, -18.8), 1.35, 1.2), .5)       # shins
    d = smin(d, S.box(q, (6.2, .95, -14.2), (1.25, .95, 4.6), .8), .5)               # hind paws
    for k in (-.75, 0, .75):
        d = smin(d, S.bar(q, (6.2 + k, .85, -10.6), (6.2 + k, .75, -9.5), .55, .45), .16)
    d = smin(d, S.bar(p, (0, 9.4, 1.2), (0, 12.6, 1.9), 3.0, 1.75), 1.5)              # neck
    tail = [(1.2, 2.6, -25.2), (4.0, 1.2, -25.8), (6.6, .9, -23.6), (7.6, 1.3, -20.0), (7.0, 3.6, -17.6), (5.9, 5.4, -17.0)]
    d = smin(d, S.rope(p, tail, [.75, .7, .62, .55, .5, .7]), .4)
    ribs = .10 * np.sin(z * 1.75 + .8 * np.sin(y * .5)) * step(-4, -8, z) * step(-17, -13, z) * step(1.5, 4, y) * step(9.5, 7, y)
    d = d + ribs * .6
    leg = S.box(q, (3.55, 1.55, 9.6), (1.62, 1.65, 9.6), 1.0)
    for k in (-1.2, -.4, .4, 1.2):
        leg = smin(leg, S.bar(q, (3.55 + k, 1.75, 17.2), (3.55 + k * 1.05, 1.15, 20.0), 1.15, .82), .16)
    leg = smin(leg, S.box(q, (3.55, 2.2, 3.0), (1.7, 2.2, 3.4), 1.2), .9)
    d = smin(d, leg, .7)
    return smax(d, -y, .05)


def skull(p):
    """a hat block under the cloth, so that nothing shows through"""
    return S.egg(p, (0, 15.4, 1.3), (2.5, 3.1, 2.55))


def cloth(p):
    q = mirrored(p)
    x, y, z = q[:, 0], p[:, 1], p[:, 2]
    # the dome over the head and the two wings that stand out behind the ears and fall to the shoulders
    d = S.egg(p, (0, 15.7, 1.75), (3.05, 2.95, 3.40))
    half = 2.75 + 2.7 * step(18.0, 10.6, y) ** .9
    t = np.maximum(np.abs(y - 13.1) - 3.9, np.maximum(x - half, np.abs(z - 1.9 + .10 * (x - 2.2)) - 1.15))
    d = smin(d, t + .25 - .25, .55)
    r = q.copy()
    r[:, 2] = z - (13.2 - y) * .33 - .06 * (2.7 - x) * np.abs(2.7 - x)
    d = smin(d, S.box(r, (2.75, 10.2, 2.75), (1.0 , 2.9, .42), .25), .40)            # the lappets on the chest
    d = smin(d, S.bar(p, (0, 12.2, -1.4), (0, 9.4, -1.6), 1.25, .75), .7)            # the tail of the cloth
    face = S.egg(p, (0, 13.6, 5.9), (2.12, 3.45, 3.5))                               # an opening for the face
    d = smax(d, -face, .16)
    # pleats: fans on the wings, rings on the lappets
    a = np.where(z - (13.2 - y) * .33 > 2.6, y * 4.6, np.hypot(x - 0, y - 18.6) * 4.6)
    d = d - .055 * np.clip(np.sin(a) * 1.6, -1, 1) * step(17.4, 16.6, y)
    band = np.abs(S.egg(p, (0, 15.7, 1.75), (3.12, 2.99, 3.50)))
    brow = np.maximum(band - .16, np.maximum(np.abs(y - 16.05 - .10 * (z - 5)) - .42, 1.0 - z))
    return smin(d, brow, .06), a, y, x, z


def extras(p):
    q = mirrored(p)
    # the cobra
    d = S.egg(p, (0, 17.25, 4.86), (.62, .95, .26))
    d = smin(d, S.bar(p, (0, 17.7, 4.94), (0, 18.25, 5.19), .30, .26), .15)
    d = smin(d, S.egg(p, (0, 18.35, 5.44), (.30, .24, .46)), .10)
    d = smin(d, S.rope(p, [(0, 17.0, 4.64), (.5, 17.9, 4.04), (-.45, 18.35, 3.24), (.3, 18.6, 2.34), (0, 18.6, 1.44)], .22), .05)
    # the plaited beard, a little curled at its end
    b = S.bar(p, (0, 11.35, 5.10), (0, 8.2, 5.60), .50, .72)
    b = smin(b, S.egg(p, (0, 7.75, 5.86), (.74, .55, .62)), .25) - .05 * np.sin(p[:, 1] * 6.5 + np.abs(p[:, 0]) * 3)
    d = np.minimum(d, b)
    # ears
    e = S.egg(S.turn(q, .5, 1, (2.35, 14.2, 3.6)), (2.45, 14.2, 3.75), (.26, .95, .58))
    e = smax(e, -S.egg(q, (2.72, 14.35, 3.95), (.20, .55, .30)), .10)
    d = np.minimum(d, e)
    return d


def main(out, head):
    # the face: the pieces' pharaoh, eleven times a chessman's size and more
    z = np.load(head)
    V, F = z['V'].astype(f32), z['F'].astype(np.int64)
    K = 27.0
    V = np.stack([V[:, 0] * K, (V[:, 1] - .705) * K + 11.05, V[:, 2] * K + 3.25], 1)
    keep = V[:, 1] > 10.0
    F = F[keep[F].all(1)]
    used = np.unique(F)
    at = np.full(len(V), -1)
    at[used] = np.arange(len(used))
    V, F = V[used], at[F]

    # eyes: the ball, and a raised rim round it drawn out to the temple
    def lids(p):
        q = mirrored(p)
        q[:, 2] -= .24
        ball = S.egg(q, (.98, 14.72, 4.13), (.66, .40, .52))
        d = ball
        up = S.rope(q, [(.30, 14.62, 4.42), (.55, 14.95, 4.62), (.95, 15.10, 4.66), (1.40, 14.98, 4.46), (1.72, 14.74, 4.12), (2.15, 14.70, 3.62)], [.05, .085, .095, .085, .07, .05])
        lo = S.rope(q, [(.30, 14.60, 4.42), (.60, 14.42, 4.58), (1.0, 14.34, 4.60), (1.42, 14.46, 4.42), (1.72, 14.70, 4.12)], [.045, .06, .065, .06, .05])
        brow = S.rope(q, [(.36, 15.56, 4.82), (.85, 15.72, 4.92), (1.45, 15.62, 4.66), (1.95, 15.34, 4.10), (2.25, 15.14, 3.62)], [.10, .125, .12, .10, .06])
        return np.minimum(np.minimum(smin(d, up, .04), lo), brow)

    parts = []

    def add(fn, lo, hi, cell, colour):
        v, f, n = S.mesh(fn, lo, hi, cell)
        parts.append((v, f, n, colour(v, n)))
        print('  ', len(f), 'triangles', flush=True)

    noise = np.random.default_rng(3).random((64, 64)).astype(f32)

    def grain(v):
        """soft bands of the living rock, and patches"""
        a = .5 + .5 * np.sin(v[:, 1] * 2.3 + .8 * np.sin(v[:, 2] * .23) + .5 * np.sin(v[:, 0] * .5))
        i, j = np.floor(v[:, 2] * .8).astype(int) % 64, np.floor(v[:, 1] * 1.1 + v[:, 0] * .4).astype(int) % 64
        return a[:, None] * .5 + noise[i, j][:, None] * .10 + .2

    stone = lambda v, n: STONE + (PALE - STONE) * grain(v)
    add(body, (-9.5, -.4, -27), (9.5, 13.6, 22), .24, stone)

    def painted(v, n):
        _, a, y, x, z = cloth(v)
        s = step(-.15, .15, np.sin(a))[:, None]
        on = step(17.3, 16.7, y)[:, None]
        c = GOLD * (1 - s) + BLUE * s
        wear = np.clip(grain(v) * 1.3 - .25, 0, 1)
        c = c * (.72 - .34 * wear) + PALE * (.28 + .34 * wear)
        return c * on + (GOLD * .75 + PALE * .25) * (1 - on)

    add(lambda p: np.minimum(cloth(p)[0], skull(p)), (-7, 6.6, -4), (7, 19.4, 7), .13, painted)
    add(extras, (-4, 6.6, 1.2), (4, 19.2, 7.6), .10, lambda v, n: np.where((v[:, 1] > 16.6)[:, None], GOLD, np.where((v[:, 1] < 11.6)[:, None], BLUE * .75 + PALE * .25, STONE * .55 + RED * .55)))
    add(lids, (-3, 14.0, 3.0), (3, 16.2, 5.6), .05, lambda v, n: np.where((np.hypot((np.abs(v[:, 0]) - .98) / .60, (v[:, 1] - 14.72) / .33) < 1)[:, None], np.where((np.hypot(np.abs(v[:, 0]) - .98, v[:, 1] - 14.74) < .30)[:, None], (.05, .04, .04), (.78, .72, .60)), (.07, .06, .07)))
    # the face itself, washed with red ochre as men's faces were
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    N = np.zeros_like(V)
    for k in range(3):
        np.add.at(N, F[:, k], fn)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    g = grain(V)
    parts.append((V, F, N, (STONE * .62 + RED * .46) * (1 - .35 * g) + PALE * .35 * g))
    n, W = 0, [[], [], [], []]
    for v, f, m, c in parts:
        for k, a in enumerate((v, f + n, m, np.broadcast_to(np.asarray(c, f32), v.shape))):
            W[k].append(a)
        n += len(v)
    V, F, N, C = (np.concatenate(w) for w in W)
    np.savez(os.path.join(out, 'sphinx.npz'), V=V.astype(f32), F=F.astype(np.int32), N=N.astype(f32), C=C.astype(f32))
    print('the Sphinx:', len(F), 'triangles')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
