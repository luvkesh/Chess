"""The Winged Victory of the Marble Hall, after the one from Samothrace: she lands on a ship's prow, the sea wind in her dress.
    /opt/bv/bin/python rooms/marble/nike.py OUT WORK [dress,wings,prow,pack]
Her dress is a real cloth: hung on her body, tied under the breast and blown for two seconds by a head wind (Blender's cloth).
    WORK/dress.npz    what the wind left of it (slow, some minutes; made once)
    OUT/nike.part     body, dress and wings in marble; her feet at y = 0, 1 unit = 1 unit of the room, facing +z
    OUT/prow.part     the ship's prow she stands on, in grey marble; its deck at y = 0
In here lengths are metres of a woman 1.72 m tall, x to her left, y up, z ahead."""
import math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..', '..')]
import carve
import parts as P
import sdf as S
from sdf import f32, smin, smax, step

OUT, WORK = sys.argv[1], sys.argv[2]
SIZE = 5.1                                                    # room units to a metre of hers


# ---- her body: the right leg ahead, the left behind, the breast lifted into the wind ------------------------
def leg(p, hip, knee, ankle, toe, k=1.0):
    d = S.bar(p, hip, knee, .098 * k, .064 * k)
    a = np.asarray(knee, f32) * .72 + np.asarray(ankle, f32) * .28
    d = smin(d, S.bar(p, knee, ankle, .058 * k, .036 * k), .03)
    d = smin(d, S.ball(p, a + np.array([0, 0, -.022], f32), .052 * k), .04)
    d = smin(d, S.ball(p, np.asarray(knee, f32) + np.array([0, 0, .012], f32), .056 * k), .03)
    heel = np.asarray(ankle, f32) + np.array([0, -.055, -.03], f32)
    d = smin(d, S.bar(p, heel, ankle, .032, .034), .03)
    return smin(d, S.bar(p, np.asarray(ankle, f32) + np.array([0, -.045, .02], f32), toe, .036, .024), .03)


def body(p):
    q = carve.mirrored(p)
    d = S.egg(p, (0, .955, .0), (.168, .125, .118))
    d = smin(d, S.egg(q, (.078, .905, -.070), (.092, .100, .085)), .05)
    d = smin(d, S.egg(p, (0, 1.105, .030), (.122, .150, .092)), .07)
    d = smin(d, S.egg(p, (0, 1.255, .045), (.150, .150, .108)), .07)
    d = smin(d, S.egg(p, (0, 1.015, .070), (.095, .100, .050)), .05)
    d = smin(d, S.egg(q, (.074, 1.278, .128), (.066, .064, .062)), .025)
    d = smin(d, S.bar(q, (0, 1.385, .030), (.155, 1.395, .015), .062, .052), .05)
    d = smin(d, S.bar(p, (0, 1.38, .035), (.004, 1.60, .080), .060, .050), .035)
    d = smin(d, S.bar(p, (-.165, 1.392, .012), (-.262, 1.268, -.060), .053, .043), .03)
    d = smin(d, S.bar(p, (.165, 1.395, .012), (.262, 1.330, -.070), .053, .045), .03)
    r = leg(p, (-.090, .905, .010), (-.112, .545, .235), (-.104, .110, .185), (-.112, .030, .355))
    l = leg(p, (.090, .905, -.005), (.128, .515, -.080), (.140, .150, -.400), (.148, .030, -.285))
    return smin(smin(d, r, .045), l, .045)


def necked(p):
    """the marble as it was found: the head gone at the neck, the arms at the shoulders, broken a little rough"""
    d = body(p)
    rough = .006 * np.sin(p[:, 0] * 95 + 2 * np.sin(p[:, 2] * 60)) + .005 * np.sin(p[:, 2] * 130 + p[:, 0] * 40)
    d = smax(d, (p[:, 1] - 1.512) + .35 * p[:, 0] + rough, .006)
    n = np.array([-.62, -.80, -.50], f32) / 1.12
    d = smax(d, (p - np.array([-.232, 1.306, -.032], f32)) @ n + rough, .006)
    n = np.array([.80, -.50, -.60], f32) / 1.12
    return smax(d, (p - np.array([.226, 1.352, -.040], f32)) @ n + rough, .006)


