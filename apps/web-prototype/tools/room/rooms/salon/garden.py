"""The garden outside the Salon's windows, by moonlight: a parterre with hedges cut as chessmen, marble knights,
a fountain and the lit front of the orangery. Rendered once, all round from the middle of the room, and hung
outside as a wide picture (75 degrees to each side, 30 down to 28 up); surfaces.py sets it under the night sky.
Run with Blender's Python, after knight.py: garden.py OUT knight.part [samples]"""
import json, math, os, struct, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
import bpy
import parts as P

W, H, LON, LO, HI = 2048, 792, 75.0, -30.0, 28.0
EYE, TAU = 7.0, math.tau
RND = np.random.default_rng(4)
HAZE = (.050, .084, .160)


def material(name, col, rough=.8, metal=0, dark=None, scale=6.0, bump=0.0, glow=None, haze=True):
    """a Principled surface whose colour runs from dark to col with a fine noise; far things sink into the haze"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t, k = m.node_tree, m.node_tree.links
    N = t.nodes
    out, b = N['Material Output'], N['Principled BSDF']
    b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = rough, metal
    b.inputs['Base Color'].default_value = (*col, 1)
    if dark is not None or bump:
        co = N.new('ShaderNodeTexCoord')
        n = N.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Roughness'].default_value = scale, 6, .7
        k.new(co.outputs['Object'], n.inputs['Vector'])
        if dark is not None:
            r = N.new('ShaderNodeValToRGB')
            r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .34, .66
            r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (*dark, 1), (*col, 1)
            k.new(n.outputs['Fac'], r.inputs['Fac'])
            k.new(r.outputs['Color'], b.inputs['Base Color'])
        if bump:
            q = N.new('ShaderNodeBump')
            q.inputs['Distance'].default_value = bump
            k.new(n.outputs['Fac'], q.inputs['Height'])
            k.new(q.outputs['Normal'], b.inputs['Normal'])
    if glow:
        b.inputs['Emission Color'].default_value = (*glow[0], 1)
        b.inputs['Emission Strength'].default_value = glow[1]
    if haze:
        d = N.new('ShaderNodeCameraData')
        e = N.new('ShaderNodeMath'); e.operation = 'MULTIPLY'; e.inputs[1].default_value = -1 / 330
        f = N.new('ShaderNodeMath'); f.operation = 'EXPONENT'
        g = N.new('ShaderNodeMath'); g.operation = 'SUBTRACT'; g.inputs[0].default_value = 1
        lp = N.new('ShaderNodeLightPath')
        c = N.new('ShaderNodeMath'); c.operation = 'MULTIPLY'
        em = N.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (*HAZE, 1)
        mx = N.new('ShaderNodeMixShader')
        k.new(d.outputs['View Distance'], e.inputs[0]); k.new(e.outputs[0], f.inputs[0]); k.new(f.outputs[0], g.inputs[1])
        k.new(g.outputs[0], c.inputs[0]); k.new(lp.outputs['Is Camera Ray'], c.inputs[1])
        k.new(c.outputs[0], mx.inputs['Fac']); k.new(b.outputs[0], mx.inputs[1]); k.new(em.outputs[0], mx.inputs[2])
        k.new(mx.outputs[0], out.inputs['Surface'])
    return m


def put(V, F, mat, smooth=False):
    o = P.add(np.asarray(V, float), np.asarray(F), 'o')
    o.data.materials.append(mat)
    if smooth:
        o.data.shade_smooth()
    return o


BOX = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
heaps = {}


def box(mat, x0, x1, y0, y1, z0, z1):
    """x: away from the house, y: to the right, z: up. Boxes of one stuff are kept together."""
    V, F = heaps.setdefault(mat.name, ([], []))
    n = len(V)
    V += [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    F += [tuple(n + i for i in f) for f in BOX]


def turned(outline, seg=40):
    p = np.asarray(outline, float)
    a = np.arange(seg) / seg * TAU
    V = np.concatenate([np.stack([r * np.cos(a), r * np.sin(a), np.full(seg, z)], 1) for r, z in p])
    F = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(len(p) - 1) for j in range(seg)]
    return V, np.array(F)


def arc(cx, cz, r, a0, a1, n=8):
    return [(max(0, cx + r * math.cos(math.radians(a))), cz + r * math.sin(math.radians(a))) for a in np.linspace(a0, a1, n)]


# hedges cut as chessmen, one high; the widest about .3
PAWN = [(.30, 0), (.30, .10), (.24, .16), (.17, .24), (.125, .40), (.11, .56), (.17, .60), (.17, .64), (.10, .67)] + arc(0, .82, .165, -60, 90, 10)
ROOK = [(.30, 0), (.30, .10), (.24, .16), (.18, .24), (.15, .45), (.15, .66), (.23, .74), (.24, .78), (.24, 1.0), (.17, 1.0), (.17, .92), (0, .92)]
BISHOP = [(.27, 0), (.27, .08), (.21, .14), (.14, .22), (.095, .42), (.085, .58), (.145, .62), (.145, .65), (.09, .68), (.135, .76), (.13, .84), (.06, .93), (.035, .95)] + arc(0, .972, .032, -50, 90, 6)
QUEEN = [(.27, 0), (.27, .07), (.21, .13), (.14, .20), (.09, .42), (.085, .64), (.15, .68), (.15, .71), (.09, .74), (.17, .92), (.11, .92), (.05, .95)] + arc(0, .97, .035, -50, 90, 6)


def main(out, horse, samples):
    P.clear()
    sc = bpy.context.scene
    leaf = material('leaf', (.055, .110, .036), .7, dark=(.010, .026, .010), scale=9, bump=.10)
    yew = material('yew', (.050, .100, .040), .75, dark=(.008, .020, .009), scale=16, bump=.07)
    wood = material('wood', (.050, .085, .035), .8, dark=(.006, .014, .008), scale=1.6, bump=.7)
    grass = material('grass', (.040, .080, .026), .9, dark=(.022, .048, .016), scale=3, bump=.03)
    gravel = material('gravel', (.52, .48, .42), .95, dark=(.36, .33, .28), scale=14, bump=.02)
    marble = material('marble', (.66, .64, .60), .45, dark=(.50, .48, .45), scale=1.5)
    stone = material('stone', (.50, .46, .39), .8, dark=(.38, .35, .30), scale=.8)
    slate = material('slate', (.075, .085, .105), .5)
    dark = material('dark', (.02, .025, .04), .2)
    lit = material('lit', (.1, .06, .03), .5, glow=((1.0, .56, .22), 2.6))
    lamp = material('lamp', (.1, .1, .1), .5, glow=((1.0, .60, .26), 85))
    iron = material('iron', (.03, .03, .035), .4)
    water = material('water', (.012, .022, .032), .05)
    spray = material('spray', (.85, .90, .96), .4, glow=((.62, .74, .95), .16))
    # ground: gravel everywhere, grass beyond, beds of grass edged with box
    box(gravel, -2, 128, -52, 52, -.5, 0)
    box(grass, -2, 260, -240, 240, -.7, -.12)
    rows = [(13, 31), (37, 54), (72, 92), (98, 118)]
    for r, (a, b) in enumerate(rows):
        for s in (-1, 1):
            for c, d in ((6.5, 25), (30, 48)):
                y0, y1 = sorted((s * c, s * d))
                box(grass, a, b, y0, y1, -.1, .06)
                for x0, x1, u0, u1 in ((a, a + .8, y0, y1), (b - .8, b, y0, y1), (a, b, y0, y0 + .8), (a, b, y1 - .8, y1)):
                    box(leaf, x0, x1, u0, u1, 0, .85)
                # the scrollwork inside, in low box on pale gravel
                cx, cy, rr = (a + b) / 2, (y0 + y1) / 2, min(b - a, y1 - y0) * .33
                V, F = [], []
                box(gravel, a + 1.4, b - 1.4, y0 + 1.4, y1 - 1.4, 0, .09)
                for turns, R0, sg in ((1.7, rr, 1), (1.7, rr, -1)):
                    n = 90
                    base = len(V)
                    for i in range(n):
                        t = i / (n - 1)
                        an, q = sg * (t * turns * TAU + .6), R0 * (1.10 - .86 * t)
                        px, py = cx + math.cos(an) * q * .62 * (1 if sg > 0 else 1) + sg * rr * .42, cy + math.sin(an) * q * .80
                        nx, ny = math.cos(an), math.sin(an)
                        w = .34
                        V += [(px - nx * w, py - ny * w, .05), (px - nx * w * .8, py - ny * w * .8, .55), (px + nx * w * .8, py + ny * w * .8, .55), (px + nx * w, py + ny * w, .05)]
                        if i:
                            for j in range(3):
                                F.append((base + (i - 1) * 4 + j, base + (i - 1) * 4 + j + 1, base + i * 4 + j + 1, base + i * 4 + j))
                put(V, F, leaf)
    # chessmen of yew at the corners of the beds, the great pieces nearest the walk
    men = []
    for r, (a, b) in enumerate(rows):
        for s in (-1, 1):
            men += [(a + .4, s * 6.9, [ROOK, BISHOP, QUEEN, ROOK][r], 4.6), (b - .4, s * 6.9, PAWN, 3.3), (a + .4, s * 24.6, PAWN, 3.3), (b - .4, s * 24.6, PAWN, 3.3), (a + .4, s * 30.4, BISHOP, 4.0), (a + .4, s * 47.6, ROOK, 4.0), (b - .4, s * 30.4, PAWN, 3.2), (b - .4, s * 47.6, PAWN, 3.2)]
    clouds = bpy.data.textures.new('c', 'CLOUDS')
    clouds.noise_scale = .22
    for x, y, shape, h in men:
        p = []
        for (r0, z0), (r1, z1) in zip(shape[:-1], shape[1:]):
            k = max(1, int(math.hypot(r1 - r0, z1 - z0) / .035))
            p += [(r0 + (r1 - r0) * i / k, z0 + (z1 - z0) * i / k) for i in range(k)]
        V, F = turned(p + [shape[-1]], 48)
        o = put(V * h, F, yew, True)
        o.location = (x, y, 0)
        o.rotation_euler = (0, 0, RND.random() * TAU)
        d = o.modifiers.new('d', 'DISPLACE')
        d.texture, d.strength, d.texture_coords = clouds, .10, 'GLOBAL'
    # marble knights on pedestals either side of the walk, looking at one another
    b = open(horse, 'rb').read()
    n = struct.unpack('<I', b[4:8])[0]
    g = json.loads(b[8:8 + n])['groups'][0]
    hv = np.frombuffer(b, '<f4', g['pos'][1], 8 + n + g['pos'][0]).reshape(-1, 3).astype(float)
    hf = np.frombuffer(b, '<u4', g['idx'][1], 8 + n + g['idx'][0]).reshape(-1, 3)
    hv = np.stack([hv[:, 0], -hv[:, 2], hv[:, 1]], 1)
    foot = turned([(.306, 0), (.306, .045), (.276, .062), (.284, .075), (.266, .107), (.230, .128), (.206, .150), (.214, .160), (.214, .180), (.19, .20)], 48)
    for x in (10.4, 34, 95):
        for s in (-1, 1):
            y = s * 5.0
            for k, (w, z0, z1) in enumerate(((1.15, 0, .25), (.95, .25, 1.75), (1.12, 1.75, 1.95))):
                box(marble, x - w, x + w, y - w, y + w, z0, z1)
            for o in (put(hv * 3.0, hf, marble, True), put(foot[0] * 3.0, foot[1], marble, True)):
                o.location, o.rotation_euler = (x, y, 1.95), (0, 0, -s * math.pi / 2 + s * .35)
    # the fountain
    fx = 63
    for r0, r1, h, m in ((9.6, 8.7, .75, marble), (8.75, 0, .45, water)):
        V, F = turned([(r0, 0), (r0, h), (max(r1, .001), h)] + ([(r1, .2)] if m is marble else []), 96)
        o = put(V, F, m, m is water)
        o.location = (fx, 0, 0)
    V, F = turned([(1.2, 0), (.5, .4), (.4, 1.8), (2.3, 2.5), (2.4, 2.65), (.3, 2.5), (.25, 3.6), (1.1, 4.1), (1.15, 4.2), (.05, 4.1)], 48)
    o = put(V, F, marble, True)
    o.location = (fx, 0, 0)
    drops = []
    for i in range(16):
        a = i / 16 * TAU
        for q in range(150):
            t = RND.random() ** .8
            r = 6.6 - 5.6 * t
            drops.append((fx + math.cos(a) * r + RND.normal(0, .05), math.sin(a) * r + RND.normal(0, .05), .5 + 4.6 * 4 * t * (1 - t) + RND.normal(0, .05), .035 + .05 * RND.random() + .05 * t))
    for q in range(1500):
        t = RND.random()
        drops.append((fx + RND.normal(0, .06 + .22 * t), RND.normal(0, .06 + .22 * t), 4.1 + 6.0 * t ** .8, .05 + .06 * RND.random()))
    D = np.array(drops)
    oc = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], float)
    of = np.array([(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)])
    put((D[:, None, :3] + oc[None] * D[:, None, 3:]).reshape(-1, 3), (of[None] + 6 * np.arange(len(D))[:, None, None]).reshape(-1, 3), spray)
    # lanterns down the walk and round the basin
    for x in (16, 27, 41, 51, 75, 86, 101, 113):
        for s in (-1, 1):
            y = s * 5.2
            box(iron, x - .07, x + .07, y - .07, y + .07, 0, 2.6)
            box(iron, x - .26, x + .26, y - .26, y + .26, 3.16, 3.24)
            box(lamp, x - .17, x + .17, y - .17, y + .17, 2.62, 3.14)
    # the orangery: arcades of tall lit windows under a balustrade, a pediment in the middle
    X, hh = 132, 15
    box(stone, X, X + 16, -58, 58, 0, hh)
    box(stone, X - 1.6, X + 16, -13, 13, 0, hh + 2)
    for z0, z1, q in ((0, 1.2, .35), (hh - 1.4, hh - .5, .4), (hh - .5, hh, .8)):
        box(stone, X - q, X, -58, 58, z0, z1)
    box(stone, X - 2.2, X - 1.6, -13.4, 13.4, hh + .8, hh + 2)
    V = [(X - 2.2, -13.6, hh + 2), (X - 2.2, 13.6, hh + 2), (X - 2.2, 0, hh + 7), (X + 10, -13.6, hh + 2), (X + 10, 13.6, hh + 2), (X + 10, 0, hh + 7)]
    put(V, [(0, 1, 2)], stone); put(V, [(0, 2, 5), (0, 5, 3)], slate); put(V, [(1, 4, 5), (1, 5, 2)], slate)
    box(slate, X + 2, X + 14, -56, 56, hh, hh + 3.4)
    for i in range(96):
        y = -57.6 + i * 1.21
        if abs(y) > 13.5:
            box(stone, X - .5, X - .15, y - .2, y + .2, hh, hh + 1.1)
    box(stone, X - .7, X, -58, 58, hh + 1.1, hh + 1.4)
    for i in range(23):
        y = (i - 11) * 5.0
        x = X - (1.6 if abs(y) < 13 else 0)
        glass = lit if (i * 5) % 7 not in (1, 4) else dark
        n = 9
        for (w, z0, z1, m, dx) in ((2.0, 1.6, 9.4, stone, -.16), (1.65, 1.9, 9.2, glass, -.20)):
            V = [(x + dx, y - w, z0), (x + dx, y + w, z0)] + [(x + dx, y + w * math.cos(a), z1 - w * .2 + w * math.sin(a)) for a in np.linspace(0, math.pi, n)]
            put(V, [(0, k, k + 1) for k in range(1, len(V) - 1)], m)
        for k in (-.55, .55):
            box(dark, x - .30, x - .22, y + k - .06, y + k + .06, 1.9, 9.8)
        for zz in (3.7, 5.5, 7.3, 9.1):
            box(dark, x - .30, x - .22, y - 1.6, y + 1.6, zz - .06, zz + .06)
        box(stone, x - .55, x, y - 2.72, y - 2.28, 1.2, hh - 1.4)
        box(stone, x - .45, x, y - 1.0, y + 1.0, 11.2, 12.4)
    # trees: clipped walls of hornbeam along the sides, a wood behind
    crowns = []
    for s in (-1, 1):
        box(leaf, 4, 126, *sorted((s * 53.5, s * 56.5)), 0, 5.2)
        box(wood, -40, 210, *sorted((s * 112, s * 114)), 0, 14)
        for i in range(24):
            crowns.append((5 + i * 6.0 + RND.normal(0, .8), s * (64 + 9 * RND.random()), 8.5 + 4 * RND.random(), 4.9 + 1.7 * RND.random()))
        for i in range(30):
            crowns.append((0 + i * 7 + RND.normal(0, 2), s * (80 + 24 * RND.random()), 14 + 7 * RND.random(), 8 + 3 * RND.random()))
    for i in range(46):
        crowns.append((166 + 26 * RND.random(), -150 + i * 6.6 + RND.normal(0, 2), 15 + 9 * RND.random(), 8.5 + 4 * RND.random()))
    big = bpy.data.textures.new('b', 'CLOUDS')
    big.noise_scale = 1.9
    big.noise_depth = 5
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=1)
    ball = bpy.context.object
    bv, bf = P.take(ball)
    bpy.data.objects.remove(ball)
    for x, y, zc, r in crowns:
        o = put(bv * np.array([r, r, r * 1.12]), bf, wood, True)
        o.location, o.rotation_euler = (x, y, zc), (0, 0, RND.random() * TAU)
        d = o.modifiers.new('d', 'DISPLACE')
        d.texture, d.strength, d.texture_coords, d.mid_level = big, r * .75, 'GLOBAL', .5
    for name, (V, F) in heaps.items():
        put(V, F, bpy.data.materials[name])
    # moonlight from ahead and the left, a blue night, and the lamps
    sun = bpy.data.lights.new('moon', 'SUN')
    sun.energy, sun.color, sun.angle = 2.5, (.60, .75, 1.0), .015
    o = bpy.data.objects.new('moon', sun)
    sc.collection.objects.link(o)
    from mathutils import Vector
    lon, lat = math.radians(-36), math.radians(40)            # higher than it looks, or the trees would shade it all
    way = Vector((math.cos(lat) * math.cos(lon), math.cos(lat) * math.sin(lon), math.sin(lat)))
    o.rotation_euler = way.to_track_quat('Z', 'Y').to_euler()
    w = bpy.data.worlds.new('night')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (.055, .095, .20, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = .62
    # the picture, all round from the window side of the room
    cam = bpy.data.cameras.new('c')
    c = bpy.data.objects.new('c', cam)
    sc.collection.objects.link(c)
    c.location = (0, 0, EYE)
    c.rotation_euler = (math.pi / 2, 0, -math.pi / 2)
    cam.type = 'PANO'
    q = cam if hasattr(cam, 'panorama_type') else cam.cycles
    q.panorama_type = 'EQUIRECTANGULAR'
    q.longitude_min, q.longitude_max, q.latitude_min, q.latitude_max = (math.radians(v) for v in (-LON, LON, LO, HI))
    cam.clip_end = 2000
    sc.camera = c
    r = sc.render
    r.engine, r.resolution_x, r.resolution_y, r.resolution_percentage, r.film_transparent = 'CYCLES', W, H, 100, True
    r.image_settings.file_format, r.image_settings.color_mode = 'OPEN_EXR', 'RGBA'
    sc.view_settings.view_transform = 'Raw'
    cy = sc.cycles
    cy.device, cy.samples, cy.use_denoising, cy.max_bounces, cy.use_adaptive_sampling, cy.adaptive_threshold = 'CPU', samples, True, 3, True, .03
    r.filepath = os.path.join(out, 'garden.exr')
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(r.filepath)
    A = np.empty(W * H * 4, np.float32)
    im.pixels.foreach_get(A)
    np.save(os.path.join(out, 'garden.npy'), A.reshape(H, W, 4)[::-1])
    os.remove(r.filepath)
    print('garden rendered')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 48)
