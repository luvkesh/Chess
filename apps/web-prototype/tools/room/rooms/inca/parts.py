"""What is sculpted for Machu Picchu.   Run with Blender's Python: parts.py OUT [names...]     (LOOK=folder: a quick look)
    llama     a white one with brown patches, dressed for a feast: halter, tassels, a woven cloth on its back. It stands on y = 0,
              looks to +z and turns its head a little; two high
    rest      a brown one that lies with its legs folded, one point five high
    cria      a young one, all curls, one point two high
    votive    a small llama of gold, as they were given to the mountains, one high
    vizcacha  the long-tailed cousin of the chinchilla that lives in the walls: it sits and dozes, one high
    tunki     the cock-of-the-rock, orange with a crest like a fan, its feet at y = 0, one high
    condor    his head and wings as the handle of a ritual knife: a gold ornament, one wide
Solids (../../sdf.py) thinned to some hundred triangles that keep the fine ones' normals (../../carve.py)."""
import math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..', '..'), HERE]
import carve
import sdf as S
from sdf import f32, smin, smax, egg, bar, ball, rope, rod, step, box
from carve import mirrored

STUFFS = ['granite', 'thatch', 'wool', 'brown', 'gold', 'silver', 'bronze', 'clay', 'cream', 'wood', 'cane', 'rope', 'black', 'maize', 'red', 'husk']      # as in ../inca.js
W = carve.Sheet(STUFFS)
TAU = 2 * math.pi


def spline(pts, n):
    P = np.asarray(pts, float)
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    t = np.linspace(0, len(P) - 1, n)
    i = np.minimum(t.astype(int), len(P) - 2)
    u = (t - i)[:, None]
    a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]
    return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3)


def way(pts, r, n=24):
    """a limb along a smooth line, r at its points"""
    k = np.linspace(0, len(r) - 1, n)
    return spline(pts, n), np.interp(k, np.arange(len(r)), r)


def pick(*pairs):
    """a colour for every corner: later ones cover the earlier; pairs of a weight and a colour"""
    out = None
    for w, c in pairs:
        c = np.asarray(c, f32)
        out = np.broadcast_to(c, (len(w), 3)).copy() if out is None else out * (1 - w[:, None]) + c * w[:, None]
    return out


def near(V, c, r):
    return np.exp(-(((V - np.asarray(c, f32)) / np.asarray(r, f32)) ** 2).sum(1))


GRID = np.random.default_rng(3).random((32, 32, 32)).astype(f32) * 2 - 1


def lumps(p, size):
    """soft noise in space, -1..1"""
    q = p / size
    i = np.floor(q).astype(int)
    f = q - i
    f = f * f * (3 - 2 * f)
    i &= 31
    j = (i + 1) & 31
    X, Y, Z = f[:, 0], f[:, 1], f[:, 2]
    g = lambda a, b, c: GRID[a, b, c]
    a = g(i[:, 0], i[:, 1], i[:, 2]) * (1 - X) + g(j[:, 0], i[:, 1], i[:, 2]) * X
    b = g(i[:, 0], j[:, 1], i[:, 2]) * (1 - X) + g(j[:, 0], j[:, 1], i[:, 2]) * X
    c = g(i[:, 0], i[:, 1], j[:, 2]) * (1 - X) + g(j[:, 0], i[:, 1], j[:, 2]) * X
    d = g(i[:, 0], j[:, 1], j[:, 2]) * (1 - X) + g(j[:, 0], j[:, 1], j[:, 2]) * X
    return ((a * (1 - Y) + b * Y) * (1 - Z) + (c * (1 - Y) + d * Y) * Z).astype(f32)


def mix_(a, b, t):
    return a + (np.asarray(b, f32) - a) * np.asarray(t, f32)[..., None]


def cast(fn, O, D, off=0.0, far=.7):
    """where rays from inside a solid come out of it, and `off` farther"""
    O, D = np.asarray(O, f32), np.asarray(D, f32)
    t = np.zeros(len(O), f32)
    a, b = t.copy(), np.full(len(O), far, f32)
    for k in np.arange(.004, far, .006):
        out = (b == far) & (fn(O + D * k) > 0)
        b = np.where(out, k, b)
        a = np.where(b == far, k, a)
    for _ in range(12):
        m = (a + b) / 2
        d = fn(O + D * m[:, None]) > 0
        a, b = np.where(d, a, m), np.where(d, m, b)
    return O + D * ((a + b) / 2 + off)[:, None]


