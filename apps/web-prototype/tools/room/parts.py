"""Helpers for the parts of a room modelled in Blender (run with Blender's Python, /opt/bv/bin/python).
A part is made twice: a dense model with every fold and nail, and a light one of a few thousand triangles.
The dense one's detail is kept in pictures the light one wears (detail.cpp works them out)."""
import json, os, struct, subprocess, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
f32 = np.float32


def bl():
    import bpy
    return bpy


def clear():
    bl().ops.wm.read_factory_settings(use_empty=True)


def add(V, F, name='o'):
    """a mesh object from corners and triangles"""
    bpy = bl()
    me = bpy.data.meshes.new(name)
    V, F = np.asarray(V, f32), np.asarray(F, np.int32)
    me.vertices.add(len(V))
    me.vertices.foreach_set('co', V.ravel())
    k = F.shape[1]
    me.loops.add(F.size)
    me.loops.foreach_set('vertex_index', F.ravel())
    me.polygons.add(len(F))
    me.polygons.foreach_set('loop_start', np.arange(0, F.size, k, dtype=np.int32))
    me.update(calc_edges=True)
    me.validate()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def take(o, uv=False):
    """corners, triangles (and picture coordinates a triangle corner) of an object with its modifiers applied"""
    bpy = bl()
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = ev.to_mesh()
    me.calc_loop_triangles()
    V = np.empty(len(me.vertices) * 3, f32)
    me.vertices.foreach_get('co', V)
    F = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get('vertices', F)
    out = [V.reshape(-1, 3), F.reshape(-1, 3)]
    if uv:
        L = np.empty(len(me.loop_triangles) * 3, np.int32)
        me.loop_triangles.foreach_get('loops', L)
        U = np.empty(len(me.loops) * 2, f32)
        me.uv_layers.active.uv.foreach_get('vector', U)
        out.append(U.reshape(-1, 2)[L].reshape(-1, 3, 2))
    ev.to_mesh_clear()
    return out


def lighter(V, F, n, half=False, planar=0.0):
    """the same shape in about n triangles; half: keep only x > 0, cut cleanly along the middle"""
    bpy = bl()
    o = add(V, F)
    if half:
        import bmesh
        b = bmesh.new()
        b.from_mesh(o.data)
        bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True)
        for v in b.verts:
            if abs(v.co.x) < 1e-5:
                v.co.x = 0
        b.to_mesh(o.data)
        b.free()
    if planar:
        m = o.modifiers.new('p', 'DECIMATE')
        m.decimate_type, m.angle_limit = 'DISSOLVE', planar
    m = o.modifiers.new('d', 'DECIMATE')
    m.ratio = min(1.0, n / max(1, len(o.data.polygons)))
    m.use_collapse_triangulate = True
    v, f = take(o)
    bpy.data.objects.remove(o)
    return v, f


def unwrap(V, F, angle=60, margin=0.006, N=None, size=1024):
    """cuts a surface into flat pieces laid out in a square: V, F, N, UV with corners doubled along the cuts"""
    import math
    bpy = bl()
    o = add(V, F)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=0.6, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    v, f, u = take(o, True)
    bpy.data.objects.remove(o)
    n = smooth(v, f) if N is None else N(v)
    key = np.concatenate([f.reshape(-1, 1).astype(np.float64), np.round(u.reshape(-1, 2) * 65536)], 1)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    idx = f.ravel()[first]
    return v[idx], inv.reshape(-1, 3).astype(np.uint32), n[idx], u.reshape(-1, 2)[first]


def smooth(V, F, crease=None):
    """corner normals, weighted by area"""
    n = np.zeros_like(V, dtype=np.float64)
    c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3):
        np.add.at(n, F[:, k], c)
    return (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)).astype(f32)


def corners(V, F, *attrs):
    return [np.asarray(a, f32)[F].reshape(len(F), -1) for a in (V,) + attrs]


