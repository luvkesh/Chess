"""The Eiffel Tower as it opened in 1889: every chord, brace and rail a thin bar of iron, in metres, its foot at y 0.
    tour.iron()     [(V, F)] the ironwork: heavy members first, then the lattice
    tour.solid()    {'deck': (V, F), 'stone': ..., 'roof': ..., 'glass': ...}
    tour.lamps()    (n, 3) the places of its gas lamps, and their sizes"""
import math
import numpy as np

f32 = np.float32
H = np.array([0, 57.6, 115.7, 150, 196, 240, 276, 300.0])
W = np.array([62.45, 32.9, 18.8, 14.0, 9.3, 6.6, 5.1, 4.6])          # half its width to the outer edge of the legs
G = np.array([25.0, 15.4, 10.6, 10.6, 10.6, 10.6, 10.6, 10.6])        # how thick a leg is


def outer(h):
    """soft between the known widths, straight below the first floor"""
    h = np.asarray(h, float)
    lo = np.interp(h, H[:3], W[:3])
    t = np.log(W[2:])
    m = np.gradient(t, H[2:])
    i = np.clip(np.searchsorted(H[2:], h, 'right') - 1, 0, len(t) - 2)
    a, b = H[2:][i], H[2:][i + 1]
    s = np.clip((h - a) / (b - a), 0, 1)
    q = (2 * s ** 3 - 3 * s ** 2 + 1) * t[i] + (s ** 3 - 2 * s ** 2 + s) * (b - a) * m[i] + (-2 * s ** 3 + 3 * s ** 2) * t[i + 1] + (s ** 3 - s ** 2) * (b - a) * m[i + 1]
    return np.where(h < H[2], lo, np.exp(q))


inner = lambda h: np.maximum(outer(h) - np.interp(h, H, G), 0)