# ---- her dress ---------------------------------------------------------------------------------------------
B = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)       # to Blender's axes, and back
A = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
NU, NV, TIE = 208, 112, 1.168                                  # corners round the skirt, down it, and how high the belt ties


def tube():
    """the skirt before the wind: a wide tube in pleats, drawn together at the belt"""
    t = np.arange(NU) / NU * math.tau
    P0, pin = [], []
    for j in range(NV):
        k = j / (NV - 1)
        w = step(0, .12, k)
        rx, rz, cz = .150 + .37 * k ** .8, .122 + .42 * k ** .8, .030 - .10 * k
        a = (.005 + .042 * w * (1 - .35 * k)) * np.sin(t * 24 + 1.2 * np.sin(t * 3 + 1) + .8 * math.sin(k * 3))
        x, z = np.sin(t) * (rx + a), np.cos(t) * (rz + a) + cz
        P0.append(np.stack([x, np.full(NU, TIE - 1.22 * k ** .97), z], 1))
        pin.append(np.full(NU, 1.0 if j <= 1 else .0))
    P0, pin = np.concatenate(P0), np.concatenate(pin)
    i, j = np.meshgrid(np.arange(NU), np.arange(NV - 1))
    a, b = (j * NU + i).ravel(), (j * NU + (i + 1) % NU).ravel()
    return P0.astype(f32), np.stack([a, a + NU, b + NU, b], 1), pin


def onto(fn, V, gap, n=12):
    """corners inside a body, or too near it, are moved out of it"""
    V = V.copy()
    for _ in range(n):
        d = fn(V.astype(f32)) - gap
        V = V + S.normals(fn, V.astype(f32), .004) * np.maximum(-d, 0)[:, None]
    return V


def snug(V, rows, gap):
    """the belt draws the cloth in until it lies on her"""
    V = V.copy()
    s = np.concatenate([np.arange(r * NU, (r + 1) * NU) for r in rows])
    for _ in range(14):
        d = body(V[s].astype(f32)) - gap
        V[s] = V[s] - S.normals(body, V[s].astype(f32), .004) * d[:, None] * .8
    return V


def dress(frames=50):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    v, f, _ = S.mesh(body, (-.40, -.02, -.60), (.40, 1.66, .50), .016)
    v, f = P.lighter(v, f, 9000)
    def obj(name, V, F):
        me = bpy.data.meshes.new(name)
        me.from_pydata(B(V).tolist(), [], np.asarray(F).tolist())
        me.update()
        o = bpy.data.objects.new(name, me)
        sc.collection.objects.link(o)
        return o
    b = obj('body', v, f)
    b.modifiers.new('c', 'COLLISION')
    b.collision.thickness_outer, b.collision.thickness_inner, b.collision.cloth_friction = .006, .02, 14
    V, F, pin = tube()
    V = snug(onto(body, V, .012), [0, 1], .012)
    c = obj('dress', V, F)
    g = c.vertex_groups.new(name='pin')
    g.add(np.nonzero(pin > .5)[0].tolist(), 1.0, 'REPLACE')
    m = c.modifiers.new('cloth', 'CLOTH')
    s, k = m.settings, m.collision_settings
    s.quality, s.mass, s.air_damping = 7, .20, 1.0
    s.tension_stiffness = s.compression_stiffness = 14
    s.shear_stiffness, s.bending_stiffness = 4, .9
    s.tension_damping = s.compression_damping = 4
    s.shear_damping, s.bending_damping = 3, 1.0
    s.vertex_group_mass = 'pin'
    k.use_collision, k.collision_quality, k.distance_min = True, 2, .007
    k.use_self_collision, k.self_distance_min, k.self_friction = True, .007, 3
    def wind(at, aim, power, noise, seed):
        bpy.ops.object.effector_add(type='WIND', location=B(np.array([at], f32))[0].tolist())
        e = bpy.context.object
        from mathutils import Vector
        e.rotation_euler = Vector(B(np.array([aim], f32))[0]).to_track_quat('Z', 'Y').to_euler()
        e.field.strength, e.field.noise, e.field.seed, e.field.flow = power, noise, seed, .4
    wind((0, .9, 3), (.20, -.04, -1), float(os.environ.get('WIND', 1.0e5)), .10, 3)                    # (the cloth's mass is one corner's, so the wind's strength is no real one either)
    sc.frame_start, sc.frame_end = 1, frames
    m.point_cache.frame_start, m.point_cache.frame_end = 1, frames
    import time
    t0 = time.time()
    for i in range(1, frames + 1):
        sc.frame_set(i)
        if i % 5 == 0:
            e = c.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
            q = np.empty(len(e.vertices) * 3, f32)
            e.vertices.foreach_get('co', q)
            q = A(q.reshape(-1, 3))
            print(f'frame {i}: {time.time() - t0:.0f} s, reaches back to {q[:, 2].min():.2f}, down to {q[:, 1].min():.2f}', flush=True)
            np.savez(f'{WORK}/dress.npz', V=q, F=F)