def woven(P, uv, mat, tint, stuff=None, inside=None):
    """a cloth given by the places of its threads, P (m, n, 3); it faces away from `inside` (m, n, 3)"""
    m, n = P.shape[:2]
    du, dv = np.gradient(P, axis=0), np.gradient(P, axis=1)
    N = np.cross(du, dv)
    N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-9
    flip = ((N * (P - inside)).sum(-1).mean() < 0)
    N = -N if flip else N
    i = (np.arange(m - 1)[:, None] * n + np.arange(n - 1)[None]).reshape(-1)
    q = np.stack([i, i + n, i + n + 1, i + 1], 1)
    F = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    if flip:
        F = F[:, ::-1]
    V, N = P.reshape(-1, 3).astype(f32), N.reshape(-1, 3).astype(f32)
    t = np.broadcast_to(np.asarray(tint, f32), V.shape).copy() if not callable(tint) else tint(V, N).astype(f32)
    UV = W.lay(V, stuff, .5) if stuff else np.asarray(uv, f32).reshape(-1, 2)
    return dict(mat=mat, V=V, F=F.astype(np.int64), N=N, UV=UV, tint=t)


def ring(fn, c, n, r0, wide, off, count, steps=5, bulge=.6, up=(0, 1, 0)):
    """a band round a solid, in the plane through c that n is upright on: its places, and the way round"""
    n = np.asarray(n, float) / np.linalg.norm(n)
    u = np.cross(up if abs(n[1]) < .9 else (0, 0, 1), n)
    u /= np.linalg.norm(u)
    v = np.cross(n, u)
    a = np.linspace(0, TAU, count + 1)
    D = np.cos(a)[:, None] * u + np.sin(a)[:, None] * v
    rows = []
    for k in np.linspace(-1, 1, steps):
        O = np.broadcast_to(np.asarray(c) + n * k * wide / 2, D.shape)
        rows.append(cast(fn, O, D, off * (1 - bulge * abs(k) ** 3), r0))
    P = np.stack(rows)
    uv = np.stack(np.meshgrid(np.linspace(0, 1, steps), a / TAU, indexing='ij'), -1)
    return P, uv, np.broadcast_to(np.asarray(c), P.shape), a


