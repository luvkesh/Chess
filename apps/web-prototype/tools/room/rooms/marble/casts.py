"""The horses of the marble hall: a finished head, and one that is still coming out of its block.
    /opt/bv/bin/python rooms/marble/casts.py OUT WORK          WORK holds b-n-bust.npz, a sculpted horse's head (V, F)
    OUT/horse.part    the head, 3.4 high, its foot at y = 0, looking to +z
    OUT/block.part    the rough block on its floor at y = 0, the same head half out of it
    OUT/c-NAME.part   sculptures of other rooms (CASTS, from the folders beside OUT) in fewer triangles, all of one marble
All in the room's units."""
import json, os, struct, sys, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..', '..')]
import carve
import parts as P
import sdf as S
from sdf import f32, smax, smin, step

OUT, WORK = sys.argv[1], sys.argv[2]
STUFFS = ['marble', 'grey', 'gold', 'bronze', 'white', 'clay', 'soil', 'bark', 'steel', 'walnut', 'sand', 'paper', 'grape', 'peach', 'orange', 'cream']      # as in ../marble.js


def head(count):
    """the sculpture thinned out, wearing the normals of the fine one"""
    import bpy                                                 # brings mathutils
    from mathutils.kdtree import KDTree
    z = np.load(f'{WORK}/b-n-bust.npz')
    V, F = z['V'].astype(np.float64), z['F'].astype(np.int64)
    V[:, 1] -= V[:, 1].min()
    me = bpy.data.meshes.new('raw')                            # the sculpture is a shell with an inner skin: made solid, of it only the outer skin is kept
    me.vertices.add(len(V))
    me.vertices.foreach_set('co', V.astype(f32).reshape(-1))
    me.loops.add(len(F) * 3)
    me.loops.foreach_set('vertex_index', F.astype(np.int32).reshape(-1))
    me.polygons.add(len(F))
    me.polygons.foreach_set('loop_start', np.arange(0, len(F) * 3, 3, dtype=np.int32))
    me.update(calc_edges=True)
    o = bpy.data.objects.new('raw', me)
    bpy.context.scene.collection.objects.link(o)
    q = o.modifiers.new('solid', 'REMESH')
    q.mode, q.voxel_size, q.adaptivity = 'VOXEL', .0052, 0
    d = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    d.calc_loop_triangles()
    C, G = np.empty(len(d.vertices) * 3, f32), np.empty(len(d.loop_triangles) * 3, np.int32)
    d.vertices.foreach_get('co', C)
    d.loop_triangles.foreach_get('vertices', G)
    C, G = C.reshape(-1, 3).astype(np.float64), G.reshape(-1, 3).astype(np.int64)
    root = np.arange(len(C))                                   # which corners hang together
    while True:
        low = np.minimum.reduce([root[G[:, 0]], root[G[:, 1]], root[G[:, 2]]])
        new = root.copy()
        for j in range(3):
            np.minimum.at(new, G[:, j], low)
        new = new[new]
        if (new == root).all():
            break
        root = new
    ids, n = np.unique(root, return_counts=True)
    size = [np.ptp(C[root == i], axis=0).prod() if c > 400 else 0 for i, c in zip(ids, n)]
    G = G[root[G[:, 0]] == ids[int(np.argmax(size))]]
    u = np.unique(G)
    C, G = C[u], np.searchsorted(u, G)
    N = np.zeros_like(C)
    g = np.cross(C[G[:, 1]] - C[G[:, 0]], C[G[:, 2]] - C[G[:, 0]])
    for j in range(3):
        np.add.at(N, G[:, j], g)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    print('raw', len(F), 'skins', len([1 for x in n if x > 400]), 'outer', len(G), flush=True)
    a, b = P.lighter(C.astype(f32), G, count)
    t = KDTree(len(C))
    for i, p in enumerate(C):
        t.insert(p, i)
    t.balance()
    return a, b, np.stack([N[t.find(p)[1]] for p in a]).astype(f32)


CASTS = {'aparts/athena': 5400, 'aparts/owl': 1000, 'gparts/cat': 900, 'rparts/helmet': 1000, 'rparts/eagle': 1100, 'rparts/victory': 1300, 'rparts/wolf': 1200, 'rparts/lion': 2600, 'vparts/mask': 1000, 'vparts/face': 1100, 'vparts/cockle': 700, 'vparts/lion': 1900, 'parts/knight': 2400}


