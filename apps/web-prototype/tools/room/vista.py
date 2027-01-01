"""What lies beyond a room that opens onto the land, modelled here and rendered once by Blender, to be hung up in layers.
A room's own rooms/ROOM/far.py builds its place with these:
    import vista as W
    W.begin(ROOM, eye, sun, haze=...)          an empty scene. eye: where the pictures are taken from; sun: the way to it
    M = {'stone': W.material('stone', (.6, .5, .4)), ...}
    W.put(W.mesh('house', [(V, F, M['stone'], {'uv': U})]), (x, y, z), turn, size, layer='near')
    W.scatter(mesh, places, turns, sizes, colours)      thousands of copies as one object: crowds, leaves, tiles
    W.lamp(name, seen, given)                  fires and lit windows
    W.light(sky, power, colour)                sky: skies.py's sky.npy, or such a picture. The same scale: light times pi
    W.render(out, 'near', samples, scale)      leaves OUT/near-0.npy...: colour, and how much it covers (view.py joins them)
Everything is modelled in the room's own axes (x right, y up, away from the players to -z) and units, and turned for
Blender when it is put down. The layers stand in rooms/ROOM/far.json: { name: { f: [from, to, lowest, highest] in degrees
round and up, warp: how much finer its middle is than its sides (across() in view.py), size } }. What is put on the layer
'both' shows in all of them; every layer throws its shadows on the others."""
import json, math, os
import numpy as np
import bpy
from surfaces import field, ss

f32, TAU = np.float32, math.tau
EYE, SUN, LAYERS, HAZE = (0.0, 5.5, 12.0), np.array([0, 1, 0.0]), {}, None
BIG, FINE = field(512, 1, 14, 1.7, 1, 1, 3).astype(f32), field(512, 2, 90, 1.3, 1, 1, 5).astype(f32)
WHERE = {}