# ---- her wings: every feather by itself, the long ones fanned from the body to the tip ------------------------
def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


ARM = np.array([[-.02, -.06], [.10, .06], [.24, .19], [.42, .36], [.60, .47], [.78, .52], [.92, .53]])      # the upper edge, in the wing's own plane


def along(P0, t):
    """a smooth way through points, t from 0 to 1"""
    n = len(P0) - 1
    k = min(n - 1e-6, max(0.0, t * n))
    i = int(k)
    u = k - i
    q = lambda j: P0[max(0, min(n, j))]
    a, b, c, d = q(i - 1), q(i), q(i + 1), q(i + 2)
    return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)


class Wing:
    """side: 1 her left. Its plane rises outward and back; it is hollow to the front and its tips bend away"""
    def __init__(self, side, lift=0.0):
        self.s = side
        self.o = np.array([.085, 1.335, -.085])
        self.u = unit([.80, .40 + lift, -.44])
        w = np.array([.10, -.62, -.52])                       # down to the trailing edge
        w = unit(w - self.u * (w @ self.u))
        self.v = -w
        self.n = unit(np.cross(self.u, self.v))
        if self.n[2] < 0:
            self.n = -self.n

    def at(self, uv, d):
        uv, d = np.asarray(uv, float), np.asarray(d, float)
        r2 = (uv ** 2).sum(-1)
        q = self.o + uv[..., :1] * self.u + uv[..., 1:2] * self.v + (d + .16 * np.exp(-((uv[..., 0] - .45) / .5) ** 2) * -0.0 - .15 * r2)[..., None] * self.n
        return q * np.array([self.s, 1, 1])


def feather(W, at, a, long, wide, d0, d1, ns, bend=.10, tip=.30, twist=.16):
    """from `at` in the wing's plane in the direction a (0: along the wing); d0, d1: how far before the plane it lies at root and tip.
    Its front is two halves that meet in a quill, its back one"""
    t = np.linspace(0, 1, ns + 1)
    dirv = np.stack([np.cos(a + bend * (t - .3) * 1.0), np.sin(a + bend * (t - .3) * 1.0)], 1)
    c = np.asarray(at) + np.concatenate([[[0, 0]], np.cumsum((dirv[1:] + dirv[:-1]) / 2 * (long / ns), 0)])
    side = np.stack([-dirv[:, 1], dirv[:, 0]], 1)
    w = wide * np.where(t < 1 - tip, .55 + .45 * np.minimum(1, t / .35) ** .7, np.sqrt(np.clip(1 - ((t - 1 + tip) / tip) ** 2, 0, 1)))
    w[-1] = wide * .10
    d = d0 + (d1 - d0) * t
    V, N = [], []
    e = .30
    for x, h in ((-1, 0.0), (0, 1.0), (1, 0.0)):
        V.append(W.at(c + side * (x * w)[:, None], d + h * wide * .20 * np.minimum(1, w / wide * 1.4) + x * twist * w))
    f = np.stack(V, 1)                                        # rows, 3, xyz
    V = f.reshape(-1, 3)
    F = []
    for i in range(ns):
        for j in range(2):
            p, q = i * 3 + j, i * 3 + j + 1
            F += [(p, q, q + 3), (p, q + 3, p + 3)]
    F = np.array(F)
    n = W.n * np.array([W.s, 1, 1])
    g = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    if (g.sum(0) @ n) < 0:
        F = F[:, ::-1]
    # soft over the quill, round at the sides
    s3 = unit(f[:, 2] - f[:, 0])
    N = np.concatenate([unit(n - .75 * s3)[:, None], np.broadcast_to(n, (ns + 1, 1, 3)), unit(n + .75 * s3)[:, None]], 1).reshape(-1, 3)
    k = len(V)
    B0 = np.concatenate([f[:, 0], f[:, 2]]) - n * wide * .07
    G = []
    for i in range(ns):
        p, q = i, i + ns + 1
        G += [(p, q, q + 1), (p, q + 1, p + 1)]
    G = np.array(G)
    g = np.cross(B0[G[:, 1]] - B0[G[:, 0]], B0[G[:, 2]] - B0[G[:, 0]])
    if (g.sum(0) @ n) > 0:
        G = G[:, ::-1]
    return np.concatenate([V, B0]), np.concatenate([F, G + k]), np.concatenate([N, np.broadcast_to(-n, (len(B0), 3))])