class Bars:
    """many straight bars of square section, all at once"""

    def __init__(self):
        self.a, self.b, self.r = [], [], []

    def add(self, a, b, r):
        a, b = np.atleast_2d(np.asarray(a, float)), np.atleast_2d(np.asarray(b, float))
        n = max(len(a), len(b))
        self.a.append(np.broadcast_to(a, (n, 3)))
        self.b.append(np.broadcast_to(b, (n, 3)))
        self.r.append(np.broadcast_to(np.asarray(r, float), (n,)))
        return self

    def line(self, P, r):
        P = np.asarray(P, float)
        return self.add(P[:-1], P[1:], r)

    def mesh(self):
        a, b, r = np.concatenate(self.a), np.concatenate(self.b), np.concatenate(self.r)[:, None]
        t = b - a
        t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
        s = np.cross(t, np.where(np.abs(t[:, 1:2]) > .9, [[1.0, 0, 0]], [[0, 1.0, 0]]))
        s /= np.maximum(np.linalg.norm(s, axis=1, keepdims=True), 1e-9)
        u = np.cross(s, t)
        c = [s + u, -s + u, -s - u, s - u]
        V = np.stack([a + r * q for q in c] + [b + r * q for q in c], 1).reshape(-1, 3)
        k = np.arange(len(a))[:, None, None] * 8
        F = (np.array([[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])[None] + k).reshape(-1, 4)
        return V.astype(f32), F


def girder(B, a, b, wide, across, r, cells=None):
    """a flat lattice beam from a to b: two rails, crossing laths between them. across: the way its breadth lies"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    t = b - a
    L = np.linalg.norm(t)
    t = t / L
    w = np.asarray(across, float) - np.dot(across, t) * t
    w = w / max(np.linalg.norm(w), 1e-9) * wide / 2
    B.add([a + w, a - w], [b + w, b - w], r)
    n = cells or max(2, round(L / wide / 1.05))
    p = a + (b - a) * (np.arange(n + 1) / n)[:, None]
    B.add(p[:-1] + w, p[1:] - w, r * .55).add(p[:-1] - w, p[1:] + w, r * .55)


SIDES = [np.array(m, float) for m in ([[1, 0], [0, 1]], [[0, 1], [-1, 0]], [[-1, 0], [0, -1]], [[0, -1], [1, 0]])]      # (along a face, out of it) -> x, z


def face(m, along, h, out):
    p = m.T @ np.array([along, out], float)
    return np.array([p[0], h, p[1]])


LOW = [4.0, 17.0, 30.0, 42.5, 53.6]                                    # the heights where the braces of the legs meet
MID = [60.5, 72.0, 83.5, 95.0, 105.5, 112.6]
TOP = [118.5, 129, 139.5, 149.5, 159.5, 169, 178.5, 187.5, 196, 204, 212, 219.5, 227, 234, 241, 247.5, 254, 260, 266, 271.5]


def iron():
    big, fine = Bars(), Bars()
    # the four corners of every leg, all the way up
    for sx in (-1, 1):
        for sz in (-1, 1):
            hs = np.concatenate([np.linspace(4, 57.6, 9), np.linspace(61, 115.7, 10), np.linspace(118, 274, 34)])
            o, i = outer(hs), inner(hs)
            for x, z in ((o, o), (o, i), (i, o), (i, i)):
                keep = hs <= (190 if x is i or z is i else 400)
                P = np.stack([sx * x, hs, sz * z], 1)[keep]
                big.line(P, np.interp(P[:-1, 1], [0, 60, 120, 276], [.62, .50, .38, .22]))
    # the braces of the legs: a cross of lattice beams in each field of each of a leg's four faces
    for hs in (LOW, MID, [h for h in TOP if h < 190]):
        for h0, h1 in zip(hs[:-1], hs[1:]):
            w = np.interp(h0, [0, 60, 120, 200], [1.75, 1.35, 1.0, .7])
            r = np.interp(h0, [0, 60, 120, 200], [.17, .14, .115, .10])
            for m in SIDES:
                for s in (-1, 1):
                    for deep in (outer, inner):
                        if deep is inner and h0 > 180:
                            continue
                        c = lambda f, h: face(m, s * f(h), h, deep(h))
                        a0, a1, b0, b1 = c(outer, h0), c(outer, h1), c(inner, h0), c(inner, h1)
                        t = a1 - a0
                        girder(fine, a0, b1, w, t, r)
                        girder(fine, b0, a1, w, t, r)
                        girder(fine, a1, b1, w * .8, t, r)
                        if h0 < 100:                                 # an upright and a rail through the middle of each field
                            girder(fine, (a0 + b0) / 2, (a1 + b1) / 2, w * .5, b0 - a0, r * .8)
                            girder(fine, (a0 + a1) / 2, (b0 + b1) / 2, w * .5, t, r * .8)
    # over the second floor the legs grow together: one field after the other across the whole face
    for h0, h1 in zip(TOP[:-1], TOP[1:]):
        w, r = np.interp(h0, [118, 276], [.95, .55]), np.interp(h0, [118, 276], [.115, .08])
        for m in SIDES:
            c = lambda s, h: face(m, s * outer(h), h, outer(h))
            girder(fine, c(-1, h1), c(1, h1), w, [0, 1, 0], r)
            if h0 >= 187:
                mid0, mid1 = c(0, h0), c(0, h1)
                for s in (-1, 1):
                    girder(fine, c(s, h0), mid1, w, [0, 1, 0], r)
                    girder(fine, mid0, c(s, h1), w, [0, 1, 0], r)
                big.add(mid0, mid1, .17)
    # the great arches between the legs, a double ring with crosses between, and the bars that fill their corners
    for m in SIDES:
        for skin in (0.0, -1.6):
            n = 58
            t = np.linspace(0, math.pi, n + 1)
            at = lambda R, a: np.stack([face(m, R * math.cos(x), 13.2 + R * math.sin(x), outer(13.2 + R * math.sin(x)) + skin + .3) for x in a])
            O, I, C = at(37.3, t), at(33.9, t), at(35.6, t)
            big.line(O, .34).line(I, .34)
            fine.line(C, .08).add(O[:-1], I[1:], .11).add(I[:-1], O[1:], .11).add(O[::2], I[::2], .15)
            if skin == 0:
                for x in np.arange(-34.5, 34.6, 1.5):                # a fan of thin bars up to the first floor
                    y = 13.2 + math.sqrt(max(0, 37.3 ** 2 - x * x))
                    if abs(x) < inner(y) + 1 and y < 53:
                        fine.add(face(m, x, y, outer(y)), face(m, x, 53.4, outer(53.4)), .085)
    # the trusses under the floors
    for h0, h1, half, n in ((53.4, 57.0, 33.9, 24), (112.2, 115.0, 19.4, 16), (272.0, 275.4, 5.5, 6)):
        for m in SIDES:
            x = np.linspace(-half, half, n + 1)
            P0, P1 = np.stack([face(m, a, h0, half) for a in x]), np.stack([face(m, a, h1, half) for a in x])
            big.line(P0, .26 if h0 < 200 else .16).line(P1, .26 if h0 < 200 else .16)
            fine.add(P0[:-1], P1[1:], .12).add(P1[:-1], P0[1:], .12).add(P0, P1, .15)
            mid = (P0 + P1) / 2
            fine.add(mid[:-1], (P0[1:] + P0[:-1]) / 2, .07).add(mid[:-1], (P1[1:] + P1[:-1]) / 2, .07)
    # brackets, the arcades of the galleries and their railings
    for h, half, inside, high, step in ((57.6, 35.35, 33.9, 4.6, 2.95), (115.7, 20.45, 19.4, 3.8, 2.55), (276.0, 8.3, 5.5, 2.9, 1.65)):
        for m in SIDES:
            k = round(2 * half / step)
            x = np.linspace(-half, half, k + 1)
            a = np.linspace(0, math.pi / 2, 5)
            for v in x:
                q = v * inside / half
                big.line([face(m, q + (v - q) * (1 - math.cos(s)), h - 3.4 + 3.2 * math.sin(s), inside + (half - inside) * (1 - math.cos(s))) for s in a], .13)
                fine.add(face(m, v, h, half), face(m, v, h + high, half), .10)
            for e in (0, .55, 1.1):
                fine.add(face(m, -half, h + e, half), face(m, half, h + e, half), .06)
            u = np.linspace(-half, half, k * 8 + 1)
            fine.add(np.stack([face(m, v, h, half) for v in u]), np.stack([face(m, v, h + 1.1, half) for v in u]), .028)
            s = np.linspace(0, math.pi, 9)
            for i in range(k):                                       # little arches between the posts
                c, r = (x[i] + x[i + 1]) / 2, (x[i + 1] - x[i]) / 2
                fine.line([face(m, c + r * math.cos(w), h + high - 1.35 + r * .9 * math.sin(w), half) for w in s], .07)
            big.add(face(m, -half, h + high, half), face(m, half, h + high, half), .22)
    # the lantern: four arches carry a drum with the beacon, the flagstaff over it
    for a in range(8):
        w = a / 8 * math.tau + math.pi / 8
        s = np.linspace(0, 1, 9)
        r = 5.0 * np.cos(s * math.pi / 2) ** .8 + 1.5
        big.line(np.stack([r * math.cos(w), 281.5 + 10.5 * np.sin(s * math.pi / 2), r * math.sin(w)], 1), .17)
        fine.add([1.5 * math.cos(w), 292, 1.5 * math.sin(w)], [1.5 * math.cos(w), 297.6, 1.5 * math.sin(w)], .10)
        w2 = (a + 1) / 8 * math.tau + math.pi / 8
        for y in (292, 294.4, 297.6):
            fine.add([1.5 * math.cos(w), y, 1.5 * math.sin(w)], [1.5 * math.cos(w2), y, 1.5 * math.sin(w2)], .11)
    big.add([0, 298, 0], [0, 312, 0], .16)
    return [big.mesh(), fine.mesh()]


def box(x0, x1, y0, y1, z0, z1):
    V = np.array([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), (x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], float)
    return V, np.array([[3, 2, 6, 7], [2, 1, 5, 6], [1, 0, 4, 5], [0, 3, 7, 4], [7, 6, 5, 4], [0, 1, 2, 3]])


def join(l):
    n, V, F = 0, [], []
    for v, f in l:
        V.append(v)
        F.append(np.asarray(f) + n)
        n += len(v)
    return np.concatenate(V).astype(f32), np.concatenate(F)


def ringed(h0, h1, r1, r0):
    """a square floor with a square hole"""
    return [box(-r1, r1, h0, h1, r0, r1), box(-r1, r1, h0, h1, -r1, -r0), box(-r1, -r0, h0, h1, -r0, r0), box(r0, r1, h0, h1, -r0, r0)]


def solid():
    deck = ringed(56.9, 57.7, 35.4, 14.5) + ringed(115.0, 115.8, 20.5, 7.0) + ringed(275.4, 276.1, 8.3, 1.2) + ringed(62.1, 62.4, 35.7, 32.2) + ringed(119.4, 119.65, 20.7, 18.0) + ringed(278.8, 279.05, 8.5, 1.0)
    deck += ringed(57.7, 58.9, 35.45, 35.2)                           # the band with the names
    stone, roof, glass = [], [], []
    for sx in (-1, 1):
        for sz in (-1, 1):
            c = outer(0) - 12.5
            for x, z in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
                X, Z = sx * (c + x * 10.6), sz * (c + z * 10.6)
                stone += [box(X - 3.6, X + 3.6, -.5, 2.2, Z - 3.6, Z + 3.6), box(X - 2.9, X + 2.9, 2.2, 3.6, Z - 2.9, Z + 2.9), box(X - 2.1, X + 2.1, 3.6, 5.2, Z - 2.1, Z + 2.1)]
            stone.append(box(sx * c - 13.5, sx * c + 13.5, -.5, .9, sz * c - 13.5, sz * c + 13.5))
    for m in range(4):                                               # four restaurants on the first floor
        for part, l in (('roof', roof), ('glass', glass)):
            if part == 'glass':
                b = [box(-11, 11, 58.0, 62.6, 20.6, 28.0)]
            else:
                V = np.array([(-12, 62.6, 19.6), (12, 62.6, 19.6), (12, 62.6, 29), (-12, 62.6, 29), (-8.5, 66.4, 24.3), (8.5, 66.4, 24.3)], float)
                b = [(V, np.array([[3, 2, 5, 4], [1, 0, 4, 5], [0, 3, 4, 4], [2, 1, 5, 5]])), box(-3.2, 3.2, 62.6, 69.0, 22.2, 26.4)]
            for v, f in b:
                x, z = v[:, 0].copy(), v[:, 2].copy()
                a = m * math.pi / 2
                v[:, 0], v[:, 2] = np.round(x * math.cos(a) + z * math.sin(a), 4), np.round(-x * math.sin(a) + z * math.cos(a), 4)
                l.append((v, f))
    glass += [box(-7.4, 7.4, 116.0, 119.2, -7.4, 7.4), box(-4.9, 4.9, 276.1, 278.8, -4.9, 4.9), box(-2.3, 2.3, 279.05, 281.6, -2.3, 2.3)]
    roof += [box(-4.0, 4.0, 281.6, 281.9, -4.0, 4.0)]
    return {'deck': join(deck), 'stone': join(stone), 'roof': join(roof), 'glass': join(glass)}


def lamps():
    P, S = [], []

    def add(p, s):
        P.append(np.atleast_2d(p))
        S.append(np.full(len(np.atleast_2d(p)), s))
    for m in SIDES:
        for h, half, n, s in ((58.9, 35.6, 40, .34), (62.6, 35.8, 40, .30), (116.9, 20.7, 22, .32), (119.8, 20.8, 22, .28), (277.2, 8.5, 9, .28), (279.2, 8.6, 9, .28), (53.2, 34.2, 32, .24)):
            add([face(m, a, h, half) for a in np.linspace(-half, half, n + 1)[:-1]], s)
        t = np.linspace(.10, math.pi - .10, 50)
        add([face(m, 38.0 * math.cos(a), 13.2 + 38.0 * math.sin(a), outer(13.2 + 38 * math.sin(a)) + .8) for a in t], .33)
        add([face(m, 33.4 * math.cos(a), 13.2 + 33.4 * math.sin(a), outer(13.2 + 33.4 * math.sin(a)) + .8) for a in t], .24)
    for sx in (-1, 1):                                               # along the edges, up to the top
        for sz in (-1, 1):
            hs = np.concatenate([np.arange(8, 53, 3.0), np.arange(65, 112, 3.0), np.arange(122, 272, 3.4)])
            o = outer(hs) + .5
            add(np.stack([sx * o, hs, sz * o], 1), .25)
    a = np.arange(12) / 12 * math.tau
    add(np.stack([1.9 * np.cos(a), 0 * a + 298, 1.9 * np.sin(a)], 1), .24)
    return np.concatenate(P).astype(f32), np.concatenate(S).astype(f32)


if __name__ == '__main__':
    print(sum(len(f) for _, f in iron()), 'faces of iron,', len(lamps()[0]), 'lamps')
