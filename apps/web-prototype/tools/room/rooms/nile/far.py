"""The far bank of the Nile at Giza, 1330 BC, rendered once by Blender and hung behind the river in layers:
    far.py OUT WORK [samples] [scale] [layers]      WORK holds sky.npy (sky.py), sphinx.npz (sphinx.py), m-wall.png (pictures)
    OUT/bank.npy   the bank itself: fields, palms, village, the Sphinx (near enough to shift against what is behind)
    OUT/sand.npy   the desert and the pyramids
Everything is modelled in the room's own axes (x right, y up, the river to -z) and units, and turned for Blender when it
is put down. The pictures are taken from EYE, between the seats of the players."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
import bpy
import sdf as S
from surfaces import field, ss

f32, TAU = np.float32, math.tau
EYE, WATER, SHORE = (0.0, 5.5, 12.0), -8.7, -118.0
SUN = np.array([.90, .30, -.16]) / np.linalg.norm([.90, .30, -.16])
LAYERS = {'bank': (80.0, -7.5, 12.8), 'sand': (80.0, -3.2, 12.8)}      # half the width, foot and head, in degrees
WIDE = 4096
RND = np.random.default_rng(12)

BIG, FINE = field(512, 1, 14, 1.7, 1, 1, 3).astype(f32), field(512, 2, 90, 1.3, 1, 1, 5).astype(f32)


def look(a, x, z, size):
    """a tileable field read at places, `size` units a tile"""
    n = a.shape[0]
    u, v = np.asarray(x) / size % 1 * n, np.asarray(z) / size % 1 * n
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    s, t = u - i, v - j
    i, j, i1, j1 = i % n, j % n, (i + 1) % n, (j + 1) % n
    return (a[j, i] * (1 - s) + a[j, i1] * s) * (1 - t) + (a[j1, i] * (1 - s) + a[j1, i1] * s) * t


COURT = (31.0, -194.0)                                      # the Sphinx lies in a levelled court


def land(x, z):
    """how high the far side lies"""
    x, z = np.asarray(x, float), np.asarray(z, float)
    d = SHORE - z + 2.5 * look(BIG, x, 0 * z + 7, 420)
    n, m = look(BIG, x, z, 900), look(FINE, x, z, 260)
    h = WATER - 1.2 + 2.3 * ss(-3, 3.2, d) + .75 * ss(3, 26, d) + .10 * m
    dune = 4.6 * ss(44, 92, d) + 8.0 * ss(90, 420, d) + (n * 4.2 + m * .9) * ss(56, 230, d) + 7 * ss(500, 1300, d) * (.6 + .5 * n)
    e = np.hypot((x - COURT[0]) / 1.25, z - COURT[1])
    flat = 3.2 + .12 * m
    h = h + np.where(d > 40, flat + (dune - flat) * ss(34, 62, e), dune)
    return h


# ---- Blender: materials with the evening's haze, and things put down in the room's axes ------------------------

def links(m):
    m.use_nodes = True
    return m.node_tree.nodes, m.node_tree.links


def haze(m, shader):
    """far things sink into the light of the horizon, warmer toward the sun"""
    N, k = links(m)
    d, lp, g = N.new('ShaderNodeCameraData'), N.new('ShaderNodeLightPath'), N.new('ShaderNodeNewGeometry')

    def op(o, a=None, b=None, va=None, vb=None):
        e = N.new('ShaderNodeMath')
        e.operation = o
        for i, (s, v) in enumerate(((a, va), (b, vb))):
            if s is not None:
                k.new(s, e.inputs[i])
            elif v is not None:
                e.inputs[i].default_value = v
        return e.outputs[0]
    far = op('SUBTRACT', None, op('EXPONENT', op('MULTIPLY', d.outputs['View Distance'], vb=-1 / 1500)), va=1)
    dot = N.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    k.new(g.outputs['Incoming'], dot.inputs[0])
    dot.inputs[1].default_value = (-SUN[0], SUN[2], 0)
    side = op('POWER', op('ADD', op('MULTIPLY', dot.outputs['Value'], vb=.5), vb=.5), vb=1.6)
    mix = N.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    k.new(side, mix.inputs['Factor'])
    mix.inputs['A'].default_value, mix.inputs['B'].default_value = (.92, .59, .47, 1), (1.95, 1.06, .43, 1)
    em = N.new('ShaderNodeEmission')
    k.new(mix.outputs['Result'], em.inputs['Color'])
    mx = N.new('ShaderNodeMixShader')
    k.new(op('MULTIPLY', far, lp.outputs['Is Camera Ray']), mx.inputs['Fac'])
    k.new(shader, mx.inputs[1])
    k.new(em.outputs[0], mx.inputs[2])
    k.new(mx.outputs[0], N['Material Output'].inputs['Surface'])


def material(name, col=None, rough=.85, metal=0, noise=0.0, scale=1.0, bump=0.0, thin=0.0, picture=None, courses=None, strata=0.0, glow=0.0):
    """col: a colour, or None for the colours kept at the corners. noise: how much a soft pattern lightens and darkens it.
    thin: light that comes through (leaves). courses: (height, length) of the blocks of a wall, from its picture coordinates"""
    m = bpy.data.materials.new(name)
    N, k = links(m)
    b = N['Principled BSDF']
    b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = rough, metal
    co = N.new('ShaderNodeTexCoord')
    if picture:
        t = N.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(picture)
        base = t.outputs['Color']
        k.new(co.outputs['UV'], t.inputs['Vector'])
    elif col is None:
        a = N.new('ShaderNodeAttribute')
        a.attribute_name = 'Col'
        base = a.outputs['Color']
    else:
        a = N.new('ShaderNodeRGB')
        a.outputs[0].default_value = (*col, 1)
        base = a.outputs[0]
    high = []

    def times(fac, lo, hi):
        nonlocal base
        r = N.new('ShaderNodeMapRange')
        k.new(fac, r.inputs['Value'])
        r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = lo, hi
        x = N.new('ShaderNodeVectorMath')
        x.operation = 'SCALE'
        k.new(base, x.inputs[0])
        k.new(r.outputs[0], x.inputs['Scale'])
        base = x.outputs[0]
    if noise or bump:
        n = N.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Roughness'].default_value = scale, 7, .62
        k.new(co.outputs['Object'], n.inputs['Vector'])
        if noise:
            times(n.outputs['Fac'], 1 - noise * 1.6, 1 + noise * 1.6)
        if bump:
            high.append((n.outputs['Fac'], bump))
    if strata:
        w = N.new('ShaderNodeTexWave')
        w.bands_direction = 'Z'
        w.inputs['Scale'].default_value, w.inputs['Distortion'].default_value, w.inputs['Detail'].default_value = .55, 5, 3
        k.new(co.outputs['Object'], w.inputs['Vector'])
        times(w.outputs['Fac'], 1 - strata, 1 + strata * .5)
        high.append((w.outputs['Fac'], .10))
    if courses:
        t = N.new('ShaderNodeTexBrick')
        t.offset, t.squash = .5, 1
        t.inputs['Scale'].default_value = 1
        t.inputs['Row Height'].default_value, t.inputs['Brick Width'].default_value = courses
        t.inputs['Mortar Size'].default_value, t.inputs['Mortar Smooth'].default_value = courses[0] * .035, .4
        t.inputs['Color1'].default_value, t.inputs['Color2'].default_value, t.inputs['Mortar'].default_value = (1.05, 1.05, 1.05, 1), (.86, .85, .84, 1), (.60, .56, .52, 1)
        k.new(co.outputs['UV'], t.inputs['Vector'])
        x = N.new('ShaderNodeVectorMath')
        x.operation = 'MULTIPLY'
        k.new(base, x.inputs[0])
        k.new(t.outputs['Color'], x.inputs[1])
        base = x.outputs[0]
    k.new(base, b.inputs['Base Color'])
    if high:
        last = None
        for h, d in high:
            q = N.new('ShaderNodeBump')
            q.inputs['Distance'].default_value = d
            k.new(h, q.inputs['Height'])
            if last:
                k.new(last, q.inputs['Normal'])
            last = q.outputs['Normal']
        k.new(last, b.inputs['Normal'])
    out = b.outputs[0]
    if thin:
        t = N.new('ShaderNodeBsdfTranslucent')
        k.new(base, t.inputs['Color'])
        mx = N.new('ShaderNodeMixShader')
        mx.inputs['Fac'].default_value = thin
        k.new(out, mx.inputs[1])
        k.new(t.outputs[0], mx.inputs[2])
        out = mx.outputs[0]
    if glow:
        b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (1, .55, .2, 1), glow
    haze(m, out)
    return m


def mesh(name, parts):
    """one mesh of (V, F, material, extras) in the room's axes; extras: uv (one a corner of a face), col, smooth"""
    me = bpy.data.meshes.new(name)
    nv, V, L, S0, SZ, MI, SM, UV, CO = 0, [], [], [], [], [], [], [], []
    at, mats = 0, []
    for v, f, m, *o in parts:
        o = o[0] if o else {}
        v, f = np.asarray(v, f32), np.asarray(f, np.int64)
        if m not in mats:
            mats.append(m)
        k = f.shape[1]
        V.append(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1))
        L.append((f + nv).reshape(-1))
        S0.append(at + np.arange(len(f)) * k)
        SZ.append(np.full(len(f), k))
        MI.append(np.full(len(f), mats.index(m)))
        SM.append(np.full(len(f), bool(o.get('smooth'))))
        u = o.get('uv')
        UV.append(np.asarray(u, f32).reshape(-1, 2) if u is not None else np.zeros((len(f) * k, 2), f32))
        c = o.get('col')
        CO.append(np.broadcast_to(np.asarray(c if c is not None else (1, 1, 1), f32), v.shape))
        nv += len(v)
        at += len(f) * k
    V, L = np.concatenate(V), np.concatenate(L)
    me.vertices.add(len(V))
    me.vertices.foreach_set('co', V.astype(f32).reshape(-1))
    me.loops.add(len(L))
    me.loops.foreach_set('vertex_index', L.astype(np.int32))
    n = sum(len(s) for s in S0)
    me.polygons.add(n)
    me.polygons.foreach_set('loop_start', np.concatenate(S0).astype(np.int32))
    me.polygons.foreach_set('material_index', np.concatenate(MI).astype(np.int32))
    me.polygons.foreach_set('use_smooth', np.concatenate(SM))
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.concatenate(UV).reshape(-1))
    a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    c = np.ones((len(V), 4), f32)
    c[:, :3] = np.concatenate(CO)
    a.data.foreach_set('color', c.reshape(-1))
    for m in mats:
        me.materials.append(m)
    me.update(calc_edges=True)
    me.validate()
    return me


