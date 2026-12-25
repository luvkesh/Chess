"""The chocolate knight under the glass dome: the horse's head of the piece sculpts, given a combed mane, a
forelock and a turned foot, and melted into one skin as if it had come out of a mould.
Run with Blender's Python: knight.py OUT HORSE.npz"""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
import bpy
import bmesh
import parts as P
from mathutils import Vector
from mathutils.bvhtree import BVHTree

TAU = math.tau
unit = lambda v: v / max(1e-9, np.linalg.norm(v))


def along(pts, n):
    """n points of a smooth curve through pts"""
    p = np.asarray(pts, float)
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for t in np.linspace(0, len(p) - 1 - 1e-6, n):
        i, f = int(t), t - int(t)
        a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]
        out.append(.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
    return np.array(out)


def lock(path, up, wide, thick, ridges=3, n=26, m=20):
    """one lock of hair: a tapering band with combed ridges, its edges tucked in; up(p) is the way out of the neck"""
    c = along(path, n)
    V = []
    for i in range(n):
        t = i / (n - 1)
        d = unit(c[min(n - 1, i + 1)] - c[max(0, i - 1)])
        o = up(c[i])
        o = unit(o - d * o.dot(d))
        s = np.cross(d, o)
        w = wide * (np.interp(t, [0, .12, .45, .8, 1], [.35, .8, 1, .6, .04]))
        h = thick * (np.interp(t, [0, .2, .6, .9, 1], [.6, 1, 1, .6, .10]))
        for j in range(m):
            a = j / m * TAU
            x, y = math.cos(a), math.sin(a)
            r = 1 + (.30 * math.cos(ridges * TAU * (x * .5 + .5)) if y > 0 else 0) * abs(y) ** .7
            V.append(c[i] + s * x * w * .5 + o * y * h * r)
    F = []
    for i in range(n - 1):
        for j in range(m):
            a, b = i * m + j, i * m + (j + 1) % m
            F += [(a, b, b + m), (a, b + m, a + m)]
    V += [c[0], c[-1]]
    k = n * m
    for j in range(m):
        F += [(k, (j + 1) % m, j), (k + 1, (n - 1) * m + j, (n - 1) * m + (j + 1) % m)]
    return np.array(V), np.array(F)


def lathe(outline, seg, sx, sz, ox):
    """a closed turned solid whose ovals follow sx, sz (half widths) and ox (middle) with the height"""
    p = np.asarray(outline, float)
    V = np.concatenate([np.stack([ox(y) + r * sx(y) * np.cos(np.arange(seg) / seg * TAU), np.full(seg, y), r * sz(y) * np.sin(np.arange(seg) / seg * TAU)], 1) for r, y in p] + [np.array([[ox(p[0, 1]), p[0, 1], 0], [ox(p[-1, 1]), p[-1, 1], 0]])])
    F, n = [], len(p)
    for i in range(n - 1):
        for j in range(seg):
            a, b = i * seg + j, i * seg + (j + 1) % seg
            F += [(a, a + seg, b + seg), (a, b + seg, b)]
    for j in range(seg):
        F += [(n * seg, j, (j + 1) % seg), (n * seg + 1, (n - 1) * seg + (j + 1) % seg, (n - 1) * seg + j)]
    return V, np.array(F)


# the neck as a row of ovals: height, its back, its half width, and how far in front of the back it is widest
NECK = np.array([(.36, -.186, .176, .175), (.40, -.182, .168, .172), (.45, -.176, .152, .165), (.50, -.173, .128, .150), (.55, -.170, .113, .135), (.60, -.167, .099, .120), (.65, -.162, .084, .105), (.70, -.156, .075, .098),
                 (.75, -.146, .068, .095), (.80, -.133, .064, .092), (.85, -.110, .064, .090), (.90, -.066, .070, .085), (.95, -.016, .070, .080)])


def on_neck(y, turn, lift):
    """a point on the neck: turn 0 at the crest, 1 at the side, negative on the other side; and the way out"""
    b, w, d = (np.interp(y, NECK[:, 0], NECK[:, k]) for k in (1, 2, 3))
    a = turn * TAU / 4
    n = unit(np.array([-math.cos(a) / d, .25 / d, math.sin(a) / w]))
    return np.array([b + d * (1 - math.cos(a)), y, w * math.sin(a)]) + n * lift, n


def mane():
    rnd, out = np.random.default_rng(11), []
    way = lambda p: on_neck(p[1], math.copysign(min(1, max(0, 2 / math.pi * math.atan2(abs(p[2]) / np.interp(p[1], NECK[:, 0], NECK[:, 2]), 1 - (p[0] - np.interp(p[1], NECK[:, 0], NECK[:, 1])) / np.interp(p[1], NECK[:, 0], NECK[:, 3])))), p[2]), 0)[1]
    n = 8
    for i in range(n):
        t = i / (n - 1)
        for s in (-1, 1):
            y0, L = .945 - .43 * t + .010 * s, np.interp(t, [0, .25, .7, 1], [.17, .235, .245, .20]) * (1 + .12 * (rnd.random() - .5))
            far = np.interp(t, [0, .2, 1], [.62, .84, .80]) * (1 + .10 * (rnd.random() - .5))
            path = []
            for q in np.linspace(0, 1, 7):
                turn = far * (1 - (1 - q) ** 1.9) - .20 * max(0, q - .72) / .28 * far
                path.append(on_neck(y0 - L * q ** 1.12, s * (.03 + turn), .002 + .015 * q + .016 * max(0, q - .8) / .2)[0])
            out.append(lock(path, way, .086, .0185, 3, 30, 28))
    ridge = [on_neck(y, 0, .006)[0] for y in (.955, .90, .84, .77, .70, .62, .54, .46, .38)]
    out.append(lock(ridge, lambda p: on_neck(p[1], 0, 0)[1], .044, .017, 2, 40, 20))
    return out


def main(out, horse):
    z = np.load(horse)
    V, F = z['V'].astype(float), z['F']
    tree = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(f) for f in F.tolist()])

    def skin(p, lift):
        q, n, _, _ = tree.find_nearest(Vector(p))
        n = np.array(n)
        return np.array(q) + n * lift, n
    P.clear()
    # the head and neck, cut off above the sculpt's collar
    o = P.add(V, F, 'horse')
    bm = bmesh.new()
    bm.from_mesh(o.data)
    a, b = np.array([-.235, .575]), np.array([.22, .365])
    d = unit(b - a)
    up = np.array([-d[1], d[0]])                        # the upward side of the slanting cut
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(a[0], a[1], 0), plane_no=(up[0], up[1], 0), clear_inner=True)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    bm.to_mesh(o.data)
    bm.free()
    solids = [o]
    # the chest, from inside the neck down to the turned foot
    chest = [(1, y) for y in (.165, .20, .25, .30, .35, .40, .45, .50, .56)]
    at = lambda y, *v: np.interp(y, [.165, .20, .25, .30, .35, .40, .45, .50, .56], v)
    solids.append(P.add(*lathe(chest, 96, lambda y: at(y, .196, .190, .186, .186, .188, .176, .158, .130, .100), lambda y: at(y, .196, .190, .184, .182, .180, .172, .155, .125, .100), lambda y: at(y, 0, 0, 0, .002, .002, -.004, -.014, -.030, -.055)), 'chest'))
    solids += [P.add(*k, 'lock') for k in mane()]
    # the forelock between the ears
    for s, w in ((0, .050), (-1, .036), (1, .036)):
        pts = [np.array([.004, .965, s * .012])]
        for dx, dy, dz in ((.045, .945, .018), (.090, .905, .028), (.128, .850, .024)):
            pts.append(skin((dx, dy, s * dz), .009)[0])
        solids.append(P.add(*lock(pts, lambda p: skin(p, 0)[1], w, .012, 2, 26, 22), 'fore'))
    # one skin
    bpy.context.view_layer.objects.active = o
    for x in solids:
        x.select_set(True)
    bpy.ops.object.join()
    m = o.modifiers.new('r', 'REMESH')
    m.mode, m.voxel_size = 'VOXEL', .0034
    v, f = P.take(o)
    v = v.astype(np.float64)
    # the seam between the sculpt and the chest is rubbed smooth, the rest only a little
    e = np.unique(np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1), axis=0)
    deg = np.bincount(e.ravel(), minlength=len(v))[:, None]
    far = np.abs((v[:, 0] - a[0]) * up[0] + (v[:, 1] - a[1]) * up[1])
    hair = np.array([on_neck(y, 0, 0)[0][0] for y in v[:, 1]])
    free = np.clip((v[:, 0] - hair - .150) / .05, 0, 1)                       # the mane keeps its combing
    w = np.clip(1.25 - far / .055, 0, 1) * free
    for k, q in ((3, np.full(len(v), .30)), (70, w * .6)):
        q = q[:, None]
        for _ in range(k):
            s = np.zeros_like(v)
            np.add.at(s, e[:, 0], v[e[:, 1]])
            np.add.at(s, e[:, 1], v[e[:, 0]])
            v += (s / deg - v) * q
    nor = P.smooth(v.astype(np.float32), f)
    lo, lf = P.lighter(v.astype(np.float32), f, 9000)
    # the light one wears the dense one's normals
    t2 = BVHTree.FromPolygons([tuple(x) for x in v], [tuple(x) for x in f.tolist()])
    n = np.empty_like(lo)
    own = P.smooth(lo, lf)
    for i, x in enumerate(lo):
        _, _, k, _ = t2.find_nearest(Vector(x))
        n[i] = nor[f[k]].mean(0)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    n = np.where((n * own).sum(1, keepdims=True) > .3, n, own).astype(np.float32)
    P.save(f'{out}/knight.part', [dict(mat='chocolate', V=lo, F=lf, N=n, UV=np.stack([lo[:, 0] * .5 + .5, lo[:, 1] * .5], 1).astype(np.float32))])
    print('knight', len(lf), 'triangles')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