def wings():
    ms = []
    for s in (-1, 1):
        W = Wing(s, .05 if s > 0 else .0)
        r = np.random.default_rng(5 + s)
        arm = lambda t: along(ARM, t)
        j = lambda k: 1 + r.uniform(-k, k)
        # flight feathers: at t of the arm, direction, length
        n = 25
        for i in range(n):
            t = i / (n - 1)
            a = math.radians(np.interp(t, [0, .25, .55, .8, 1], [-88, -74, -48, -14, 16]))
            L = np.interp(t, [0, .2, .5, .75, .92, 1], [.44, .54, .66, .92, 1.02, .94]) * j(.02)
            p = arm(.10 + .90 * t) - np.array([-math.sin(a), math.cos(a)]) * .0
            ms.append(feather(W, p, a, L, np.interp(t, [0, .6, 1], [.056, .054, .046]), .004 + .0011 * i, .010 + .0016 * i, 7, bend=.16, twist=.22))
        for row, (m, k, wide, up, t0) in enumerate(((21, .47, .050, .024, .06), (19, .27, .045, .040, .04), (17, .165, .040, .052, .02))):
            for i in range(m):
                t = i / (m - 1)
                a = math.radians(np.interp(t, [0, .25, .55, .8, 1], [-92, -78, -52, -20, 8]))
                L = np.interp(t, [0, .2, .5, .75, .92, 1], [.44, .54, .66, .92, 1.02, .94]) * k * j(.05)
                ms.append(feather(W, arm(t0 + (.985 - t0) * t) + np.array([0, .004 * row]), a, L, wide * j(.05), up + .0009 * i, up - .012, 4, bend=.10, tip=.42, twist=.14))
        for row in range(3):                                  # scales on the arm itself
            m = 20 - row
            for i in range(m):
                t = (i + .5 * (row % 2)) / (m - .5)
                a = math.radians(np.interp(t, [0, .3, .6, 1], [-80, -52, -30, -4]))
                p = arm(.99 * t)
                nrm_ = np.array([-math.sin(a), math.cos(a)])
                ms.append(feather(W, p + nrm_ * .0 + np.array([-.012, .018]) * (row + .2), a, .082 * j(.06), .030, .070 + .006 * row, .046 + .006 * row, 3, bend=.05, tip=.5, twist=.05))
        # the arm under them, thick at the shoulder
        T = np.linspace(0, 1, 15)
        q = np.array([W.at(arm(t) + np.array([-.004, .010]), .034 - .012 * t) for t in T])
        q = np.concatenate([[np.array([s * .055, 1.300, -.030])], q])
        rad = np.concatenate([[.070], np.interp(T, [0, .2, .6, 1], [.064, .052, .038, .018])])
        fn = lambda p, q=q, rad=rad: S.rope(p, q, rad)
        v, f, _ = S.mesh(fn, q.min(0) - .1, q.max(0) + .1, .012)
        v, f = P.lighter(v, f, 700)
        ms.append((v, f, S.normals(fn, v, .006)))
    V, F, N, k = [], [], [], 0
    for v, f, n in ms:
        V.append(v); F.append(np.asarray(f) + k); N.append(n)
        k += len(v)
    V, F, N = np.concatenate(V).astype(f32), np.concatenate(F).astype(np.int32), unit(np.concatenate(N)).astype(f32)
    np.savez(f'{WORK}/wings.npz', V=V, F=F, N=N)
    print('wings', len(F), 'triangles, from', V.min(0).round(2), 'to', V.max(0).round(2))