WHERE = {}


def put(me, at=(0, 0, 0), turn=0.0, size=1.0, lean=(0, 0), layer='bank'):
    o = bpy.data.objects.new(me.name, me)
    o.location = (at[0], -at[2], at[1])
    o.rotation_euler = (lean[0], lean[1], turn)
    o.scale = size if isinstance(size, tuple) else (size, size, size)
    WHERE[layer].objects.link(o)
    return o


# ---- shapes ----------------------------------------------------------------------------------------------------

def grid(xs, zs, fn):
    X, Z = np.meshgrid(xs, zs)
    V = np.stack([X, fn(X, Z), Z], -1).reshape(-1, 3)
    n, m = len(xs), len(zs)
    i = (np.arange(m - 1)[:, None] * n + np.arange(n - 1)[None]).reshape(-1)
    return V, np.stack([i, i + 1, i + n + 1, i + n], 1)


def slabs(P, inset=0.0):
    """boxes: (x0, x1, y0, y1, z0, z1) each, their heads drawn in by `inset`. Faces carry picture coordinates in units"""
    V, F, U = [], [], []
    for x0, x1, y0, y1, z0, z1 in P:
        n, q = len(V), inset * (y1 - y0)
        V += [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), (x0 + q, y1, z0 + q), (x1 - q, y1, z0 + q), (x1 - q, y1, z1 - q), (x0 + q, y1, z1 - q)]
        for a, b, u0, u1 in ((3, 2, x0, x1), (2, 1, z1, z0), (1, 0, x1, x0), (0, 3, z0, z1)):
            F.append((n + a, n + b, n + b + 4, n + a + 4))
            U += [(u0, y0), (u1, y0), (u1, y1), (u0, y1)]
        F.append((n + 7, n + 6, n + 5, n + 4))
        U += [(x0, z1), (x1, z1), (x1, z0), (x0, z0)]
    return np.array(V, f32), np.array(F), np.array(U, f32)


def tube(pts, r, seg=6):
    """a limb along points, r: one thickness or one a point"""
    P = np.asarray(pts, float)
    R = np.broadcast_to(np.asarray(r, float), (len(P),))
    T = np.gradient(P, axis=0)
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    side = np.cross(T, [.31, .2, .93])
    side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-9)
    up = np.cross(side, T)
    a = np.arange(seg) / seg * TAU
    V = (P[:, None] + (side[:, None] * np.cos(a)[None, :, None] + up[:, None] * np.sin(a)[None, :, None]) * R[:, None, None]).reshape(-1, 3)
    i = (np.arange(len(P) - 1)[:, None] * seg + np.arange(seg)[None]).reshape(-1)
    j = (np.arange(len(P) - 1)[:, None] * seg + (np.arange(seg)[None] + 1) % seg).reshape(-1)
    return V, np.stack([i, j, j + seg, i + seg], 1)


def heap(parts):
    """several (V, F) with faces of one size, as one"""
    n, V, F = 0, [], []
    for v, f in parts:
        V.append(v)
        F.append(np.asarray(f) + n)
        n += len(v)
    return np.concatenate(V), np.concatenate(F)


def frond(L, up, droop, turn, rng):
    """one date-palm leaf: a bowed rib and its leaflets, thin blades folded forward"""
    def spine(t):
        d = L * t
        return np.stack([d * np.cos(up) * (1 - .16 * t * t), d * np.sin(up) - L * .46 * droop * t ** 2.1, 0 * t], -1)
    t = np.linspace(0, 1, 9)
    rib = tube(spine(t), .07 * (1 - .82 * t), 4)
    n = 44
    t = np.linspace(.16, .995, n)
    p, q = spine(t), spine(np.minimum(t + .02, 1.02))
    f = (q - p) / np.maximum(np.linalg.norm(q - p, axis=1, keepdims=True), 1e-6)
    out = []
    for s in (-1, 1):
        l = L * .20 * np.sin(np.pi * np.clip(.10 + .86 * t, 0, 1)) ** .7 + .10 + rng.normal(0, .05, n)
        k = np.stack([0 * t, -.34 + rng.normal(0, .10, n), s * np.ones(n)], -1)
        way = f * .72 + k * .80
        way /= np.linalg.norm(way, axis=1, keepdims=True)
        tip = p + way * l[:, None]
        tip[:, 1] -= .10 * l * l
        w = f * (.055 + .03 * (1 - t))[:, None]
        mid = p * .45 + tip * .55 + np.array([0, .05, 0])
        V = np.stack([p - w, p + w, mid + w * .9, mid - w * .9, tip], 1).reshape(-1, 3)
        i = np.arange(n)[:, None] * 5
        out.append((V, np.concatenate([i + [0, 1, 2], i + [0, 2, 3], i + [3, 2, 4]])))
    V, F = heap(out)
    c, s = math.cos(turn), math.sin(turn)
    spin = lambda v: np.stack([v[:, 0] * c - v[:, 2] * s, v[:, 1], v[:, 0] * s + v[:, 2] * c], 1)
    return (spin(V), F), (spin(rib[0]), rib[1])