def casts(C):
    from mathutils.kdtree import KDTree
    for name, n in CASTS.items():
        b = open(os.path.join(OUT, '..', name + '.part'), 'rb').read()
        k = struct.unpack('<I', b[4:8])[0]
        J, base = json.loads(b[8:8 + k]), 8 + k
        t = lambda a, d: np.frombuffer(b, d, a[1], base + a[0])
        V, N, F, at = [], [], [], 0
        for g in J['groups']:
            v = t(g['pos'], '<f4').reshape(-1, 3)
            V.append(v)
            N.append(t(g['nor'], '<f4').reshape(-1, 3))
            F.append(t(g['idx'], '<u4').reshape(-1, 3).astype(np.int64) + at)
            at += len(v)
        V, N, F = np.concatenate(V), np.concatenate(N), np.concatenate(F)
        e = np.ptp(V, axis=0).max() * 2e-4                     # corners that were parted for their pictures' sake, one again
        _, first, back = np.unique(np.round(V / e).astype(np.int64), axis=0, return_index=True, return_inverse=True)
        back = back.reshape(-1)
        M = np.stack([np.bincount(back, N[:, j]) for j in range(3)], 1)
        M /= np.maximum(np.linalg.norm(M, axis=1, keepdims=True), 1e-9)
        U, G = V[first], back[F]
        G = G[(G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 0] != G[:, 2])]
        v, f = P.lighter(U, G, n)
        near = KDTree(len(U))
        for i, p in enumerate(U):
            near.insert(p, i)
        near.balance()
        g = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
        own = np.zeros_like(v)
        for j in range(3):
            np.add.at(own, f[:, j], g)
        own /= np.maximum(np.linalg.norm(own, axis=1, keepdims=True), 1e-9)
        m = np.stack([M[near.find(p)[1]] for p in v])
        m = np.where((m * own).sum(1, keepdims=True) > .35, m, own)
        C.save(f'{OUT}/c-{name.split("/")[1] + ("-w" if name == "vparts/lion" else "")}.part', [C.dress(v.astype(f32), f, m.astype(f32), 'marble', [1.0, .985, .95], 3.0)])


def rough(p):
    """the block: broken faces, steps where the sculptor has gone in, the furrows of his point"""
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    d = S.box(p, (0, 1.05, 0), (1.85, 1.05, 1.75), .04)
    d = np.minimum(d, S.box(p, (-.25, 2.4, -1.15), (1.55, 1.5, .60), .05))
    d = np.minimum(d, S.box(p, (-1.25, 2.2, -.35), (.55, 1.0, .75), .05))
    d = np.minimum(d, S.box(p, (1.2, 2.3, -.80), (.50, .55, .70), .05))
    a, b = .8 * x + .6 * y, .6 * z - .8 * y
    cut = .5 + .5 * np.sin(11 * (a + .10 * np.sin(b * 5)) + 3 * np.sin(b * 1.7 + x))
    lump = np.sin(x * 2.1 + 1.3 * np.sin(z * 1.9)) * np.sin(y * 2.4 + z) + .6 * np.sin(x * 4.7 + y * 3.1) * np.sin(z * 4.3 - y * 2)
    return (d + .035 * cut + .075 * lump) * .7


def main():
    t0 = time.time()
    V, F, N = head(6000)
    k = 3.4 / V[:, 1].max()
    C = carve.Sheet(STUFFS)
    warm = [1.0, .985, .95]
    C.save(f'{OUT}/horse.part', [C.dress((V * k).astype(f32), F, N, 'marble', warm, 3.0)])
    v, f, n = V * k * 1.42 + [.05, .55, .15], F, N
    keep = v[f][:, :, 1].min(1) > 1.95                         # what the block hides is left out
    f = f[keep]
    u = np.unique(f)
    v, n, f = v[u], n[u], np.searchsorted(u, f)
    v, f2 = P.lighter(v.astype(f32), f, 3000)
    import bpy
    from mathutils.kdtree import KDTree
    t = KDTree(len(V))
    for i, p in enumerate(V * k * 1.42 + [.05, .55, .15]):
        t.insert(p, i)
    t.balance()
    n = np.stack([N[t.find(p)[1]] for p in v]).astype(f32)
    b = C.solid(rough, (-2.2, -.05, -2.2), (2.2, 4.4, 2.2), .07, 2200, 'marble', [.96, .95, .93], 3.0)
    C.save(f'{OUT}/block.part', [C.dress(v, f2, n, 'marble', warm, 3.0), b])
    casts(C)
    print('horse', len(F), 'block', len(f2), len(b['F']), round(time.time() - t0), 's')


main()