def detail(work, low, high, size, cage, reach, samples=4, rays=16):
    """what the dense model shows at each spot of the light one. low: (V, F, N, UV), high: [(V, F, N, colour, mask), ...].
    Gives (size, size, 8), top row first: normal x and y, openness, colour, mask, found"""
    W, H = size if isinstance(size, tuple) else (size, size)
    os.makedirs(work, exist_ok=True)
    V, F, N, UV = low
    np.concatenate(corners(V, F, N, UV), 1).astype(f32).tofile(work + '/low.f32')
    rows = []
    for V, F, N, col, mask in high:
        p, n = corners(V, F, N)
        c = np.asarray(col, f32)
        c = np.broadcast_to(c, (len(F), 3)) if c.ndim == 1 else c[F].mean(1)
        m = np.asarray(mask, f32)
        m = np.broadcast_to(m, (len(F),)) if m.ndim == 0 else m[F].mean(1)
        rows.append(np.concatenate([p, n, c, m[:, None]], 1))
    rows = np.concatenate(rows).astype(f32)
    assert np.isfinite(rows).all(), 'the dense model holds numbers that are not numbers'
    rows.tofile(work + '/high.f32')
    tool = work + '/detail'
    src = HERE + '/detail.cpp'
    if not os.path.exists(tool) or os.path.getmtime(tool) < max(os.path.getmtime(src), os.path.getmtime(HERE + '/trace.h')):
        subprocess.check_call(['g++', '-O3', '-march=native', '-fopenmp', '-o', tool, src])
    subprocess.check_call([tool, work, str(W), str(H), str(cage), str(reach), str(samples), str(rays)])
    out = np.fromfile(work + '/out.f32', f32).reshape(H, W, 8)
    for x in ('low', 'high', 'out'):
        os.remove(f'{work}/{x}.f32')
    return out


def save(file, groups):
    """groups: [dict(mat, V, F, N, UV, tint?, shade?)]; shapes.js reads it back with use()"""
    head, blob, off = [], [], 0
    for g in groups:
        e = dict(mat=g['mat'])
        for k, a, t in (('pos', g['V'], f32), ('nor', g['N'], f32), ('uv', g['UV'], f32), ('idx', g['F'], np.uint32), ('tint', g.get('tint'), f32), ('shade', g.get('shade'), f32)):
            if a is None:
                continue
            a = np.ascontiguousarray(a, t)
            e[k] = [off, int(a.size)]
            blob.append(a.tobytes())
            off += a.nbytes
        head.append(e)
    h = json.dumps(dict(groups=head)).encode()
    h += b' ' * (-len(h) % 4)
    open(file, 'wb').write(b'PRT1' + struct.pack('<I', len(h)) + h + b''.join(blob))
    print('%s: %s' % (os.path.basename(file), ', '.join('%s %d' % (g['mat'], len(g['F'])) for g in groups)), flush=True)


def mirror(g):
    """the other half of a part made of its x > 0 half"""
    m = dict(g)
    m['V'], m['N'] = g['V'] * [-1, 1, 1], g['N'] * [-1, 1, 1]
    m['F'] = g['F'][:, ::-1]
    return m


def lin(h):
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], f32) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(f32)


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)


def picture(file, rgb):
    """a colour picture (linear light in, sRGB out)"""
    from PIL import Image
    Image.fromarray((srgb(rgb) * 255 + .5).astype(np.uint8)).save(file)


def two(file, a, b):
    from PIL import Image
    Image.fromarray((np.clip(np.stack([a, b, np.zeros_like(a)], -1), 0, 1) * 255 + .5).astype(np.uint8)).save(file)


def cut(V, F, keep):
    """only the triangles whose corners all pass keep(V)"""
    k = keep(V)[F].all(1)
    u, inv = np.unique(F[k], return_inverse=True)
    return V[u], inv.reshape(-1, 3)


def join(*ms):
    """several (V, F, ...) as one; the extra lists are joined corner by corner"""
    n, F = 0, []
    for m in ms:
        F.append(np.asarray(m[1]) + n)
        n += len(m[0])
    return [np.concatenate([np.asarray(m[0], f32) for m in ms]), np.concatenate(F)] + [np.concatenate([np.asarray(m[k], f32) for m in ms]) for k in range(2, len(ms[0]))]


def flatmid(V, N):
    """normals along the cut of a half shape lie in the mirror's plane, so that no seam shows"""
    N = N.copy()
    m = np.abs(V[:, 0]) < 1e-4
    N[m, 0] = 0
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)


def dress(out, base, name, rough, dirt=0.6, k=1.0):
    """pictures from what detail() found: colour, normal, and roughness with metal.
    rough: (plain, metal). dirt: how much hollows darken"""
    n, o, c, m = out[..., :2], out[..., 2], out[..., 3:6], out[..., 6]
    picture(f'{base}/{name}-c.png', c * (1 - dirt * (1 - np.clip(o, 0, 1)[..., None])) * k)
    two(f'{base}/{name}-n.png', n[..., 0] * .5 + .5, n[..., 1] * .5 + .5)
    r = rough[0] * (1 - m) + rough[1] * m + 0.18 * (1 - o)
    two(f'{base}/{name}-r.png', r, m)