def palm(name, seed, M, h, lean, n, L, dates=True):
    rng = np.random.default_rng(seed)
    a = rng.random() * TAU
    t = np.linspace(0, 1, 26)
    way = lambda t: np.stack([math.cos(a) * lean * t ** 2, h * t, math.sin(a) * lean * t ** 2], -1)
    r = .42 * (1 + .55 * np.exp(-t * 14) - .20 * t + .55 * ss(.93, 1, t)) * (1 + .10 * ((np.arange(26) % 2) * 2 - 1))
    trunk = tube(way(t), r, 9)
    top = way(np.array([1.0]))[0]
    leaves, ribs, dry = [], [], []
    for i in range(n):
        q = i / n
        up = 1.35 - 1.95 * q ** .85 + rng.normal(0, .07)
        l, r1 = frond(L * (.72 + .36 * math.sin(math.pi * min(1, q + .25))) * rng.uniform(.9, 1.08), up, rng.uniform(.75, 1.35), i * 2.39996 + rng.normal(0, .15), rng)
        (dry if q > .90 else leaves).append((l[0] + top, l[1]))
        ribs.append((r1[0] + top, r1[1]))
    # old leaf bases bristle under the crown
    stubs = []
    for i in range(34):
        b, y = i * 2.4, 1 - .012 * i - .01
        c = way(np.array([y]))[0]
        d = np.array([math.cos(b), .9, math.sin(b)])
        stubs.append(tube([c + d * .2, c + d * .72], [.12, .05], 4))
    parts = [(*trunk, M['bark'], {'smooth': True}), (*heap(leaves), M['palm']), (*heap(ribs), M['rib']), (*heap(stubs), M['bark'])]
    if dry:
        parts.append((*heap(dry), M['dry']))
    if dates:
        balls = []
        for i in range(5):
            b = rng.random() * TAU
            e = top + np.array([math.cos(b) * .95, -.65, math.sin(b) * .95])
            balls.append(tube([top + [0, .1, 0], (top + e) / 2 + [0, .35, 0], e], .035, 4))
            for j in range(46):
                p = e + rng.normal(0, 1, 3) * [.20, .42, .20] + [0, -.35, 0]
                balls.append(tube([p, p + [0, -.14, 0]], [.07, .06], 4))
        parts.append((*heap(balls), M['date']))
    return mesh(name, parts)


def tree(name, seed, M, leaf, r, h, squash=.7):
    """a broad crown on a short trunk: sycamore figs, tamarisks, acacias"""
    rng = np.random.default_rng(seed)
    limbs, V, K = [], [], []
    limbs.append(tube([(0, 0, 0), (.15, h * .5, 0), (0, h, .1)], [.42, .30, .22], 7))
    heads = []
    for i in range(9):
        a, q = i * 2.4 + rng.random(), math.sqrt((i + .5) / 9)
        c = np.array([math.cos(a) * r * .68 * q, h + r * squash * (.75 - .55 * q * q) + rng.normal(0, .15), math.sin(a) * r * .68 * q])
        heads.append((c, r * rng.uniform(.40, .55)))
        limbs.append(tube([(0, h * .7, 0), c * [.5, .62, .5] + [0, h * .30, 0], c], [.16, .10, .05], 5))
    for c, s in heads:
        n = 620
        d = rng.normal(0, 1, (n, 3))
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        p = c + d * (s * rng.uniform(.62, 1.06, n) ** .6)[:, None] * [1, squash, 1]
        a, b = rng.normal(0, 1, (n, 3)), rng.normal(0, 1, (n, 3))
        w = .15 * r / 4
        V.append(np.stack([p + a * w, p + b * w, p - a * w * .8 - b * w * .5], 1).reshape(-1, 3))
    V = np.concatenate(V)
    shade = .75 + .45 * ss(h, h + r * squash * 1.5, V[:, 1])
    return mesh(name, [(V, np.arange(len(V)).reshape(-1, 3), leaf, {'col': np.repeat(shade[:, None], 3, 1)}), (*heap(limbs), M['bark'], {'smooth': True})])


def reeds(name, seed, M, n, spread, h):
    """papyrus: bare stems, each with its round mop of threads"""
    rng = np.random.default_rng(seed)
    st, hd = [], []
    for i in range(n):
        x, z, k = rng.normal(0, spread), rng.normal(0, spread * .5), h * rng.uniform(.62, 1.1)
        lx, lz = rng.normal(0, .10 * k), rng.normal(0, .06 * k)
        top = np.array([x + lx, k, z + lz])
        st.append(tube([(x, -.6, z), (x + lx * .4, k * .55, z + lz * .4), top], [.05, .042, .03], 3))
        m, r = 46, .52 * rng.uniform(.8, 1.2)
        d = rng.normal(0, 1, (m, 3))
        d[:, 1] = np.abs(d[:, 1]) * .8 - .25
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        q = rng.normal(0, .035, (m, 3))
        hd.append((np.stack([top + 0 * d, top + d * r * .7 + q, top + d * r + [0, -.12, 0], top + d * r * .7 - q], 1).reshape(-1, 3), np.arange(m * 4).reshape(-1, 4)))
    return mesh(name, [(*heap(st), M['reed']), (*heap(hd), M['mop'])])


def tuft(name, seed, mat, n, spread, h, w, ear=None):
    rng = np.random.default_rng(seed)
    p = np.stack([rng.uniform(-spread, spread, n), np.zeros(n), rng.uniform(-spread * .5, spread * .5, n)], 1)
    a, k = rng.random(n) * TAU, h * rng.uniform(.7, 1.15, n)
    d = np.stack([np.cos(a), 0 * a, np.sin(a)], 1)
    tip = p + d * (k * .28)[:, None] + np.stack([0 * k, k, 0 * k], 1)
    V = np.stack([p - d[:, [2, 1, 0]] * w, p + d[:, [2, 1, 0]] * w, tip], 1).reshape(-1, 3)
    parts = [(V, np.arange(3 * n).reshape(-1, 3), mat)]
    if ear:
        e = tip[::ear[1]]
        r = ear[2]
        parts.append((np.stack([e + [r, 0, 0], e + [0, r * 2.2, 0], e - [r, 0, 0], e - [0, r, 0]], 1).reshape(-1, 3), np.arange(4 * len(e)).reshape(-1, 4), ear[0]))
    return mesh(name, parts)