# ---- breast and belt: the thin cloth above the belt, drawn in folds to the clasps on her shoulders -----------------
def fold(a):
    """a cloth's folds side by side: round ridges, sharp valleys, 0 to 1"""
    return np.sqrt(np.abs(np.sin(a)) + 1e-4)


def torso(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    d0 = necked(p)
    ang = np.arctan2(x, z - .02)                              # round her: 0 ahead
    ax = np.abs(x)
    # folds that hang from the clasps and meet at the belt
    phi = np.arctan2(ax - .150, 1.47 - y)
    k = step(1.16, 1.22, y)
    w = .0085 * (.35 + .65 * step(1.42, 1.28, y)) * k
    f = fold(phi * 10.5 + .5 * np.sin(y * 30)) * w
    neck = np.where(z > .0, 1.300 + .165 * (ax / .150) ** 1.35, 1.330 + .115 * (ax / .150) ** 1.5) + .004 * np.sin(ax * 90)
    cloth = d0 - .0075 - f
    cloth = smax(cloth, y - neck, .008)
    cloth = smax(cloth, ax - .196 - .02 * np.sin(y * 40), .010)
    cloth = smax(cloth, TIE - .02 - y, .01)
    # it blouses over the belt
    b = np.exp(-((y - (TIE - .040)) / .034) ** 2)
    puff = d0 - .006 - (.020 + .016 * fold(ang * 11 + 1.1 * np.sin(ang * 3 + .6) + 14 * (y - TIE))) * b
    puff = smax(puff, np.abs(y - (TIE - .045)) - .075, .02)
    tie = smax(d0 - .021, np.abs(y - (TIE + .016)) - .014, .007)
    clasp = np.minimum(S.ball(p, (.150, 1.447, .036), .017), S.ball(p, (-.150, 1.447, .036), .017))
    d = smin(np.minimum(d0, cloth), puff, .006)
    return np.minimum(smin(d, tie, .004), clasp)


# ---- the ship she stands on: a galley's prow, her deck at y = 0 (in units of the room) -----------------------------
def ship(p):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    stem = 5.6 - .10 * (y + 3.4) ** 2 * step(-5, 0, y) + .55 * step(-1.4, .2, y)           # how far ahead the stem stands at each height
    w = 2.95 * np.sqrt(np.clip((stem - z) / 11.5, 0, 1)) * (.46 + .54 * step(-4.6, -.6, y)) + .10
    d = (x - w) * .80
    d = smax(d, z - stem, .08)
    wale = lambda c, h, o: o * np.exp(-((y - c - .055 * np.maximum(z, 0) ** 1.35) / h) ** 4)
    d = d - wale(-.30, .16, .17) - wale(-1.55, .13, .13) - wale(-2.05, .13, .13)
    for q in (-2.7, -3.35, -3.95):                             # her planks
        d = d + .035 * np.exp(-((y - q - .05 * np.maximum(z, 0) ** 1.35) / .035) ** 2)
    d = smin(d, S.rope(np.stack([x, y, z], 1), [(0, -4.4, 5.55), (0, -3.4, 5.72), (0, -1.6, 5.50), (0, -.2, 6.05), (0, .55, 6.35)], [.26, .24, .24, .26, .20]), .10)
    # the box through which the oars went
    box = S.box(np.stack([x, y, z], 1), (2.55, -.92, -2.1), (1.10, .50, 2.55), .10)
    ports = np.minimum(S.rod(np.stack([x, y, z], 1), (3.6, -.92, -.55), .27, .22, 0), np.minimum(S.rod(np.stack([x, y, z], 1), (3.6, -.92, -2.1), .27, .22, 0), S.rod(np.stack([x, y, z], 1), (3.6, -.92, -3.65), .27, .22, 0)))
    d = smin(d, smax(box, -ports, .05), .05)
    rough = .02 * np.sin(p[:, 0] * 3.1 + 2 * np.sin(p[:, 2] * 1.7)) * np.sin(y * 2.3 + z)
    return smax(smax(smax(d, y, .05), -4.35 - y, .05), -5.6 - z, .05) + rough


STUFFS = ['marble', 'grey', 'gold', 'bronze', 'white', 'clay', 'soil', 'bark', 'steel', 'walnut', 'sand', 'paper', 'grape', 'peach', 'orange', 'cream']      # as in ../marble.js


def pack():
    import bpy                                                # brings mathutils
    from mathutils.kdtree import KDTree
    C = carve.Sheet(STUFFS)
    warm = [1.0, .985, .95]
    up = lambda g: dict(g, V=(g['V'] * SIZE).astype(f32))
    lay = lambda V, F, N: dict(C.dress((V * SIZE).astype(f32), F, N, 'marble', warm, 5.0))
    v, f, _ = S.mesh(torso, (-.40, -.02, -.60), (.40, 1.66, .50), .0075)
    c = v[f].mean(1)                                          # what the skirt hides is left out
    f = f[(c[:, 1] > TIE - .12) | (c[:, 1] < .30)]
    used = np.unique(f)
    v, f = v[used], np.searchsorted(used, f)
    v, f = P.lighter(v, f, 3600)
    for _ in range(3):
        n = S.normals(torso, v.astype(f32), .004)
        v = (v - n * torso(v.astype(f32))[:, None] * .9).astype(f32)
    gs = [lay(v, f, S.normals(torso, v, .0045))]
    # the skirt: smoothed a little, thinned out, wearing the normals of the fine one; a second skin inside it
    z = np.load(f'{WORK}/dress.npz')
    V, Q = z['V'], z['F']
    F = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
    G = V.reshape(NV, NU, 3).copy()                           # the wind's ripples ran across: smoothing down the cloth alone leaves the long folds
    for _ in range(18):
        G[1:-1] = G[1:-1] * .5 + (G[:-2] + G[2:]) * .25
    calm = G.copy()                                           # and a carver cuts his folds deeper than the wind does: they are seen from sixty paces
    for _ in range(40):
        calm = calm * .5 + (np.roll(calm, 1, 1) + np.roll(calm, -1, 1)) * .25
    G[3:] = calm[3:] + (G[3:] - calm[3:]) * 1.55
    V = G.reshape(-1, 3)
    for _ in range(2):
        s, k = np.zeros_like(V), np.zeros(len(V))
        for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)):
            for p, q in ((a, b), (b, a)):
                np.add.at(s, Q[:, p], V[Q[:, q]])
                np.add.at(k, Q[:, p], 1)
        inner = k >= 8
        V[inner] = V[inner] * .5 + (s / np.maximum(k, 1)[:, None])[inner] * .5
    N = np.zeros_like(V)
    g = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for j in range(3):
        np.add.at(N, F[:, j], g)
    N = unit(N)
    out = V - np.array([0, 0, V[:, 2].mean()])
    if (N * (out * [1, 0, 1])).sum() < 0:
        N, F = -N, F[:, ::-1]
    tree = KDTree(len(V))
    for i, q in enumerate(V):
        tree.insert(q, i)
    tree.balance()
    for count, sign, shift in ((7000, 1, .004), (1500, -1, -.004)):
        a, b = P.lighter((V + N * shift).astype(f32), F if sign > 0 else F[:, ::-1], count)
        n = np.stack([N[tree.find(q)[1]] for q in a]) * sign
        gs.append(lay(a, b, n.astype(f32)))
    z = np.load(f'{WORK}/wings.npz')
    gs.append(lay(z['V'], z['F'], z['N']))
    C.save(f'{OUT}/nike.part', gs)
    print('nike', [len(g['F']) for g in gs], 'triangles, from', np.min([g['V'].min(0) for g in gs], 0).round(2), 'to', np.max([g['V'].max(0) for g in gs], 0).round(2))
    g = C.solid(ship, (-4.2, -4.6, -5.9), (4.2, .9, 6.9), .075, 2900, 'grey', [1.0, 1.0, 1.0], 5.0)
    C.save(f'{OUT}/prow.part', [g])
    print('prow', len(g['F']), 'triangles')


if __name__ == '__main__':
    for n in (sys.argv[3] if len(sys.argv) > 3 else 'dress,wings,prow,pack').split(','):
        globals()[n]()