def begin(room, eye, sun, haze=(1500, (.92, .59, .47), (1.95, 1.06, .43))):
    """haze: how far one sees until two thirds are lost in it, its colour away from the sun and toward it"""
    global EYE, SUN, LAYERS, HAZE
    EYE, SUN, HAZE = eye, np.asarray(sun, float) / np.linalg.norm(sun), haze
    LAYERS = {n: o for n, o in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rooms', room, 'far.json'))).items() if n != 'sky'}
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for n in [*LAYERS, 'both']:
        WHERE[n] = bpy.data.collections.new(n)
        bpy.context.scene.collection.children.link(WHERE[n])


def look(a, x, z, size):
    """a tileable field read at places, `size` units a tile"""
    n = a.shape[0]
    u, v = np.asarray(x) / size % 1 * n, np.asarray(z) / size % 1 * n
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    s, t = u - i, v - j
    i, j, i1, j1 = i % n, j % n, (i + 1) % n, (j + 1) % n
    return (a[j, i] * (1 - s) + a[j, i1] * s) * (1 - t) + (a[j1, i] * (1 - s) + a[j1, i1] * s) * t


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
    far = op('SUBTRACT', None, op('EXPONENT', op('MULTIPLY', d.outputs['View Distance'], vb=-1 / HAZE[0])), va=1)
    dot = N.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    k.new(g.outputs['Incoming'], dot.inputs[0])
    dot.inputs[1].default_value = (-SUN[0], SUN[2], 0)
    side = op('POWER', op('ADD', op('MULTIPLY', dot.outputs['Value'], vb=.5), vb=.5), vb=1.6)
    mix = N.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    k.new(side, mix.inputs['Factor'])
    mix.inputs['A'].default_value, mix.inputs['B'].default_value = (*HAZE[1], 1), (*HAZE[2], 1)
    em = N.new('ShaderNodeEmission')
    k.new(mix.outputs['Result'], em.inputs['Color'])
    mx = N.new('ShaderNodeMixShader')
    k.new(op('MULTIPLY', far, lp.outputs['Is Camera Ray']), mx.inputs['Fac'])
    k.new(shader, mx.inputs[1])
    k.new(em.outputs[0], mx.inputs[2])
    k.new(mx.outputs[0], N['Material Output'].inputs['Surface'])


def material(name, col=None, rough=.85, metal=0, noise=0.0, scale=1.0, bump=0.0, thin=0.0, picture=None, courses=None, strata=0.0, glow=0.0, lit=0.0, vary=0.0):
    """col: a colour, or None for the colours kept at the corners. noise: how much a soft pattern lightens and darkens it.
    thin: light that comes through (leaves). courses: (height, length) of the blocks of a wall, from its picture coordinates.
    lit: how much it shines by its own colour, its bright parts far more than its dark ones (windows drawn in a picture)"""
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
    if vary:                                                        # every copy of a thing a little lighter or darker
        times(N.new('ShaderNodeObjectInfo').outputs['Random'], 1 - vary, 1 + vary)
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
    if lit:
        q = N.new('ShaderNodeVectorMath')
        q.operation = 'MULTIPLY'
        k.new(base, q.inputs[0])
        k.new(base, q.inputs[1])
        k.new(q.outputs[0], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = lit
    haze(m, out)
    return m


def lamp(name, seen, given):
    """fire, or a lit window: `seen` is the light the eye finds (a colour, or None for the colours kept at the corners
    times the first of `given`'s fourth number), `given` what it throws on the things round it"""
    m = bpy.data.materials.new(name)
    N, k = links(m)
    N.remove(N['Principled BSDF'])
    a, b, x, lp = N.new('ShaderNodeEmission'), N.new('ShaderNodeEmission'), N.new('ShaderNodeMixShader'), N.new('ShaderNodeLightPath')
    if seen is None:
        c = N.new('ShaderNodeAttribute')
        c.attribute_name = 'Col'
        k.new(c.outputs['Color'], a.inputs['Color'])
    else:
        a.inputs['Color'].default_value = (*seen, 1)
    b.inputs['Color'].default_value = (*given, 1)
    k.new(lp.outputs['Is Camera Ray'], x.inputs['Fac'])
    k.new(b.outputs[0], x.inputs[1])
    k.new(a.outputs[0], x.inputs[2])
    k.new(x.outputs[0], N['Material Output'].inputs['Surface'])
    return m


def painted(m, name='tint'):
    """a material made with col=None, its colour now taken from what scatter() gave each copy"""
    for n in m.node_tree.nodes:
        if n.bl_idname == 'ShaderNodeAttribute':
            n.attribute_type, n.attribute_name = 'INSTANCER', name
    return m


def scatter(me, P, turn, size=1.0, tint=(1, 1, 1), layer='both'):
    """many copies of one mesh, at places P (n, 3) of the room, each turned about its upright, as one object"""
    P = np.asarray(P, f32).reshape(-1, 3)
    n = len(P)
    if not n:
        return None
    src = bpy.data.objects.new(me.name + '.one', me)
    pts = bpy.data.meshes.new(me.name + '.at')
    pts.vertices.add(n)
    pts.vertices.foreach_set('co', np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).astype(f32).reshape(-1))
    for name, kind, key, v in (('turn', 'FLOAT_VECTOR', 'vector', np.stack([np.zeros(n), np.zeros(n), np.broadcast_to(turn, (n,))], 1)), ('size', 'FLOAT_VECTOR', 'vector', np.broadcast_to(np.asarray(size, f32).reshape(-1, 1) if np.ndim(size) == 1 else size, (n, 3))), ('tint', 'FLOAT_COLOR', 'color', np.concatenate([np.broadcast_to(np.asarray(tint, f32), (n, 3)), np.ones((n, 1), f32)], 1))):
        pts.attributes.new(name, kind, 'POINT').data.foreach_set(key, np.ascontiguousarray(v, f32).reshape(-1))
    ng = bpy.data.node_groups.new('scatter', 'GeometryNodeTree')
    ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N, k = ng.nodes, ng.links
    i, o, on, one = N.new('NodeGroupInput'), N.new('NodeGroupOutput'), N.new('GeometryNodeInstanceOnPoints'), N.new('GeometryNodeObjectInfo')
    one.inputs['Object'].default_value = src
    k.new(i.outputs[0], on.inputs['Points'])
    k.new(one.outputs['Geometry'], on.inputs['Instance'])
    for name, sock in (('turn', 'Rotation'), ('size', 'Scale')):
        a = N.new('GeometryNodeInputNamedAttribute')
        a.data_type = 'FLOAT_VECTOR'
        a.inputs['Name'].default_value = name
        k.new(a.outputs['Attribute'], on.inputs[sock])
    k.new(on.outputs[0], o.inputs[0])
    ob = bpy.data.objects.new(me.name + '.all', pts)
    ob.modifiers.new('scatter', 'NODES').node_group = ng
    WHERE[layer].objects.link(ob)
    return ob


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


def put(me, at=(0, 0, 0), turn=0.0, size=1.0, lean=(0, 0), layer='both'):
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


def spun(P, seg=24):
    """a turned thing: P its outline (radius, height), upwards"""
    a = np.arange(seg) / seg * TAU
    V = np.concatenate([np.stack([r * np.cos(a), np.full(seg, y), r * np.sin(a)], 1) for r, y in P])
    F = [(i * seg + j, (i + 1) * seg + j, (i + 1) * seg + (j + 1) % seg, i * seg + (j + 1) % seg) for i in range(len(P) - 1) for j in range(seg)]
    return V, np.array(F)


def shaft(r0, r1, h, seg=60, flutes=20, rows=7):
    """a column with its flutes, standing at the origin"""
    a = np.arange(seg) / seg * TAU
    t = np.linspace(0, 1, rows)
    f = 1 - .055 * np.abs(np.sin(a * flutes / 2)) ** .8 if flutes else np.ones(seg)
    r = (r0 + (r1 - r0) * t + .018 * r0 * np.sin(np.pi * t))[:, None] * f[None]
    V = np.stack([r * np.cos(a), np.broadcast_to((t * h)[:, None], r.shape), r * np.sin(a)], -1).reshape(-1, 3)
    i = (np.arange(rows - 1)[:, None] * seg + np.arange(seg)[None]).reshape(-1)
    j = (np.arange(rows - 1)[:, None] * seg + (np.arange(seg)[None] + 1) % seg).reshape(-1)
    return V, np.stack([i, i + seg, j + seg, j], 1)


def heap(parts):
    """several (V, F) with faces of one size, as one"""
    n, V, F = 0, [], []
    for v, f in parts:
        V.append(v)
        F.append(np.asarray(f) + n)
        n += len(v)
    return np.concatenate(V), np.concatenate(F)


class Kit:
    """a building put together of boxes and other shapes, each kept by what it is made of (M: name -> material)"""

    def __init__(self, M):
        self.M, self.box, self.more = M, {}, []

    def add(self, stuff, *boxes):
        self.box.setdefault(stuff, []).extend(boxes)
        return self

    def shape(self, stuff, V, F, smooth=True, **o):
        self.more.append((V, F, self.M[stuff], dict(smooth=smooth, **o)))
        return self

    def parts(self):
        return [(v, f, self.M[s], {'uv': u}) for s, (v, f, u) in ((s, slabs(b)) for s, b in self.box.items())] + self.more

    def mesh(self, name):
        return mesh(name, self.parts())


def turned(parts, turn=0.0, at=(0, 0, 0), size=1.0):
    """the parts of a Kit turned about their upright, sized and moved, to go into another mesh"""
    c, s = math.cos(turn), math.sin(turn)
    out = []
    for V, F, m, o in parts:
        V = np.asarray(V, f32) * size
        out.append((np.stack([V[:, 0] * c + V[:, 2] * s, V[:, 1], -V[:, 0] * s + V[:, 2] * c], 1) + np.asarray(at, f32), F, m, o))
    return out


def arched(w, h, spring, kind='round', n=24, cusps=9, deep=.10):
    """an opening's outline from its left foot over its head to its right foot: w wide, straight up to `spring`, h high.
    kinds: round, pointed (as in India), ogee (Venice), cusped (`cusps` lobes that hang `deep` parts of its width into it)"""
    u = np.linspace(-1, 1, n * 2 + 1)
    if kind == 'round':
        a = (u + 1) / 2 * math.pi
        x, y = -np.cos(a), np.sin(a)
    else:
        a = (u + 1) / 2 * math.pi
        x = -np.cos(a)
        k = np.abs(x)
        y = .84 * (1 - k ** 2.3) ** .56 + .16 * (1 - k)
        if kind == 'ogee':
            y = .66 * (1 - np.minimum(1, k * 1.02) ** 2.2) ** .5 + .34 * np.maximum(0, 1 - k * 2.4) ** 1.7
    P = np.stack([x * w / 2, spring + y * (h - spring)], 1)
    if kind == 'cusped':
        N = np.gradient(P, axis=0)
        N = np.stack([N[:, 1], -N[:, 0]], 1) / np.linalg.norm(N, axis=1, keepdims=True)          # inwards
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        t = np.linspace(0, s[-1], cusps * 6 + 1)
        q = np.stack([np.interp(t, s, c) for c in (*P.T, *N.T)], 1)
        P = q[:, :2] + q[:, 2:] * (w * deep * (1 - np.abs(np.sin(t / s[-1] * math.pi * cusps)) ** .8))[:, None]
    return np.concatenate([[(-w / 2, 0)], P, [(w / 2, 0)]]).astype(f32)


def filled(line, z, foot=0.0):
    """such an outline as a flat face looking to +z"""
    n = len(line)
    V = np.concatenate([np.stack([line[:, 0], line[:, 1], np.full(n, z)], 1), np.stack([line[:, 0], np.full(n, foot), np.full(n, z)], 1)])
    i = np.arange(n - 1)
    return V, np.stack([i, n + i, n + i + 1, i + 1], 1)


def holed(x0, x1, top, line, z, foot=0.0):
    """a wall from x0 to x1 and `top` high with that opening in it, looking to +z; picture coordinates in units"""
    n = len(line)
    up = np.stack([line[:, 0], np.full(n, top), np.full(n, z)], 1)
    V = np.concatenate([np.stack([line[:, 0], line[:, 1], np.full(n, z)], 1), up, [(x0, foot, z), (x0, top, z), (x1, foot, z), (x1, top, z)]])
    i = np.arange(n - 1)
    F = np.concatenate([np.stack([i, i + 1, n + i + 1, n + i], 1), [(2 * n, 0, n, 2 * n + 1), (n - 1, 2 * n + 2, 2 * n + 3, 2 * n - 1)]])
    return V, F, V[F].reshape(-1, 3)[:, :2]


def reveal(line, z0, z1):
    """the thickness of the wall round that opening, from z1 (front) back to z0"""
    n = len(line)
    V = np.concatenate([np.stack([line[:, 0], line[:, 1], np.full(n, z)], 1) for z in (z1, z0)])
    i = np.arange(n - 1)
    return V, np.stack([i, n + i, n + i + 1, i + 1], 1)


def framed(line, wide, z0, z1):
    """a raised band round that opening, `wide`, from the wall at z0 forward to z1"""
    N = np.gradient(line, axis=0)
    N = np.stack([-N[:, 1], N[:, 0]], 1) / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    N[0], N[-1] = (-1, 0), (1, 0)
    out = line + N * wide
    out[0, 1], out[-1, 1] = line[0, 1], line[-1, 1]
    n = len(line)
    V = np.concatenate([np.stack([p[:, 0], p[:, 1], np.full(n, z)], 1) for p, z in ((line, z1), (out, z1), (line, z0), (out, z0))])
    i = np.arange(n - 1)
    return V, np.concatenate([np.stack([i, i + 1, n + i + 1, n + i], 1), np.stack([n + i, n + i + 1, 3 * n + i + 1, 3 * n + i], 1), np.stack([i, 2 * n + i, 2 * n + i + 1, i + 1], 1)])


def cypress(name, seed, M, h):
    """a tall dark column of a tree: M has cypress (colours at the corners), core, bark"""
    rng = np.random.default_rng(seed)
    n = 5200
    t = rng.random(n) ** .8
    r = h * .115 * np.sin(np.pi * np.clip(t * .86 + .10, 0, 1)) ** .75 * (.80 + .20 * np.sin(t * 40 + rng.random(n)))
    a = rng.random(n) * TAU
    p = np.stack([np.cos(a) * r, .04 * h + t * h * .96, np.sin(a) * r], 1)
    u = np.stack([np.cos(a) * .35, np.full(n, 1.0), np.sin(a) * .35], 1) * h * .035
    s = np.stack([-np.sin(a), 0 * a, np.cos(a)], 1) * h * .011
    V = np.stack([p - s, p + s, p + u], 1).reshape(-1, 3)
    shade = (.62 + .5 * rng.random(n))[:, None].repeat(3, 1).reshape(-1, 1) * np.array((.046, .078, .030))
    return mesh(name, [(V, np.arange(3 * n).reshape(-1, 3), M['cypress'], {'col': shade}), (*spun([(h * .10, h * .08), (h * .085, h * .4), (h * .05, h * .75), (.01, h * .97)], 9), M['core'], {'smooth': True}), (*tube([(0, 0, 0), (0, h * .12, 0)], h * .018, 6), M['bark'])])


def blaze(name, mat, seed=0, tongues=7, wide=.30, cell=.030):
    """a fire of several tongues, about 1 high, from a bright heart to red tips; mat: a lamp() with seen=None"""
    import sdf as S
    rng = np.random.default_rng(seed)
    T = [(0, 0, 1.0, .16, .04, -.02)]
    for i in range(1, tongues):
        a, q = i * 2.4 + rng.random(), wide * rng.uniform(.45, .8)
        T.append((math.cos(a) * q, math.sin(a) * q, rng.uniform(.42, .80), rng.uniform(.10, .15), rng.normal(0, .09), rng.normal(0, .09)))

    def f(p):
        d = S.egg(p, (0, .13, 0), (wide, .16, wide))
        for x, z, h, r, u, w in T:
            d = S.smin(d, S.rope(p, [(x * .8, .04, z * .8), (x, h * .30, z), (x * .82 + u, h * .62, z * .82 + w), (x * .55 + u * .3, h, z * .55 + w * .3)], [r * .8, r, r * .52, .006]), .045)
        return d
    V, F, _ = S.mesh(f, (-.62, -.06, -.62), (.62, 1.06, .62), cell)
    q = np.hypot(V[:, 0], V[:, 2])
    h = np.clip(V[:, 1] * .95 + q * .55, 0, 1)[:, None]
    c = np.where(h < .45, np.array((3.4, 2.0, .50)) * (1 - h / .45) + np.array((3.2, 1.20, .16)) * (h / .45), np.array((3.2, 1.20, .16)) * (1 - (h - .45) / .55) + np.array((2.1, .36, .02)) * ((h - .45) / .55))
    return mesh(name, [(V, F, mat, {'col': c, 'smooth': True})])


def tree(name, seed, M, leaf, r, h, squash=.7, fine=1.0):
    """a broad crown on a short trunk: sycamore figs, tamarisks, acacias; `fine`: how much smaller its leaves are"""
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
        n = int(620 * fine ** 1.7)
        d = rng.normal(0, 1, (n, 3))
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        p = c + d * (s * rng.uniform(.62, 1.06, n) ** .6)[:, None] * [1, squash, 1]
        a, b = rng.normal(0, 1, (n, 3)), rng.normal(0, 1, (n, 3))
        w = .15 * r / 4 / fine
        V.append(np.stack([p + a * w, p + b * w, p - a * w * .8 - b * w * .5], 1).reshape(-1, 3))
    V = np.concatenate(V)
    shade = .75 + .45 * ss(h, h + r * squash * 1.5, V[:, 1])
    return mesh(name, [(V, np.arange(len(V)).reshape(-1, 3), leaf, {'col': np.repeat(shade[:, None], 3, 1)}), (*heap(limbs), M['bark'], {'smooth': True})])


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


def light(sky, power, colour, angle=.02, most=2.6):
    """the sun, and the sky as a light: `most` caps it, for the renderer finds small bright spots badly"""
    sc = bpy.context.scene
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy, sun.color, sun.angle = power * math.pi, colour, angle
    o = bpy.data.objects.new('sun', sun)
    sc.collection.objects.link(o)
    from mathutils import Vector
    o.rotation_euler = Vector((SUN[0], -SUN[2], SUN[1])).to_track_quat('Z', 'Y').to_euler()
    E = np.minimum(np.load(sky) if isinstance(sky, str) else sky, most)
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


def distance():
    """a material that shines by how far away it is"""
    m = bpy.data.materials.new('distance')
    N, k = links(m)
    e, d = N.new('ShaderNodeEmission'), N.new('ShaderNodeCameraData')
    k.new(d.outputs['View Distance'], e.inputs['Color'])
    k.new(e.outputs[0], N['Material Output'].inputs['Surface'])
    return m


def render(out, layer, samples, scale, far=False):
    """the layer in up to three pieces side by side, each as fine as its part of the picture is. far: not what it looks
    like but how far away it is (LAYER-0d.npz...), for mist that is poured in afterwards"""
    f, k, size = LAYERS[layer]['f'], LAYERS[layer].get('warp', 0), LAYERS[layer]['size']
    half = (f[1] - f[0]) / 2
    fine = lambda a: size[0] / (2 * half) * (math.sinh(k) / k / math.sqrt(1 + (abs(a) / half * math.sinh(k)) ** 2) if k else 1)
    mid, cut = (f[0] + f[1]) / 2, half * .4
    tiles = [(f[0], mid - cut, fine(cut)), (mid - cut, mid + cut, fine(0)), (mid + cut, f[1], fine(cut))] if k else [(f[0], f[1], fine(0))]
    up = size[1] / (f[3] - f[2])
    lo, hi = f[2], f[3]
    if os.environ.get('PART'):                                       # PART=-20,25,-5,14: only that much, for a look
        lt, rt, lo, hi = (float(v) for v in os.environ['PART'].split(','))
        tiles = [(lt, rt, fine(0))]
    sc = bpy.context.scene
    over = LAYERS[layer].get('hidden_by', [])                       # layers hung behind this one that stand before some of its things
    for n, c_ in WHERE.items():                                     # the others still throw their shadows and their light on it
        for o in c_.objects:
            o.visible_camera = n in (layer, 'both', *over)
            o.is_holdout = n in over or bool(LAYERS[layer].get('alone')) and n != layer      # a layer that is `alone` shows only its own things; the others still hide what is behind them
    cam = bpy.data.cameras.new('c')
    c = bpy.data.objects.new('c', cam)
    sc.collection.objects.link(c)
    c.location, c.rotation_euler = (EYE[0], -EYE[2], EYE[1]), (math.pi / 2, 0, 0)
    cam.type, cam.clip_end = 'PANO', 9000
    q = cam if hasattr(cam, 'panorama_type') else cam.cycles
    q.panorama_type = 'EQUIRECTANGULAR'
    sc.camera = c
    r, cy = sc.render, sc.cycles
    r.engine, r.resolution_percentage, r.film_transparent, r.use_persistent_data = 'CYCLES', 100, True, True
    r.image_settings.file_format, r.image_settings.color_mode = 'OPEN_EXR', 'RGBA'
    sc.view_settings.view_transform = 'Raw'
    cy.device, cy.samples, cy.use_denoising, cy.max_bounces, cy.transparent_max_bounces, cy.use_adaptive_sampling, cy.adaptive_threshold = 'CPU', samples, True, 3, 6, True, .02
    cy.sample_clamp_indirect = 6
    if far:
        cy.samples, cy.use_denoising, cy.use_adaptive_sampling = 1, False, False
    sc.view_layers[0].material_override = distance() if far else None
    for i, (left, right, dots) in enumerate(tiles):
        W, H = max(8, round((right - left) * dots * scale)), max(8, round((hi - lo) * up * scale))
        r.resolution_x, r.resolution_y = W, H
        q.longitude_min, q.longitude_max, q.latitude_min, q.latitude_max = (math.radians(v) for v in (left, right, lo, hi))
        r.filepath = os.path.join(out, '%s-%d.exr' % (layer, i))
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(r.filepath)
        A = np.empty(W * H * 4, f32)
        im.pixels.foreach_get(A)
        np.savez(os.path.join(out, '%s-%d%s.npz' % (layer, i, 'd' if far else '')), a=A.reshape(H, W, 4)[::-1].astype(np.float16), f=(left, right, lo, hi))
        bpy.data.images.remove(im)
        os.remove(r.filepath)
        print(layer, i, W, H, flush=True)
    for i in range(len(tiles), 3 if not far else 0):
        if os.path.exists(os.path.join(out, '%s-%d.npz' % (layer, i))):
            os.remove(os.path.join(out, '%s-%d.npz' % (layer, i)))