def house(M, w, h, d, white, rng, awning=True):
    """mud brick: walls that lean in, a parapet, small high windows, a painted door, a roof to sleep on"""
    wall = M['lime'] if white else M['mud']
    V, F, U = slabs([(-w / 2, w / 2, 0, h, -d / 2, d / 2)], .035)
    parts = [(V, F, wall, {'uv': U})]
    q = .035 * h
    a, b = w / 2 - q, d / 2 - q
    V, F, U = slabs([(-a - .05, a + .05, h - .05, h + .7, b - .32, b + .05), (-a - .05, a + .05, h - .05, h + .7, -b - .05, -b + .32), (-a - .05, -a + .32, h - .05, h + .7, -b, b), (a - .32, a + .05, h - .05, h + .7, -b, b)])
    parts.append((V, F, wall, {'uv': U}))
    beams, holes, wood = [], [], []
    for i in range(int(w / .85)):
        x = -a + .5 + i * .85
        if x < a - .2:
            beams.append((x - .10, x + .10, h - .55, h - .36, b - .1, b + .55))
    for i in range(max(1, int(w / 2.6))):
        x = -a + (i + .5) * 2 * a / max(1, int(w / 2.6))
        y = h * .66
        z = d / 2 - .035 * y
        holes.append((x - .42, x + .42, y - .42, y + .42, z - .30, z + .03))
        wood += [(x + k - .045, x + k + .045, y - .42, y + .42, z - .02, z + .08) for k in (-.24, 0, .24)]
        wood.append((x - .55, x + .55, y + .42, y + .56, z - .05, z + .13))
    x = rng.uniform(-.25, .25) * w
    holes.append((x - .75, x + .75, 0, 2.55, d / 2 - .4, d / 2 - .02))
    wood += [(x - .95, x - .75, 0, 2.7, d / 2 - .2, d / 2 + .08), (x + .75, x + .95, 0, 2.7, d / 2 - .2, d / 2 + .08), (x - 1.05, x + 1.05, 2.55, 2.8, d / 2 - .2, d / 2 + .12)]
    parts += [(*slabs(beams)[:2], M['wood']), (*slabs(holes)[:2], M['dark']), (*slabs(wood)[:2], M['wood'])]
    if white:
        V, F, U = slabs([(-w / 2 - .02, w / 2 + .02, .0, .75, -d / 2 - .02, d / 2 + .02)], .035)
        parts.append((V, F, M['ochre'], {'uv': U}))
    # the stair up the side
    steps = [(w / 2 - .1, w / 2 + 1.3, 0, h * (i + 1) / 9, d / 2 - .4 - (i + 1) * (d - .8) / 9, d / 2 - .4 - i * (d - .8) / 9) for i in range(9)]
    V, F, U = slabs(steps)
    parts.append((V, F, wall, {'uv': U}))
    if awning:
        W, D, y = a * .72, b * .8, h + 2.7
        X, Z = np.meshgrid(np.linspace(-W, W, 15), np.linspace(-D, D, 7))
        Y = y - .45 * (1 - (X / W) ** 2) * (1 - .5 * (Z / D) ** 2) + .05 * np.sin(X * 3)
        V = np.stack([X, Y, Z], -1).reshape(-1, 3)
        i = (np.arange(6)[:, None] * 15 + np.arange(14)[None]).reshape(-1)
        col = np.where((np.floor((X + W) / .62).astype(int) % 2 == 0).reshape(-1, 1), (.70, .62, .48), (.46, .12, .06) if rng.random() < .5 else (.08, .19, .33))
        parts.append((V, np.stack([i, i + 1, i + 16, i + 15], 1), M['cloth'], {'col': col, 'smooth': True}))
        parts.append((*heap([tube([(sx * W, h, sz * D), (sx * W, y, sz * D)], .06, 5) for sx in (-1, 1) for sz in (-1, 1)]), M['wood']))
    return mesh('house', parts)


def ewer(s):
    p = [(0, .02), (.28, 0), (.52, .35), (.60, .85), (.46, 1.35), (.22, 1.6), (.20, 1.75), (.28, 1.85)]
    a = np.arange(12) / 12 * TAU
    V = np.concatenate([np.stack([r * np.cos(a), np.full(12, y), r * np.sin(a)], 1) for r, y in p]) * s
    F = [(i * 12 + j, (i + 1) * 12 + j, (i + 1) * 12 + (j + 1) % 12, i * 12 + (j + 1) % 12) for i in range(len(p) - 1) for j in range(12)]
    return V, np.array(F)


def person(kind):
    """a little figure two units high: brown skin, white linen, black hair. kind: 0 with a jar on the head, 1 with a staff, 2 stooping"""
    walk = .22 if kind != 2 else .12
    bend = .55 if kind == 2 else .04
    hip = np.array([0, 1.0, 0])
    neck = hip + [0, .58 * math.cos(bend), .58 * math.sin(bend)]
    head = neck + [0, .20 * math.cos(bend), .20 * math.sin(bend) + .02]

    def f(p):
        d = S.bar(p, hip, neck, .15, .17)
        d = S.smin(d, S.bar(p, neck + [-.17, -.06, 0], neck + [.17, -.06, 0], .085), .06)
        d = S.smin(d, S.egg(p, head, (.115, .145, .13)), .03)
        for s in (-1, 1):
            d = S.smin(d, S.bar(p, hip + [s * .09, 0, 0], (s * .10, .05, s * walk), .11, .055), .03)
            d = S.smin(d, S.bar(p, (s * .10, .04, s * walk), (s * .10, .03, s * walk + .13), .05), .03)
        arms = {0: [((.19, -.05, 0), (.34, .20, .05), (.12, .42, .03)), ((-.19, -.05, 0), (-.27, -.36, .02), (-.25, -.62, .10))],
                1: [((.19, -.05, 0), (.30, -.32, .08), (.32, -.22, .36)), ((-.19, -.05, 0), (-.27, -.36, -.02), (-.25, -.62, -.10))],
                2: [((.19, -.05, 0), (.22, -.38, .20), (.12, -.62, .34)), ((-.19, -.05, 0), (-.22, -.38, .20), (-.12, -.62, .34))]}[kind]
        for q in arms:
            q = [neck + np.array(v) for v in q]
            d = np.minimum(d, np.minimum(S.bar(p, q[0], q[1], .058, .045), S.bar(p, q[1], q[2], .045, .038)))
        k = S.bar(p, hip + [0, .05, 0], (0, .52, .02), .165, .26)
        k = S.smax(k, .50 - p[:, 1], .02)
        d = np.minimum(d, k)
        hair = S.smax(S.egg(p, head + [0, .03, -.025], (.150, .165, .160)), p[:, 2] - head[2] - .06, .02)
        d = np.minimum(d, hair)
        if kind == 0:
            d = np.minimum(d, S.smin(S.egg(p, head + [0, .40, 0], (.20, .24, .20)), S.bar(p, head + [0, .16, 0], head + [0, .70, 0], .09, .08), .05))
        if kind == 1:
            d = np.minimum(d, S.bar(p, neck + [.32, -1.55, .37], neck + [.32, .30, .37], .028))
        return d
    V, F, N = S.mesh(f, (-.6, -.05, -.6), (.6, 2.7, 1.3), .045)
    y = V[:, 1]
    skin, linen, black, clay = np.array((.24, .115, .055)), np.array((.78, .72, .60)), np.array((.02, .017, .015)), np.array((.42, .20, .09))
    c = np.tile(skin, (len(V), 1))
    r = np.hypot(V[:, 0], V[:, 2])
    kilt = (y > .48) & (y < 1.06) & (np.abs(V[:, 0]) < .30) & (np.abs(S.bar(V, hip + [0, .05, 0], (0, .52, .02), .165, .26)) < .05)
    c[kilt] = linen
    c[(np.abs(S.egg(V, head + [0, .03, -.025], (.150, .165, .160))) < .035) & (V[:, 2] < head[2] + .055)] = black
    if kind == 0:
        c[y > head[1] + .19] = clay
    if kind == 1:
        c[r > .30 + .10 * (V[:, 2] < .25)] = np.where((np.abs(V[r > .30 + .10 * (V[:, 2] < .25), 0] - .32) < .05)[:, None], (.10, .05, .025), c[r > .30 + .10 * (V[:, 2] < .25)])
    return V, F, c


def ox():
    def f(p):
        q = p.copy()
        q[:, 0] = np.abs(q[:, 0])
        d = S.bar(p, (0, 1.05, -.8), (0, 1.12, .55), .42, .40)
        d = S.smin(d, S.egg(p, (0, 1.42, .45), (.20, .22, .30)), .15)
        d = S.smin(d, S.bar(p, (0, 1.2, .7), (0, 1.35, 1.25), .27, .17), .15)
        d = S.smin(d, S.bar(p, (0, 1.42, 1.25), (0, 1.12, 1.68), .16, .10), .06)
        for z in (-.95, .55):
            d = S.smin(d, S.bar(q, (.24, .9, z), (.24, .02, z + .04), .13, .06), .08)
        d = np.minimum(d, S.rope(q, [(.10, 1.52, 1.2), (.34, 1.62, 1.22), (.46, 1.92, 1.2), (.36, 2.2, 1.14)], [.05, .045, .035, .015]))
        return np.minimum(d, S.rope(p, [(0, 1.3, -1.2), (0, 1.1, -1.36), (.03, .5, -1.38)], [.04, .03, .05]))
    V, F, N = S.mesh(f, (-.7, -.05, -1.6), (.7, 2.4, 1.9), .055)
    return V, F