# ---- llamas ----------------------------------------------------------------------------------------------------------------
class Beast:
    """poll: where the head joins the neck; yaw: how far the head is turned; neck: the way there and how thick; curl: how deep the fleece"""

    def __init__(self, neck, thick, yaw, curl=1.0, face=1.0, lying=False, legs=1.0):
        self.neck, self.yaw, self.curl, self.face, self.lying, self.legs = way(neck, thick, 28), yaw, curl, face, lying, legs
        self.poll = np.array(neck[-1], f32)

    def own(self, p):
        """places as the head sees them: its poll at (0, 0, 0)"""
        return S.turn(p, self.yaw, 1, self.poll) / self.face + (self.poll - self.poll / self.face) - self.poll

    def head(self, p):
        h = (S.turn(p, self.yaw, 1, self.poll) - self.poll) / self.face
        q = mirrored(h)
        d = egg(h, (0, .070, .045), (.078, .080, .110))
        d = smin(d, bar(h, (0, .056, .10), (0, .012, .262), .062, .046), .035)
        d = smin(d, egg(h, (0, .018, .275), (.048, .040, .040)), .018)
        d = smin(d, egg(h, (0, -.018, .215), (.034, .026, .080)), .02)
        d = smin(d, egg(q, (.052, .092, .092), (.026, .020, .036)), .02)                                    # brows
        d = smin(d, egg(h, (0, .142, .052), (.050, .036, .058)) - .012 * np.abs(lumps(h * f32([1, 1, .6]), .028)) + .004, .022)      # a tuft between its ears
        d = smax(d, -rope(q, [(0, -.004, .330), (.026, -.006, .305), (.043, .004, .245)], .0046), .006)     # its mouth, and the cleft lip
        d = smax(d, -bar(h, (0, -.004, .330), (0, .026, .325), .0050), .006)
        d = smax(d, -egg(q, (.018, .030, .317), (.0085, .0060, .010)), .006)
        d = smax(d, -egg(q, (.074, .066, .100), (.018, .017, .023)), .010)
        return d * self.face

    def ears(self, p):
        h = (S.turn(p, self.yaw, 1, self.poll) - self.poll) / self.face
        q = mirrored(h)
        d = rope(q, *way([(.046, .130, .005), (.078, .200, -.005), (.086, .270, .000), (.062, .335, .018)], [.022, .032, .026, .005], 14))
        d = smax(d, -rope(q, *way([(.050, .160, .034), (.082, .215, .030), (.088, .270, .028), (.070, .310, .032)], [.010, .020, .015, .003], 10)), .008)
        return d * self.face

    def body(self, p):
        q = mirrored(p)
        k = self.legs
        if self.lying:
            d = rope(p, *way([(0, .36, -.52), (0, .40, -.20), (0, .40, .15), (0, .42, .40)], [.250, .315, .320, .225]))
            d = smin(d, egg(q, (.17, .26, -.40), (.17, .27, .27)), .08)
            d = smin(d, egg(q, (.13, .27, .34), (.12, .24, .17)), .08)
            d = smin(d, rope(q, [(.20, .10, -.18), (.24, .065, -.42), (.22, .055, -.12)], [.085, .055, .040]), .05)
            d = smin(d, rope(q, [(.13, .14, .40), (.135, .060, .60), (.125, .052, .36)], [.080, .056, .040]), .05)
        else:
            d = rope(p, *way([(0, .96, -.44), (0, 1.00, -.16), (0, 1.00, .16), (0, 1.02, .38)], [.215, .262, .272, .205]))
            d = smin(d, egg(q, (.115, .84 * k + .02, .30), (.115, .26, .15)), .07)
            d = smin(d, egg(q, (.125, .86 * k + .02, -.36), (.120, .27, .185)), .07)
        d = smin(d, rope(p, *self.neck), .10)
        t = [(0, .60, -.70), (0, .50, -.82), (0, .30, -.80)] if self.lying else [(0, 1.12, -.58), (0, 1.09, -.71), (0, .90, -.735)]
        d = smin(d, rope(p, *way(t, [.060, .080, .030], 10)), .04)
        # curls: big locks and small ones, hanging
        s = p * f32([1, .62, 1])
        c = .020 * np.abs(lumps(s + 3, .105)) + .011 * np.abs(lumps(s + 9, .052)) + .006 * lumps(s, .030)
        return d - c * self.curl + .008

    def shanks(self, p):
        q = mirrored(p)
        if self.lying:
            return np.full(len(p), 1.0, f32)
        d = rope(q, *way([(.125, .74, .30), (.120, .47, .320), (.118, .25, .300), (.118, .045, .315)], [.085, .056, .036, .034], 16))
        d = smin(d, egg(q, (.119, .45, .328), (.046, .062, .046)), .03)
        d = np.minimum(d, smin(rope(q, *way([(.135, .72, -.37), (.130, .50, -.475), (.125, .27, -.435), (.125, .045, -.410)], [.110, .054, .036, .034], 16)), egg(q, (.130, .50, -.490), (.040, .065, .042)), .03))
        for z in (.340, -.385):
            for x in (-.021, .021):
                d = smin(d, egg(q, (.120 + x, .026, z), (.023, .032, .050)), .014)
        return d

    def whole(self, p):
        d = smin(self.body(p), self.head(p), .045 * self.face)
        d = smin(d, self.ears(p), .012)
        return smax(smin(d, self.shanks(p), .035), -p[:, 1] + .001, .006)

    def coat(self, base, patch, face, where=None):
        def fn(V, N):
            h = (S.turn(V, self.yaw, 1, self.poll) - self.poll) / self.face
            x, y, z = np.abs(h[:, 0]), h[:, 1], h[:, 2]
            on = step(-.10, .02, z + .5 * y) * step(-.09, -.02, y) * step(.36, .30, y)
            n = lumps(V * f32([1, 1, 1]) + (where or 0), .34) + .5 * lumps(V + 5, .15)
            deep = .80 + .24 * step(-.6, .7, N[:, 1]) + .10 * lumps(V, .055)
            c = pick((np.ones(len(V)), base), (step(.10, .30, n) * step(.45, .60, V[:, 1]), patch), (on, base), (on * step(.12, .20, z), face), (np.clip(on * near(h, (0, .034, .322), (.040, .026, .030)) * 1.5, 0, 1), (.16, .12, .11)), (np.clip(on * near(h, (0, -.004, .312), (.05, .006, .05)) * 1.3, 0, 1) * .8, (.14, .10, .09)))
            ear = step(.165, .20, y) * step(.02, .034, z) * step(.03, .05, x)
            c = pick((np.ones(len(V)), (0, 0, 0)), (np.ones(len(V)), (0, 0, 0))) + c
            c = c * (1 - .45 * ear)[:, None] + f32((.45, .26, .22)) * (.45 * ear)[:, None]
            socket = np.clip(near(np.stack([x, y, z], 1), (.078, .066, .100), (.016, .015, .022)) * 1.5, 0, 1)
            c = c * (1 - .8 * socket)[:, None]
            if not self.lying:
                shin = step(.40, .22, V[:, 1])
                c = c * (1 - shin)[:, None] + (np.asarray(base, f32) * .82) * shin[:, None]
                hoof = step(.045, .015, V[:, 1])
                c = c * (1 - hoof)[:, None] + f32((.10, .08, .07)) * hoof[:, None]
            return c * deep[:, None]
        return fn

    def eyes(self, p):
        h = (S.turn(p, self.yaw, 1, self.poll) - self.poll) / self.face
        return egg(mirrored(h), (.066, .066, .101), (.0165, .0175, .0215)) * self.face

    def tack(self, tint=(1, 1, 1)):
        """a halter of red cord: round the nose, behind the cheeks, a strap from one to the other; a tassel by each ear"""
        world = lambda h: S.turn(np.asarray(h, f32) * self.face + self.poll, -self.yaw, 1, self.poll)
        fn = lambda h: smin(self.head(world(h)) / self.face, rope(h, [(0, -.02, -.02), (0, -.20, -.06)], [.088, .105]), .05)
        out = []
        for c, n, w in (((0, .032, .178), (0, .22, .975), .022), ((0, .045, .028), (0, .62, .78), .022)):
            P, uv, mid, _ = ring(fn, c, n, .22, w, .008, 18, 3)
            out.append(woven(world(P.reshape(-1, 3)).reshape(P.shape), uv, 'things', tint, 'red', world(mid.reshape(-1, 3)).reshape(P.shape)))
        for q in (-1, 1):
            t = np.linspace(0, 1, 7)
            z, y = .030 + (.176 - .030) * t, .020 + .010 * t
            O = np.stack([np.zeros(7), y, z], 1)
            rows = [cast(fn, O + f32([0, k, 0]), np.broadcast_to(f32([q, 0, 0]), O.shape), .007) for k in (-.010, 0, .010)]
            P = np.stack(rows)
            out.append(woven(world(P.reshape(-1, 3)).reshape(P.shape), np.zeros(P.shape[:2] + (2,)), 'things', tint, 'red', world(np.broadcast_to(O, P.shape).reshape(-1, 3)).reshape(P.shape)))

        def knots(p):
            h = (S.turn(p, self.yaw, 1, self.poll) - self.poll) / self.face
            q = mirrored(h)
            d = rope(q, [(.090, .118, -.012), (.104, .078, -.012), (.108, -.020, -.006)], [.008, .013, .021]) + .003 * np.cos(np.arctan2(q[:, 0] - .106, q[:, 2] + .009) * 8)
            return np.minimum(d, ball(q, (.092, .112, -.012), .0145)) * self.face
        lo = np.minimum(world([(-.16, -.05, -.10)]), world([(.16, -.05, .10)]))[0] - .10
        out.append(W.solid(knots, lo, lo + f32([.52, .36, .42]), .0072, 300, 'red', lambda V, N: np.asarray(tint, f32) * pick((np.ones(len(V)), (1, 1, 1)), (step(.090, .100, ((S.turn(V, self.yaw, 1, self.poll) - self.poll) / self.face)[:, 1]), (1.9, 3.6, .5))), .4))
        return out

    def necklace(self, at, tint=(1, 1, 1), size=1.0):
        """a woven collar with tufts of wool that hang from it, a bell of gold between them"""
        P0, R0 = self.neck
        i = int(np.argmin(np.abs(P0[:, 1] - at)))
        c, n = P0[i], (P0[i + 1] - P0[i - 1])
        n = n / np.linalg.norm(n) + f32([0, .10, .55])
        P, uv, mid, a = ring(self.body, c, n, .42, .060 * size, .016, 26, 5)
        g = [woven(P, uv, 'things', tint, 'red', mid)]
        low = P[0]
        front = [k for k in range(len(a) - 1) if low[k, 2] > c[2] + .02][::2]

        def tufts(p):
            d = np.full(len(p), 9, f32)
            for j, k in enumerate(front):
                q = low[k] + f32([0, -.012, .012])
                d = np.minimum(d, smin(ball(p, q, .017), rope(p, [q + f32([0, -.018, .004]), q + f32([0, -.082, .016])], [.013, .027]) + .003 * np.cos(np.arctan2(p[:, 0] - q[0], p[:, 2] - q[2]) * 8), .006))
            return d
        L = low[front]
        g.append(W.solid(tufts, L.min(0) - [.05, .13, .05], L.max(0) + [.05, .04, .06], .0085, 90 * len(front), 'red', lambda V, N: pick((np.ones(len(V)), tint), (step(.2, -.2, np.sin(V[:, 0] * 60)), (1.8, 3.4, .5))), .4))
        return g