def pyramid(cx, cz, base, high, turn, M, cap=.075, y0=None):
    """cased in fine white limestone, its point sheathed in gold"""
    y0 = float(land(cx, cz)) - 2.5 if y0 is None else y0
    c, s, h = math.cos(turn), math.sin(turn), base / 2
    k = 1 - cap
    P = lambda u, v, t: (cx + (u * c + v * s) * h * (1 - t), y0 + high * t, cz + (-u * s + v * c) * h * (1 - t))
    cor = [(-1, 1), (1, 1), (1, -1), (-1, -1)]
    V, F, U, A, B, W = [], [], [], [], [], []
    for i in range(4):
        a, b = cor[i], cor[(i + 1) % 4]
        n = len(V)
        V += [P(*a, 0), P(*b, 0), P(*b, k), P(*a, k)]
        F.append((n, n + 1, n + 2, n + 3))
        sl = math.hypot(high, h)
        U += [(0, 0), (base, 0), (base / 2 + h * cap, sl * k), (base / 2 - h * cap, sl * k)]
        n = len(A)
        A += [P(*a, k), P(*b, k), P(*b, .9995), P(*a, .9995)]
        B.append((n, n + 1, n + 2, n + 3))
    return mesh('pyramid', [(V, F, M['casing'], {'uv': np.array(U) + 37 * RND.random(2)}), (A, B, M['cap'])])


def hull(L, w, rise, high=.8):
    """a boat of bundled papyrus or planks: both ends curl up"""
    n, m = 30, 9
    t, a = np.linspace(-1, 1, n), np.linspace(-1, 1, m)
    T, A = np.meshgrid(t, a, indexing='ij')
    W = w * np.maximum(1 - np.abs(T) ** 2.4, .03) ** .75
    Y0 = rise * np.abs(T) ** 3.0
    X, Z = T * L / 2 * (1 - .06 * np.abs(T) ** 6), W * np.sin(A * math.pi / 2)
    Y = Y0 - high * np.maximum(W / w, .22) * np.cos(A * math.pi / 2)
    V = np.stack([X, Y, Z], -1).reshape(-1, 3)
    i = (np.arange(n - 1)[:, None] * m + np.arange(m - 1)[None]).reshape(-1)
    F = np.stack([i, i + 1, i + m + 1, i + m], 1)
    D = np.concatenate([V, V * [.985, 1, .90] + [0, .06, 0]])
    return D, np.concatenate([F, F[:, ::-1] + len(V)])


# ---- the scene -------------------------------------------------------------------------------------------------

def build(work):
    M = {
        'land': material('land', None, .92, noise=.16, scale=.35, bump=.10),
        'mud': material('mud', (.44, .285, .155), .92, noise=.16, scale=1.3, bump=.05),
        'lime': material('lime', (.74, .65, .50), .9, noise=.10, scale=1.1, bump=.03),
        'ochre': material('ochre', (.42, .12, .05), .9, noise=.12, scale=1.5),
        'stone': material('stone', (.62, .44, .245), .85, noise=.12, scale=.7, bump=.04, courses=(1.15, 2.6)),
        'pave': material('pave', (.66, .50, .30), .85, noise=.14, scale=.6, courses=(2.2, 3.1)),
        'casing': material('casing', (.66, .485, .285), .6, noise=.13, scale=.035, courses=(1.55, 3.4)),
        'gold': material('gold', (1.0, .62, .20), .24, metal=1),
        'cap': material('cap', (1.0, .60, .18), .30, metal=1, glow=.9),
        'bark': material('bark', (.20, .125, .065), .95, noise=.25, scale=3),
        'palm': material('palm', (.085, .145, .030), .55, noise=.20, scale=.8, thin=.35),
        'dry': material('dry', (.40, .27, .11), .8, thin=.25),
        'rib': material('rib', (.24, .24, .07), .6),
        'date': material('date', (.46, .16, .035), .5),
        'reed': material('reed', (.10, .17, .045), .6, thin=.2),
        'mop': material('mop', (.20, .25, .065), .7, thin=.45),
        'fig': material('fig', (.055, .105, .028), .6, noise=.2, scale=1, thin=.35),
        'tam': material('tam', (.12, .15, .06), .7, noise=.2, scale=1, thin=.35),
        'barley': material('barley', (.56, .37, .115), .7, thin=.4),
        'emmer': material('emmer', (.17, .26, .055), .7, thin=.4),
        'flax': material('flax', (.13, .22, .09), .7, thin=.4),
        'bloom': material('bloom', (.22, .27, .62), .6, thin=.3),
        'onion': material('onion', (.075, .165, .06), .6, thin=.3),
        'wood': material('wood', (.17, .085, .036), .8),
        'dark': material('dark', (.022, .014, .010), .95),
        'cloth': material('cloth', None, .9, thin=.45),
        'clay': material('clay', (.40, .19, .085), .75, noise=.1, scale=2),
        'skin': material('skin', None, .75),
        'ox': material('ox', None, .75),
        'paint': material('paint', None, .85, picture=os.path.join(work, 'm-wall.png')),
        'sphinx': material('sphinx', None, .86, noise=.13, scale=.55, bump=.09, strata=.10),
        'granite': material('granite', (.26, .125, .085), .45, noise=.2, scale=4),
    }
    # the land: green up to the edge of the flood, then sand. The near part belongs to both pictures
    def colours(V):
        x, z = V[:, 0], V[:, 2]
        d = SHORE - z + 2.5 * look(BIG, x, 0 * z + 7, 420)
        n, m = look(BIG, x, z, 300), look(FINE, x, z, 120)
        sand = np.array((.63, .425, .215)) * (1 + .10 * n + .05 * m)[:, None]
        sand = sand + (np.array((.74, .54, .32)) - sand) * np.clip(.35 * n + .2, 0, 1)[:, None]
        soil = np.array((.135, .090, .048)) * (1 + .12 * m)[:, None]
        grass = np.array((.115, .150, .040)) * (1 + .18 * m + .15 * n)[:, None]
        green = soil + (grass - soil) * np.clip(.55 + .45 * m, 0, 1)[:, None]
        wet = np.array((.105, .070, .040))
        c = wet + (green - wet) * ss(.2, 2.6, d)[:, None]
        edge = ss(44, 60, d + 7 * n + 3 * m)
        c = c + (sand - c) * edge[:, None]
        e = np.hypot((x - COURT[0]) / 1.25, z - COURT[1])
        return c + (np.array((.62, .43, .22)) - c) * ((1 - ss(40, 54, e + 3 * m)) * (d > 22))[:, None]
    zs = np.concatenate([np.linspace(-112, -124, 25), np.linspace(-124.6, -180, 80), np.linspace(-181.5, -262, 55)])
    V, F = grid(np.concatenate([np.linspace(-900, -262, 90), np.linspace(-260, 260, 420), np.linspace(262, 900, 90)]), zs, land)
    WHERE['both'].objects.link(bpy.data.objects.new('near', mesh('near', [(V, F, M['land'], {'col': colours(V), 'smooth': True})])))
    V, F = grid(np.linspace(-1900, 1900, 520), -256 - 1700 * np.linspace(0, 1, 210) ** 1.7, land)
    put(mesh('farther', [(V, F, M['land'], {'col': colours(V), 'smooth': True})]), layer='sand')
    # pyramids: three great ones, three little ones for the queens, and the causeway that climbs to the middle one
    put(pyramid(-138, -560, 142, 90, .62, M), layer='sand')
    put(pyramid(118, -690, 134, 88, .62, M), layer='sand')
    put(pyramid(262, -770, 76, 46, .62, M), layer='sand')
    for x, z in ((-36, -590), (-26, -616), (-15, -642)):
        put(pyramid(x, z, 21, 13.5, .62, M, .0701), layer='sand')
    for x, z in ((206, -668), (228, -690)):
        put(pyramid(x, z, 19, 12, .62, M, .0701), layer='sand')
    for a, b, w, h in (((58, -262), (108, -628), 4.2, 3.4), ((-190, -470), (-160, -512), 4.2, 3.0)):
        n = 40
        P = [np.array(a) + (np.array(b) - np.array(a)) * i / n for i in range(n + 1)]
        q = np.array([-(b[1] - a[1]), b[0] - a[0]]) / math.hypot(b[0] - a[0], b[1] - a[1]) * w
        V, U = [], []
        for i, p in enumerate(P):
            y = float(land(*p))
            for s, k in ((-1, -3), (-1, h), (1, h), (1, -3)):
                V.append((p[0] + s * q[0], y + k, p[1] + s * q[1]))
        F = [(i * 4 + j, i * 4 + j + 1, i * 4 + j + 5, i * 4 + j + 4) for i in range(n) for j in range(3)]
        U = [u for i in range(n) for j in range(3) for u in ((i * 9.5, j * 3), (i * 9.5, j * 3 + 3), (i * 9.5 + 9.5, j * 3 + 3), (i * 9.5 + 9.5, j * 3))]
        put(mesh('causeway', [(V, F, M['stone'], {'uv': U})]), layer='sand')
    # temples at the feet of the pyramids
    for x, z, w, h, d, t in ((-84, -508, 36, 7, 20, .62), (152, -640, 34, 7, 18, .62)):
        y = float(land(x, z)) - 1
        V, F, U = slabs([(-w / 2, w / 2, 0, h, -d / 2, d / 2), (-w / 2 - 1, w / 2 + 1, h, h + 1, -d / 2 - 1, d / 2 + 1), (-w * .3, w * .3, h, h + 3.5, -d * .3, d * .3)], .02)
        put(mesh('shrine', [(V, F, M['stone'], {'uv': U})]), (x, y, z), t, layer='sand')

    # the Sphinx in its court
    z = np.load(os.path.join(work, 'sphinx.npz'))
    sx, sz, yaw, K = 31.0, -196.0, .40, 1.28
    sy = float(land(sx, sz)) - .15
    me = mesh('sphinx', [(z['V'], z['F'], M['sphinx'], {'col': z['C'], 'smooth': True})])
    put(me, (sx, sy, sz), yaw, K)
    walls = [(-15.5, 15.5, 0, 6.2, -33, -31), (-15.5, -13.7, 0, 6.2, -31, 6), (13.7, 15.5, 0, 6.2, -31, 6)]
    V, F, U = slabs(walls, .03)
    put(mesh('court', [(V, F, M['mud'], {'uv': U})]), (sx, sy, sz), yaw, K)
    # the stela Thutmose set up between the paws, and an altar before it
    a = np.linspace(0, math.pi, 9)
    prof = [(-1.15, 0), (1.15, 0)] + [(1.15 * math.cos(v), 3.3 + .75 * math.sin(v)) for v in a]
    V = np.array([(x, y, s * .22) for s in (1, -1) for x, y in prof])
    n = len(prof)
    face = [(0, i, i + 1) for i in range(1, n - 1)] + [(n, n + i + 1, n + i) for i in range(1, n - 1)]
    rim = [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    put(mesh('stela', [(V, face, M['granite']), (V, rim, M['granite'])]), (sx + math.sin(yaw) * 7.4 * K, sy, sz + math.cos(yaw) * 7.4 * K), yaw, K)
    # the paved way down to the landing, a pair of gold-tipped obelisks, a row of small rams' plinths on each side
    paw = np.array([sx + math.sin(yaw) * 25 * K, sz + math.cos(yaw) * 25 * K])
    quay = np.array([49.0, SHORE + .5])
    way = quay - paw
    L = math.hypot(*way)
    way /= L
    side = np.array([way[1], -way[0]])
    V, U, F = [], [], []
    for i in range(31):
        p = paw + way * L * i / 30
        y = max(float(land(*p)) + .16, WATER + 2.0)
        for s in (-3.4, 3.4):
            V.append((p[0] + side[0] * s, y, p[1] + side[1] * s))
        if i:
            F.append((2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i))
            U += [(0, (i - 1) * L / 30), (6.8, (i - 1) * L / 30), (6.8, i * L / 30), (0, i * L / 30)]
    put(mesh('way', [(V, F, M['pave'], {'uv': U})]))
    turn = -math.atan2(way[0], way[1])
    V, F, U = slabs([(-8.5, 8.5, WATER - 2, WATER + 2.35, -7, .8)] + [(-3.4, 3.4, WATER - 2, WATER + 2.35 - .42 * (i + 1), .8 + i * .55, 1.35 + i * .55) for i in range(5)])
    put(mesh('quay', [(V, F, M['stone'], {'uv': U})]), (quay[0], 0, quay[1]), -turn)
    for s in (-1, 1):
        b = quay - way * 3.4 + side * s * 5.8
        y = WATER + 2.35
        V, F, U = slabs([(-1.35, 1.35, 0, .9, -1.35, 1.35)])
        ob, of, ou = slabs([(-.78, .78, .9, 12.6, -.78, .78)], .022)
        q = .78 - .022 * 11.7
        tip = [(-q, 12.6, q), (q, 12.6, q), (q, 12.6, -q), (-q, 12.6, -q), (0, 14.0, 0)]
        put(mesh('obelisk', [(V, F, M['stone'], {'uv': U}), (ob, of, M['granite']), (tip, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], M['gold'])]), (b[0], y, b[1]), -turn)
        for i in range(6):
            p = paw + way * L * (i + .7) / 7.4 + side * s * 5.0
            y = float(land(*p)) - .1
            V, F, U = slabs([(-.8, .8, 0, 1.0, -1.3, 1.3)], .03)
            f = lambda p: S.smin(S.smin(S.bar(p, (0, 1.45, -.8), (0, 1.65, .4), .44, .40), S.bar(p, (0, 1.7, .5), (0, 2.25, .85), .34, .30), .2), S.bar(p, (0, 2.3, .95), (0, 2.05, 1.35), .22, .13), .08)
            if (s, i) == (-1, 0):
                rv, rf, _ = S.mesh(f, (-.8, .7, -1.5), (.8, 2.9, 1.7), .10)
            put(mesh('ram', [(V, F, M['stone'], {'uv': U}), (rv, rf, M['pave'], {'smooth': True})]), (p[0], y, p[1]), -turn)

    # a painted gate with its flags, on the right
    T = lambda x: (x[0], x[1], 0, x[2], x[3], x[4])
    V, F, U = slabs([T((-9.4, -1.9, 13.5, -1.9, 1.9)), T((1.9, 9.4, 13.5, -1.9, 1.9)), (-1.95, 1.95, 7.4, 10.0, -1.5, 1.5)], .045)
    C, G, W = slabs([(-9.1, -2.2, 13.4, 14.5, -1.75, 1.75), (2.2, 9.1, 13.4, 14.5, -1.75, 1.75), (-2.2, 2.2, 10.0, 10.8, -1.7, 1.7)], -.18)
    poles, flags = [], []
    for i, x in enumerate((-7.6, -3.7, 3.7, 7.6)):
        poles.append(tube([(x, 0, 2.3), (x, 18.6, 2.0)], [.17, .09], 6))
        X, Y = np.meshgrid(np.linspace(0, 3.4, 9), np.linspace(0, .9, 3))
        fv = np.stack([x + X, 17.2 + Y - .10 * X + .12 * np.sin(X * 2.4 + i), 2.0 + .35 * np.sin(X * 1.9 + i)], -1).reshape(-1, 3)
        j = (np.arange(2)[:, None] * 9 + np.arange(8)[None]).reshape(-1)
        flags.append((fv, np.stack([j, j + 1, j + 10, j + 9], 1), M['cloth'], {'col': [(.55, .07, .045), (.80, .72, .56), (.05, .15, .38), (.55, .07, .045)][i], 'smooth': True}))
    gate = mesh('gate', [(V, F, M['paint'], {'uv': U / 8.6}), (C, G, M['ochre'], {'uv': W}), (*heap(poles), M['wood'])] + flags)
    put(gate, (92, float(land(92, -156)) - .3, -156), -.42)
    V, F, U = slabs([(-14, 14, 0, 7.4, -30, -2)], .02)
    put(mesh('hall', [(V, F, M['stone'], {'uv': U})]), (92, float(land(92, -156)) - .3, -156), -.42)

    # the village: mud brick, one or two whitewashed, jars and awnings
    rng = np.random.default_rng(21)
    homes = [(-66, 26, .30), (-57, 17, .16), (-55.5, 31, -.1), (-46, 25, .05), (-37, 18, -.12), (-35, 31, .2), (-27.5, 26, -.05), (-73, 15, .42), (-47, 38, .1), (108, 14, -.4), (118, 22, -.25), (128, 15, -.5), (-168, 22, .5), (-178, 30, .4), (190, 25, -.5), (201, 18, -.55), (-128, 33, .4)]
    for i, (x, d, t) in enumerate(homes):
        w, h, dd = rng.uniform(6.2, 8.6), rng.uniform(4.2, 5.2) * (1.42 if i in (3, 6, 10) else 1), rng.uniform(5.4, 7.2)
        zc = SHORE - d
        put(house(M, w, h, dd, i in (1, 4, 6, 10), rng, i % 5 != 2), (x, float(land(x, zc)) - .25, zc), t)
        jars = [ewer(rng.uniform(.8, 1.15)) for _ in range(rng.integers(2, 5))]
        jars = [(v + [w * rng.uniform(-.42, .42), 0, dd / 2 + rng.uniform(.5, 1.1)], f) for v, f in jars]
        put(mesh('jars', [(*heap(jars), M['clay'], {'smooth': True})]), (x, float(land(x, zc + dd / 2)) - .05, zc), t)

    # palms in groves, broad trees, bushes
    palms = [palm('palm%d' % i, 40 + i, M, h, l, n, L) for i, (h, l, n, L) in enumerate([(15.5, 2.2, 38, 5.6), (12.5, 1.4, 36, 5.3), (17.5, 3.4, 40, 5.8), (10.0, .9, 34, 5.0), (14.0, 4.6, 36, 5.6), (7.0, .4, 30, 4.8), (18.8, 1.2, 40, 5.6)])]
    trees = [tree('fig0', 3, M, M['fig'], 4.0, 2.6), tree('fig1', 4, M, M['fig'], 3.2, 2.2, .8), tree('tam0', 5, M, M['tam'], 2.6, 1.4, .8), tree('tam1', 6, M, M['tam'], 1.7, .5, .75)]
    free = lambda x, z, r: all(math.hypot(x - hx, z - SHORE + hd) > r + 4.6 for hx, hd, _ in homes) and not (4 < x < 46 and z > -232) and math.hypot(x - 92, z + 160) > 13 + r and abs((x - quay[0]) - (z - quay[1]) * way[0] / way[1]) > r + 6.5 and not (-14 < x < -4 and z > -124)
    groves = [(-150, 18, 7), (-118, 13, 7), (-96, 28, 8), (-80, 24, 4), (-50, 10, 3), (-44, 47, 5), (-62, 44, 5), (-22, 13, 4), (-15, 30, 5), (-2, 13, 3), (0, 40, 3), (57, 34, 4), (63, 12, 3), (74, 20, 5), (76, 44, 5), (104, 40, 5), (112, 6, 3), (138, 12, 7), (160, 30, 7), (-190, 12, 6), (-215, 30, 8), (185, 10, 6), (222, 26, 8)]
    for s in (-1, 1):
        groves += [(s * (250 + 26 * i + RND.uniform(-9, 9)), RND.uniform(6, 44), 6 + int(RND.integers(5))) for i in range(18)]
    for x, d, n in groves:
        for _ in range(n):
            for _ in range(20):
                a, b = x + RND.normal(0, 5.0), SHORE - max(3.5, d + RND.normal(0, 4.5))
                if free(a, b, 1):
                    k = RND.uniform(.82, 1.08)
                    put(palms[RND.integers(len(palms))], (a, float(land(a, b)) - .35, b), RND.random() * TAU, (k, k, k * RND.uniform(.92, 1.08)))
                    break
    for _ in range(170):
        x, d = RND.normal(0, 190), RND.uniform(4, 56)
        z = SHORE - d
        if free(x, z, 3.0):
            put(trees[RND.choice(4, p=(.16, .16, .30, .38))], (x, float(land(x, z)) - .2, z), RND.random() * TAU, RND.uniform(.75, 1.2))
    for x, d, k in ((-1, 40, 0), (5, 33, 2), (13, 29.5, 3), (20, 27, 3), (28, 26.5, 3), (37, 27, 2), (9.5, 31, 3), (62, 40, 1)):
        put(trees[k], (x, float(land(x, SHORE - d)) - .2, SHORE - d), x, .8)

    # papyrus along the water, thick and thin, open at the landings
    clumps = [reeds('reeds%d' % i, 60 + i, M, 20, .95, h) for i, h in enumerate((4.6, 3.8, 5.2, 3.2))]
    for x in np.arange(-420, 420, .95):
        d = -1.9 + 1.5 * RND.random() + (RND.random() < .35) * 1.4
        thick = look(BIG, x * 1.0, 3.0, 95) + .35 * look(FINE, x, 9.0, 60)
        if thick < -.15 or -44 < x < -30 or -15 < x < -1 or abs(x - quay[0]) < 10.5:
            continue
        put(clumps[RND.integers(4)], (x + RND.normal(0, .5), WATER - .1 + max(0, d) * .3, SHORE - d), RND.random() * TAU, RND.uniform(.65, 1.05) * (.72 + .28 * min(1, thick + .4)))

    # crops in narrow plots
    crops = {'barley': [tuft('barley%d' % i, 80 + i, M['barley'], 60, .85, 1.25, .028) for i in range(2)], 'emmer': [tuft('emmer%d' % i, 84 + i, M['emmer'], 56, .85, 1.05, .030) for i in range(2)],
             'flax': [tuft('flax%d' % i, 88 + i, M['flax'], 60, .85, 1.15, .020, (M['bloom'], 5, .040)) for i in range(2)], 'onion': [tuft('onion%d' % i, 92 + i, M['onion'], 30, .75, .62, .045) for i in range(2)]}
    x = -330.0
    plots = []
    while x < 330:
        w = RND.uniform(11, 22)
        d = 4.6 + RND.uniform(0, 1.2)
        while d < 47:
            dd = RND.uniform(6.5, 12)
            plots.append((x, x + w, d, min(d + dd, 51), ['barley', 'emmer', 'flax', 'barley', 'onion', 'emmer', None][RND.integers(7)]))
            d += dd + 1.1
        x += w + 1.2
    n = 0
    for x0, x1, d0, d1, kind in plots:
        if kind is None:
            continue
        near = abs(x0 + x1) < 280
        sx1, sz1 = (1.25, .85) if near else (2.0, 1.5)
        for a in np.arange(x0 + .6, x1 - .4, sx1):
            for d in np.arange(d0 + .4, d1 - .2, sz1):
                u, v = a + RND.normal(0, .12), SHORE - d + RND.normal(0, .06)
                if any(abs(u - hx) < 5.6 and abs(v - SHORE + hd) < 5.2 for hx, hd, _ in homes) or abs((u - quay[0]) - (v - quay[1]) * way[0] / way[1]) < 5.6 or math.hypot(u - 92, v + 156) < 12 or math.hypot((u - COURT[0]) / 1.25, v - COURT[1]) < 50 + 5 * float(look(FINE, u, v, 120)):
                    continue
                k = RND.uniform(.8, 1.1) * (1 if near else 1.5)
                put(crops[kind][RND.integers(2)], (u, float(land(u, v)) - .05, v), RND.choice([0, math.pi]) + RND.normal(0, .15), k)
                n += 1
    print('tufts', n, flush=True)

    # people about their evening, oxen at the water, boats drawn up
    folk = [person(k) for k in range(3)]
    folk = [mesh('folk%d' % i, [(v, f, M['skin'], {'col': c, 'smooth': True})]) for i, (v, f, c) in enumerate(folk)]
    for k, x, d, t in ((0, -37.5, 2.6, 2.9), (0, -35.6, 4.4, 2.7), (1, -31.5, 8.2, -.6), (2, -9.5, 15.4, 1.1), (2, -6.2, 17.2, -.9), (2, 12.4, 11.0, 1.4), (1, 16.5, 13.2, -1.0), (2, 20.0, 9.4, .6), (1, 46.4, 3.2, .2), (1, 51.3, 3.8, -.4), (0, 48.4, 18, 0), (0, 49.8, 21, .1), (1, 40, 52, .5), (1, 42.8, 53, -.3), (0, -52, 8.5, 1.4), (1, 70, 6, -.7), (1, 94, 25, 0), (0, 98, 24, .3), (1, -2.8, 2.6, -1.3)):
        z = SHORE - d
        y = float(land(x, z)) if abs(x - 48.8) > 4 or d > 8 else WATER + 2.35
        put(folk[k], (x, y + (.12 if 38 < x < 52 and d > 8 else 0), z), t, 1.08)
    v, f = ox()
    herd = [mesh('ox%d' % i, [(v, f, M['ox'], {'col': c, 'smooth': True})]) for i, c in enumerate(((.42, .22, .105), (.66, .55, .42), (.17, .085, .045)))]
    for i, x, d, t in ((0, -12.6, .6, .35), (1, -9.6, .9, -.15), (2, -6.4, .5, .5), (1, -4.4, 4.6, 2.2), (0, 84, 1.0, .3), (1, 87.5, 1.4, -.4)):
        put(herd[i], (x, float(land(x, SHORE - d)), SHORE - d), t, 1.35)
    skiff = hull(8.2, .85, 1.9, .5)
    big = hull(15, 1.8, 2.6, .9)
    for x, d, t in ((-41, -3.2, .5), (-34.5, -3.6, -.3), (-31.6, -2.2, 1.2), (66, -3.2, .2), (112, -3, -.4)):
        put(mesh('skiff', [(*skiff, M['dry'], {'smooth': True})]), (x, WATER + .35, SHORE - d), t)
    # the river boats: sail rolled up under its yard, a cabin hung with striped cloth, lines from the mast head
    t = np.linspace(-1, 1, 41)
    ties = np.abs(np.sin(t * math.pi * 4))
    roll = tube(np.stack([t * 3.7, 10.42 - .10 * ties, .16 + 0 * t], 1), .15 + .13 * ties * np.sqrt(np.maximum(1 - t ** 2, .02)), 8)
    rig = heap([tube([(0, 12.5, 0), (x, y, 0)], .035, 4) for x, y in ((-6.9, 2.0), (6.9, 2.0), (-3.7, 10.5), (3.7, 10.5))] + [tube([(6.2, 2.9, .5), (7.0, -.6, 1.3)], .09, 5)])
    spars = heap([tube([(0, 0, 0), (0, 12.6, 0)], [.17, .10], 7), tube([(-3.9, 10.6, .12), (0, 10.8, .12), (3.9, 10.6, .12)], .09, 6)])
    cabin = [(*slabs([(-5.3 + .4 * i, -5.3 + .4 * (i + 1), .1, 1.75, -.95, .95)], .01)[:2], M['cloth'], {'col': (.46, .10, .05) if i % 2 else (.72, .62, .44)}) for i in range(8)]
    cabin.append((*slabs([(-5.6, -1.8, 1.75, 1.95, -1.15, 1.15)], .04)[:2], M['cloth'], {'col': (.60, .46, .26)}))
    for x, d, a in ((36.0, -3.6, .06), (-86, -4, .3), (128, -4, -.2)):
        put(mesh('barque', [(*big, M['wood'], {'smooth': True}), (*spars, M['wood']), (*rig, M['wood']), (*roll, M['cloth'], {'col': (.70, .62, .46), 'smooth': True}), *cabin]), (x, WATER + .55, SHORE - d), a)