WHITE, FAWN, CHEST, DARK = (1.02, .97, .88), (.42, .24, .13), (.40, .205, .10), (.20, .12, .08)
feast = Beast([(0, 1.06, .36), (0, 1.24, .50), (.01, 1.44, .575), (.015, 1.62, .60), (.02, 1.70, .605)], [.205, .165, .128, .100, .088], .62)


def blanket(fn, length, z0, z1, low, y=.98, k=1.0):
    """a length of cloth over its back, hanging down both sides"""
    m, n = (9, 21) if k == 1 else (6, 15)
    z, a = np.linspace(z0, z1, m), np.linspace(-1, 1, n)
    A = np.sign(a) * np.abs(a) ** .9 * 2.12
    Z, T = np.meshgrid(z, A, indexing='ij')
    O = np.stack([np.zeros_like(Z), np.full_like(Z, y), Z], -1)
    D = np.stack([np.sin(T), np.cos(T), np.zeros_like(T)], -1)
    P = cast(fn, O.reshape(-1, 3), D.reshape(-1, 3), .024 * k).reshape(m, n, 3)
    # below the widest place it hangs straight down
    for s_ in (range(n // 2, n), range(n // 2, -1, -1)):
        w = np.zeros(m)
        for j in s_:
            w = np.maximum(w, np.abs(P[:, j, 0]))
            P[:, j, 0] = np.sign(A[j]) * w if A[j] else P[:, j, 0]
    P[..., 1] = np.maximum(P[..., 1], low + .012 * k * np.sin(Z * 21 / k))
    P[..., 0] += .010 * k * np.sin(Z * 24 / k + 1) * np.abs(a)[None] ** 2 * np.sign(a)[None]
    rim = P.copy()
    P = np.concatenate([rim[:1] - f32([0, .035, -.012]) * k, P, rim[-1:] - f32([0, .035, .012]) * k])
    u, v = np.linspace(0, 1, m + 2), np.linspace(0, 1, n)
    uv = np.stack(np.meshgrid((length + .02 + .96 * u) / 8, .06 + .88 * v, indexing='ij'), -1)
    mid = np.concatenate([O[:1], O, O[-1:]])
    return woven(P, uv, 'cloth', (1, 1, 1), None, mid)


def llama():
    b = feast
    return [W.solid(b.whole, (-.34, -.01, -.86), (.42, 2.10, 1.0), .0145, 4300, 'wool', b.coat(WHITE, FAWN, (.62, .47, .34), 4), .9), W.solid(b.eyes, (-.30, 1.70, .50), (.30, 1.84, .86), .0045, 120, 'black', (1.0, .9, .85), .3),
            *b.tack(), *b.necklace(1.36), blanket(b.body, 0, -.36, .24, .74)]


def rest():
    b = Beast([(0, .50, .36), (0, .72, .52), (-.01, .93, .575), (-.02, 1.10, .585), (-.02, 1.17, .59)], [.200, .160, .124, .098, .087], -.50, lying=True)
    return [W.solid(b.whole, (-.46, -.01, -.98), (.46, 1.58, 1.0), .0145, 3000, 'brown', b.coat((1.02, .92, .82), (1.35, 1.25, 1.10), (.40, .32, .30), 11), .9), W.solid(b.eyes, (-.30, 1.17, .50), (.30, 1.30, .86), .0045, 100, 'black', (1.0, .9, .85), .3),
            *b.tack((.45, .9, 3.2)), *b.necklace(.84, (.45, .9, 3.2))]


def cria():
    b = Beast([(0, 1.02, .34), (0, 1.17, .43), (.01, 1.30, .475), (.02, 1.41, .49), (.02, 1.47, .495)], [.185, .140, .110, .094, .086], .35, 1.25, .98)
    small = lambda f: (lambda p: f(p / .62 * f32([1.12, 1, 1.18])) * .56)
    g = [W.solid(small(b.whole), (-.24, -.005, -.50), (.26, 1.17, .56), .0088, 2100, 'wool', None, .6), W.solid(small(b.eyes), (-.18, .90, .22), (.18, 1.02, .50), .0030, 90, 'black', (1.0, .9, .85), .3)]
    c = b.coat((.95, .80, .62), (.98, .95, .90), (.42, .28, .19), 2)
    g[0]['tint'] = c(g[0]['V'] / .62 * f32([1.12, 1, 1.18]), g[0]['N']).astype(f32)
    return g


def votive():
    """of beaten gold: straight legs, a fleece in tiers of locks, a blanket of cinnabar and lapis"""
    def f(p):
        q = mirrored(p)
        d = box(p, (0, .52, -.02), (.105, .135, .30), .085)
        d = smin(d, rope(p, *way([(0, .60, .20), (0, .74, .27), (0, .87, .285)], [.090, .066, .056], 12)), .04)
        d = smin(d, egg(p, (0, .905, .325), (.052, .050, .075)), .02)
        d = smin(d, bar(p, (0, .895, .36), (0, .872, .455), .036, .027), .015)
        d = smin(d, rope(q, [(.030, .945, .285), (.044, 1.0, .28)], [.016, .006]), .01)
        for z in (.20, -.24):
            d = smin(d, bar(q, (.062, .42, z), (.062, .02, z), .036, .026), .02)
            d = smin(d, egg(q, (.062, .018, z + .016), (.030, .020, .042)), .01)
        d = smin(d, rope(p, [(0, .60, -.31), (0, .50, -.355)], [.026, .018]), .015)
        lock = np.abs(np.sin(p[:, 2] * 46)) * np.abs(np.sin(p[:, 1] * 31 + 1.4)) ** .5 * step(.36, .40, p[:, 1]) * step(.68, .64, p[:, 1]) * step(.215, .19, np.abs(p[:, 2] + .02) - .06)
        return smax(d - .010 * lock, -p[:, 1], .004)
    return [W.solid(f, (-.13, -.005, -.40), (.13, 1.02, .50), .0092, 1300, 'gold', (.98, .82, .60), .5), blanket(f, 0, -.16, .10, .50, .57, .4),
            W.solid(lambda p: egg(mirrored(p), (.046, .915, .365), (.0085, .0085, .010)), (-.07, .89, .34), (.07, .94, .39), .0032, 60, 'black', (1, 1, 1), .2)]


# ---- who lives in the walls and in the trees ------------------------------------------------------------------------------------
def vizcacha():
    def f(p):
        q = mirrored(p)
        d = egg(p, (0, .30, -.06), (.235, .295, .290))
        d = smin(d, egg(p, (0, .36, .10), (.185, .245, .185)), .08)
        d = smin(d, egg(p, (0, .640, .185), (.138, .130, .165)), .07)
        d = smin(d, egg(p, (0, .600, .300), (.078, .066, .080)), .04)
        d = smin(d, egg(q, (.105, .595, .215), (.060, .058, .070)), .03)
        ear = rope(q, *way([(.070, .735, .125), (.105, .860, .085), (.115, .985, .070)], [.034, .052, .016], 12))
        ear = smax(ear, -rope(q, *way([(.080, .765, .165), (.112, .870, .130), (.118, .955, .108)], [.012, .032, .008], 10)), .012)
        d = smin(d, ear, .02)
        d = smin(d, egg(q, (.155, .115, .10), (.090, .110, .165)), .05)
        d = smin(d, egg(q, (.115, .035, .235), (.050, .036, .105)), .03)
        d = smin(d, rope(q, [(.085, .33, .245), (.055, .235, .325), (.045, .215, .345)], [.050, .034, .026]), .03)
        d = d - .010 * np.abs(lumps(p, .050)) - .006 * lumps(p + 4, .026)
        d = smax(d, -rope(q, [(.110, .668, .270), (.092, .655, .306), (.066, .660, .325)], .0062), .005)              # eyes nearly shut
        return smax(d, -p[:, 1] + .001, .008)
    tail = lambda p: rope(p, *way([(0, .10, -.30), (.05, .07, -.50), (.17, .09, -.66), (.27, .20, -.68), (.26, .29, -.60)], [.050, .055, .066, .062, .020], 22)) - .012 * np.abs(lumps(p, .045))
    c = lambda V, N: pick((np.ones(len(V)), (.50, .43, .35)), (step(.45, .25, V[:, 1]) * step(.0, .2, V[:, 2]), (.86, .74, .52)), (near(V * f32([1, 1, 1]), (0, .60, .37), (.05, .05, .05)), (.86, .78, .66)), (near(V, (0, .625, .385), (.022, .016, .02)), (.12, .09, .08)), (step(.84, .92, V[:, 1]), (.34, .29, .25)), (near(np.abs(V), (.092, .660, .295), (.030, .016, .03)), (.10, .08, .07))) * (.86 + .22 * step(-.5, .6, N[:, 1]) + .16 * lumps(V, .04))[:, None]
    return [W.solid(f, (-.28, -.005, -.38), (.28, 1.02, .42), .0125, 1700, 'wool', c, .6), W.solid(tail, (-.10, -.01, -.80), (.38, .36, -.24), .013, 420, 'brown', (.72, .62, .55), .5)]


TILT = -.62


def tunki():
    def f(p):
        q = mirrored(p)
        d = rope(p, *way([(0, .30, -.17), (0, .40, -.03), (0, .56, .07), (0, .70, .10)], [.090, .150, .150, .105], 16))
        d = smin(d, egg(p, (0, .770, .105), (.092, .098, .110)), .05)
        d = smin(d, bar(p, (0, .32, -.20), (0, .10, -.42), .075, .055), .04)
        w = egg(S.turn(q, TILT, 0, (.12, .40, -.10)), (.118, .40, -.10), (.046, .098, .225))
        d = smin(d, w, .012)
        # the crest: a half disc that hides the beak
        c = smax(np.hypot(p[:, 1] - .845, p[:, 2] - .150) - .150, np.abs(p[:, 0]) - .030 + .06 * np.clip(np.hypot(p[:, 1] - .845, p[:, 2] - .150), 0, 1), .014)
        return smin(d, c, .02)
    c = lambda V, N: pick((np.ones(len(V)), (1.12, .215, .025)), (step(.118, .132, np.abs(V[:, 0])) * step(.02, -.06, V[:, 2]) * step(.54, .50, V[:, 1]), (.035, .032, .035)), (step(.30, .22, V[:, 1]) * step(-.10, -.18, V[:, 2]), (.045, .04, .042)), (near(V, (.140, .40, -.09), (.06, .045, .07)) + near(V, (-.140, .40, -.09), (.06, .045, .07)), (.60, .57, .52)))
    legs = lambda p: np.minimum(rope(mirrored(p), [(.055, .28, .0), (.055, .03, .03)], [.020, .014]), np.minimum.reduce([bar(mirrored(p), (.055, .018, .02), (.055 + math.sin(a) * .07, .010, .02 + math.cos(a) * .09), .012, .006) for a in (-.5, 0, .5, 3.1)]))
    eye = lambda p: egg(mirrored(p), (.084, .775, .150), (.012, .014, .014))
    return [W.solid(f, (-.19, .02, -.50), (.19, 1.02, .34), .0115, 1000, 'cream', c, .4), W.solid(legs, (-.13, -.005, -.10), (.13, .30, .14), .0075, 170, 'cane', (1.0, .62, .25), .3), W.solid(eye, (-.11, .75, .12), (.11, .80, .18), .0040, 60, 'maize', (1.2, .9, .4), .2)]


# ---- the stone the sun is tied to ----------------------------------------------------------------------------------------------------
def intihuatana():
    """the carved rock on the city's highest place: steps cut from the living stone, an upright that leans north. In metres"""
    def slab(p, c, h, a=0., r=.03, lean=0.):
        q = p - f32(c)
        q = S.turn(q, a, 1)
        if lean:
            q = S.turn(q, lean, 0)
        return S.box(q, (0, 0, 0), h, r)

    def f(p):
        w = p + .035 * np.stack([lumps(p * 1.3, .55), lumps(p * 1.3 + 7, .55), lumps(p * 1.3 + 13, .55)], 1)
        d = slab(w, (0, .16, 0), (1.42, .24, .98), .06, .07)
        d = smin(d, slab(w, (-.10, .42, .05), (1.10, .20, .74), .10, .05), .03)
        d = smin(d, slab(w, (.22, .66, -.08), (.66, .20, .52), .04, .04), .03)
        d = smin(d, slab(w, (-.62, .62, .12), (.34, .14, .42), .22, .04), .03)
        k = np.clip((p[:, 1] - .8) / 1.0, 0, 1)[:, None]
        q = (p - f32([.24, 0, -.10])) / (1 - .26 * k * f32([1, 0, 1])) + f32([.24, 0, -.10])
        d = smin(d, slab(q, (.24, 1.20, -.10), (.245, .66, .215), .10, .035, .05), .035)
        d = smax(d, -slab(w, (.92, .74, .34), (.30, .16, .30), .3, .02), .02)                                # a seat cut away
        d = smax(d, (p[:, 0] * .72 + p[:, 1] * .20 - p[:, 2] * .66) - 1.36, .04)
        return smax(d + .007 * lumps(p, .07) + .004 * lumps(p + 3, .03), -p[:, 1] - .05, .01)
    tone = lambda V, N: (f32([1.04, 1.0, .92])[None] * (.90 + .16 * step(-.6, .7, lumps(V, .30)))[:, None]) * mix_(np.ones((len(V), 3), f32), f32([.62, .66, .42]), .55 * step(.5, 1.3, lumps(V + 5, .16) - .3 * N[:, 1]))
    return [W.solid(f, (-1.6, -.06, -1.2), (1.6, 1.95, 1.2), .032, 1900, 'granite', tone, 2.2)]


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    for name in sys.argv[2:] or ('llama', 'rest', 'cria', 'votive', 'vizcacha', 'tunki', 'intihuatana'):
        gs = globals()[name]()
        W.save(f'{sys.argv[1]}/{name}.part', gs, False)
        print(name, sum(len(g['F']) for g in gs), 'triangles', flush=True)
        if os.environ.get('LOOK'):
            for i, e in enumerate([(.75, .20, .75), (-1, .10, .25)]):
                carve.lit(gs, f"{os.environ['LOOK']}/{name}{i}.png", (560, 560), e, {})