def light(work):
    sc = bpy.context.scene
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy, sun.color, sun.angle = 9 * math.pi, (1, .58, .27), .02
    o = bpy.data.objects.new('sun', sun)
    sc.collection.objects.link(o)
    from mathutils import Vector
    o.rotation_euler = Vector((SUN[0], -SUN[2], SUN[1])).to_track_quat('Z', 'Y').to_euler()
    E = np.minimum(np.load(os.path.join(work, 'sky.npy')), 2.6)
    H, W, _ = E.shape
    im = bpy.data.images.new('sky', W, H, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    A = np.ones((H, W, 4), f32)
    A[..., :3] = E[::-1]
    im.pixels.foreach_set(A.reshape(-1))
    w = bpy.data.worlds.new('w')
    sc.world = w
    N, k = links(w)
    t = N.new('ShaderNodeTexEnvironment')
    t.image = im
    m = N.new('ShaderNodeMapping')
    m.inputs['Rotation'].default_value = (0, 0, -math.pi / 2)
    k.new(N.new('ShaderNodeTexCoord').outputs['Generated'], m.inputs['Vector'])
    k.new(m.outputs['Vector'], t.inputs['Vector'])
    k.new(t.outputs['Color'], N['Background'].inputs['Color'])


def render(out, layer, samples, scale):
    sc = bpy.context.scene
    half, lo, hi = LAYERS[layer]
    left, right = (float(v) for v in os.environ.get('PART', '%g,%g' % (-half, half)).split(','))      # PART=-20,25: only that much, for a look
    W = int(round(WIDE * scale * (right - left) / (2 * half) / 4)) * 4
    H = int(round(WIDE * scale * (hi - lo) / (2 * half) / 4)) * 4
    root = sc.view_layers[0].layer_collection.children
    for n in ('bank', 'sand', 'both'):
        root[n].exclude = {'bank': n == 'sand', 'sand': n == 'bank'}[layer]
    cam = bpy.data.cameras.new('c')
    c = bpy.data.objects.new('c', cam)
    sc.collection.objects.link(c)
    c.location, c.rotation_euler = (EYE[0], -EYE[2], EYE[1]), (math.pi / 2, 0, 0)
    cam.type = 'PANO'
    q = cam if hasattr(cam, 'panorama_type') else cam.cycles
    q.panorama_type = 'EQUIRECTANGULAR'
    q.longitude_min, q.longitude_max, q.latitude_min, q.latitude_max = (math.radians(v) for v in (left, right, lo, hi))
    cam.clip_end = 6000
    sc.camera = c
    r = sc.render
    r.engine, r.resolution_x, r.resolution_y, r.resolution_percentage, r.film_transparent = 'CYCLES', W, H, 100, True
    r.image_settings.file_format, r.image_settings.color_mode = 'OPEN_EXR', 'RGBA'
    r.use_persistent_data = True
    sc.view_settings.view_transform = 'Raw'
    cy = sc.cycles
    cy.device, cy.samples, cy.use_denoising, cy.max_bounces, cy.transparent_max_bounces, cy.use_adaptive_sampling, cy.adaptive_threshold = 'CPU', samples, True, 3, 6, True, .02
    cy.sample_clamp_indirect = 6
    r.filepath = os.path.join(out, layer + '.exr')
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(r.filepath)
    A = np.empty(W * H * 4, f32)
    im.pixels.foreach_get(A)
    np.save(os.path.join(out, layer + '.npy'), A.reshape(H, W, 4)[::-1])
    bpy.data.images.remove(im)
    os.remove(r.filepath)
    print(layer, W, H, flush=True)


def main(out, work, samples=64, scale=1.0, layers=('bank', 'sand')):
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for n in ('bank', 'sand', 'both'):
        WHERE[n] = bpy.data.collections.new(n)
        bpy.context.scene.collection.children.link(WHERE[n])
    build(work)
    light(work)
    for l in layers:
        render(out, l, samples, scale)


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], int(a[2]) if len(a) > 2 else 64, float(a[3]) if len(a) > 3 else 1.0, a[4].split(',') if len(a) > 4 else ('bank', 'sand'))
