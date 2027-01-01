"""The downs round Stonehenge at sunrise on midsummer's day, seen between its stones:
    /opt/bv/bin/python rooms/stonehenge/far.py OUT SKY SAMPLES SCALE LAYERS
Three layers side by side that make the whole round (far.json): front, east, west. The ring of white chalk bank and
ditch, the avenue that runs from it toward the sun, the Heel Stone, people who have come to see it rise; mist in the
hollows; barrows and woods on the ridges; the river in the east, the timber circle south of it, the village in the west.
In the room's units, M of them a metre; the ground is at G0, north and the sun at -z."""
import math, os, sys
import numpy as np
import bpy
here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(here, '../..'), here]
import sdf as S
import vista as W
from folk import figure
from surfaces import field, ss
from vista import BIG, FINE, TAU, heap, look, material, mesh, put, scatter, spun, tube

M, G0, EYE, f32 = 4.44, -4.6, (0.0, 5.5, 0.0), np.float32
EL = math.radians(5.2)
SUN = (0.0, math.sin(EL), -math.cos(EL))
R = np.random.default_rng(2500)
AWAY, TOWARD = (.50, .47, .70), (2.75, 1.25, .56)          # the mist: away from the sun, and toward it


# ---- mist: thick along the ground, thin above, golden toward the sun -----------------------------------------------------
def nodes(m):
    N, k = W.links(m)

    def op(o, *q):
        e = N.new('ShaderNodeMath')
        e.operation = o
        for i, v in enumerate(q):
            if isinstance(v, (int, float)):
                e.inputs[i].default_value = v
            else:
                k.new(v, e.inputs[i])
        return e.outputs[0]
    return N, k, op


def glow(N, k, op):
    """the colour of the mist in the direction one looks"""
    g, dot, mix = N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeVectorMath'), N.new('ShaderNodeMix')
    dot.operation, mix.data_type = 'DOT_PRODUCT', 'RGBA'
    k.new(g.outputs['Incoming'], dot.inputs[0])
    dot.inputs[1].default_value = (-SUN[0], SUN[2], 0)
    c = op('ADD', op('MULTIPLY', dot.outputs['Value'], .5), .5)
    side = op('ADD', op('MULTIPLY', op('POWER', c, 3.4), .62), op('MULTIPLY', op('POWER', c, 60.0), .62))
    mix.clamp_factor = False
    k.new(side, mix.inputs['Factor'])
    mix.inputs['A'].default_value, mix.inputs['B'].default_value = (*AWAY, 1), (*TOWARD, 1)
    e = N.new('ShaderNodeEmission')
    k.new(mix.outputs['Result'], e.inputs['Color'])
    return e, g


def haze(m, shader, clear=11000.0, thick=1150.0, deep=17.0):
    N, k, op = nodes(m)
    e, g = glow(N, k, op)
    d, lp, xyz = N.new('ShaderNodeCameraData').outputs['View Distance'], N.new('ShaderNodeLightPath'), N.new('ShaderNodeSeparateXYZ')
    k.new(g.outputs['Position'], xyz.inputs[0])
    dens = lambda y: op('EXPONENT', op('MINIMUM', op('MULTIPLY', op('SUBTRACT', y, G0), -1 / deep), .9))
    mean = op('DIVIDE', op('ADD', op('ADD', dens(xyz.outputs[2]), dens(op('MULTIPLY', op('ADD', xyz.outputs[2], EYE[1]), .5))), math.exp(-(EYE[1] - G0) / deep)), 3.0)
    far = op('SUBTRACT', 1.0, op('EXPONENT', op('MULTIPLY', op('MULTIPLY', d, op('ADD', op('DIVIDE', mean, thick), 1 / clear)), -1.0)))
    mx = N.new('ShaderNodeMixShader')
    k.new(op('MULTIPLY', far, lp.outputs['Is Camera Ray']), mx.inputs['Fac'])
    k.new(shader, mx.inputs[1])
    k.new(e.outputs[0], mx.inputs[2])
    k.new(mx.outputs[0], N['Material Output'].inputs['Surface'])


W.haze = haze


def veil(name, scale, most, soft=1.0, strong=1.0):
    """a bank of mist or a plume of smoke: picture coordinates x along (soft clumps `scale` a unit), y from its foot to its head"""
    m = bpy.data.materials.new(name)
    N, k, op = nodes(m)
    N.remove(N['Principled BSDF'])
    e, _ = glow(N, k, op)
    e.inputs['Strength'].default_value = strong
    uv, xyz, n, st = N.new('ShaderNodeTexCoord').outputs['UV'], N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeTexNoise'), N.new('ShaderNodeVectorMath')
    st.operation = 'MULTIPLY'
    k.new(uv, xyz.inputs[0])
    k.new(uv, st.inputs[0])
    st.inputs[1].default_value = scale
    k.new(st.outputs[0], n.inputs['Vector'])
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Roughness'].default_value = 1.0, 5, .55
    y = xyz.outputs[1]
    prof = op('MULTIPLY', op('MINIMUM', op('MULTIPLY', y, 6.0), 1.0), op('POWER', op('MAXIMUM', op('SUBTRACT', 1.0, y), 0.0), 1.6 * soft))
    a = op('MULTIPLY', op('MULTIPLY', prof, op('MINIMUM', op('MAXIMUM', op('MULTIPLY', op('SUBTRACT', n.outputs['Fac'], .32), 3.0), 0.0), 1.0)), most)
    if name == 'smoke':                                                 # soft at both sides
        x = op('SUBTRACT', op('MULTIPLY', xyz.outputs[0], 2.0), 1.0)
        a = op('MULTIPLY', a, op('SUBTRACT', 1.0, op('MULTIPLY', x, x)))
    lp, t, mx = N.new('ShaderNodeLightPath'), N.new('ShaderNodeBsdfTransparent'), N.new('ShaderNodeMixShader')
    k.new(op('MULTIPLY', a, lp.outputs['Is Camera Ray']), mx.inputs['Fac'])
    k.new(t.outputs[0], mx.inputs[1])
    k.new(e.outputs[0], mx.inputs[2])
    k.new(mx.outputs[0], N['Material Output'].inputs['Surface'])
    return m


# ---- the land -------------------------------------------------------------------------------------------------------------
AT = np.array([0, 200, 420, 900, 1600, 2600, 4200, 7000, 12000.0])
UPS = np.array([[0, 0, 0, -13, -34, 14, 62, 128, 150], [0, 0, 0, -12, -32, 2, 92, 225, 260], [0, 0, 0, -16, -40, -22, 62, 205, 260], [0, 0, 0, -10, -18, 34, 112, 190, 220],
                [0, 0, 0, 5, 24, 72, 98, 150, 180], [0, 0, 0, -4, 8, 62, 132, 240, 270], [0, 0, 0, -8, -14, 26, 122, 250, 280], [0, 0, 0, -10, -28, 26, 72, 190, 230.0]])
BARROWS = [(-37, 2650, 74, 34), (-31.5, 2700, 62, 30), (-25.5, 2650, 84, 40), (-19.5, 2750, 58, 27), (13.5, 2600, 70, 33), (19.8, 2650, 88, 40), (26.5, 2600, 60, 28), (34, 2700, 72, 32),
           (-128, 1180, 40, 17), (-121, 1230, 46, 20), (-113, 1160, 38, 15), (168, 1500, 52, 24), (177, 1540, 44, 19), (-172, 1480, 56, 25), (72, 2900, 80, 36), (82, 2850, 66, 30)]


def spot(az, d):
    a = math.radians(az)
    return math.sin(a) * d, -math.cos(a) * d


def river(x, z):
    """how far from the middle of the river, which winds from the north-east round to the south"""
    a = np.degrees(np.arctan2(x, -z))
    return np.hypot(x, z) - (1720 + 210 * np.sin(a * .115) + 90 * np.sin(a * .29 + 1)), (a > 34) & (a < 158)


def gate(x, z):
    a = np.degrees(np.arctan2(x, -z))
    return np.maximum(ss(11.5, 9.0, np.abs(a)), ss(4.0, 2.5, np.abs(np.abs(a) - 172)))


def land(x, z):
    x, z = np.asarray(x, float), np.asarray(z, float)
    d, a = np.hypot(x, z), (np.degrees(np.arctan2(x, -z)) % 360) / 45
    i = np.floor(a).astype(int) % 8
    t = a - np.floor(a)
    t = t * t * (3 - 2 * t)
    col = [np.interp(d, AT, UPS[k]) for k in range(8)]
    h = np.choose(i, col) * (1 - t) + np.choose((i + 1) % 8, col) * t
    h = G0 + h + (look(BIG, x, z, 3600) * 3.0 + look(BIG, z, x, 1500) * 1.6) * ss(420, 1400, d) * np.minimum(1 + d / 1600, 5) + look(FINE, x, z, 420) * .45 * ss(200, 330, d)
    g = 1 - gate(x, z)
    w = 1 + .12 * look(FINE, x, z, 90)
    h = h + g * (5.6 * w * np.exp(-((d - 244) / 9.5) ** 2) - 5.4 * np.exp(-((d - 268) / 9.0) ** 2))
    v = ss(-300, -330, z) * ss(-1500, -1250, z)
    for q in (-1, 1):
        h = h + v * (2.4 * np.exp(-((x - q * 46) / 5) ** 2) - 2.0 * np.exp(-((x - q * 58) / 5) ** 2))
    for az, r, wide, up in BARROWS:
        X, Z = spot(az, r)
        h = h + up * np.maximum(0, 1 - ((x - X) ** 2 + (z - Z) ** 2) / wide ** 2) ** .85
    e, on = river(x, z)
    return h - 7 * np.exp(-(e / 60) ** 2) * on


def ground(m):
    a = np.radians(np.linspace(-180, 180, 901))
    d = np.concatenate([np.linspace(120, 330, 90), np.geomspace(333, 11500, 170)])
    X, Z = np.sin(a)[None] * d[:, None], -np.cos(a)[None] * d[:, None]
    Y = land(X, Z)
    n = len(a)
    i = (np.arange(len(d) - 1)[:, None] * n + np.arange(n - 1)[None]).reshape(-1)
    r = np.hypot(X, Z)
    n1, n2, n3 = look(BIG, X, Z, 900), look(FINE, X, Z, 160), look(FINE, Z, X, 44)
    c = np.array((.135, .165, .060)) * (1 - ss(-.4, 1.4, n1 + .5 * n2)[..., None]) + np.array((.27, .245, .105)) * ss(-.4, 1.4, n1 + .5 * n2)[..., None]
    c = c * (1 + .16 * n2 + .12 * n3)[..., None]
    chalk = np.zeros(X.shape)
    g = 1 - gate(X, Z)
    chalk += g * ss(.35, .8, np.exp(-((r - 249) / 13) ** 2) + .22 * n3) * .85 + g * ss(.5, .95, np.exp(-((r - 268) / 9) ** 2) + .2 * n3) * .7
    v = ss(-300, -330, Z) * ss(-1500, -1250, Z)
    for q in (-1, 1):
        chalk += v * ss(.5, 1.0, np.exp(-((X - q * 51) / 8) ** 2) + .25 * n3) * .8
    chalk += .55 * np.exp(-((X - 5 * np.sin(Z / 60)) / (7 + 2 * n3)) ** 2) * (Z < 0) * (Z > -1500)                         # the way trodden to the sun
    for az in (-96, 128):                                                                                                  # and to the village and the timber circle
        u = math.radians(az)
        chalk += .4 * np.exp(-((X * math.cos(u) + Z * math.sin(u) + 14 * np.sin(r / 70)) / (6 + 2 * n3)) ** 2) * (X * math.sin(u) - Z * math.cos(u) > 0) * (r < 760)
    chalk = np.clip(chalk, 0, 1)[..., None]
    c = c * (1 - chalk) + np.array((.70, .65, .54)) * (1 + .08 * n3)[..., None] * chalk
    # little fields of barley and flax beside the village
    for x0, z0, w, h, t, q in ((-640, 130, 90, 60, .3, (.42, .31, .10)), (-735, 105, 80, 70, .3, (.20, .24, .10)), (-660, 215, 100, 60, .3, (.46, .35, .12)), (-770, 200, 80, 80, .3, (.40, .30, .11)), (-880, 60, 110, 90, .3, (.44, .33, .11)), (840, 420, 120, 90, -.5, (.44, .33, .11)), (930, 330, 100, 80, -.5, (.24, .27, .11))):
        u, k = (X - x0) * math.cos(t) + (Z - z0) * math.sin(t), -(X - x0) * math.sin(t) + (Z - z0) * math.cos(t)
        on = (ss(w, w - 8, np.abs(u) * 2) * ss(h, h - 8, np.abs(k) * 2))[..., None]
        c = c * (1 - on) + np.array(q) * (1 + .10 * np.sin(k * 1.4) + .1 * n3)[..., None] * on
    put(mesh('land', [(np.stack([X, Y, Z], -1).reshape(-1, 3), np.stack([i, i + 1, i + n + 1, i + n], 1), m['land'], {'col': c.reshape(-1, 3), 'smooth': True})]))
    # the river, level with its banks
    a = np.radians(np.linspace(35, 157, 260))
    A = np.degrees(a)
    mid = 1720 + 210 * np.sin(A * .115) + 90 * np.sin(A * .29 + 1)
    V = np.concatenate([np.stack([np.sin(a) * (mid + s * 34), land(np.sin(a) * mid, -np.cos(a) * mid) + 3.2, -np.cos(a) * (mid + s * 34)], 1) for s in (-1, 1)])
    i = np.arange(len(a) - 1)
    put(mesh('river', [(V, np.stack([i, i + 1, i + 1 + len(a), i + len(a)], 1), m['water'])]))


# ---- what stands on it ----------------------------------------------------------------------------------------------------
def rock(w, d, h, seed, point=.6):
    """a rough stone, its foot in the ground: an egg pressed square, then beaten"""
    r = np.random.default_rng(seed)
    u, v = np.meshgrid(np.linspace(0, TAU, 49)[:-1], np.linspace(-.25, 1, 26))
    c, s = np.cos(u), np.sin(u)
    q = (np.abs(c) ** 3.4 + np.abs(s) ** 3.4) ** (-1 / 3.4)
    k = np.clip(1 - np.maximum(0, v) ** 5, 0, 1) ** .5 * (1 - (1 - point) * np.maximum(0, v) ** 1.6)
    X, Y, Z = c * q * k * w / 2, v * h, s * q * k * d / 2
    o = r.uniform(0, 500)
    e = look(BIG, X * 1.3 + o, Y + Z * .7, 9 * h / 4) * .045 * w + look(FINE, X + o, Y + Z, 2.4 * h / 4) * .012 * w
    X, Z = X + e * c, Z + e * s
    n = 48
    i = (np.arange(25)[:, None] * n + np.arange(n)[None]).reshape(-1)
    j = (np.arange(25)[:, None] * n + (np.arange(n)[None] + 1) % n).reshape(-1)
    return np.stack([X, Y, Z], -1).reshape(-1, 3), np.stack([i, i + n, j + n, j], 1)


def ox(seed):
    r = np.random.default_rng(seed)
    low = seed % 2

    def f(p):
        d = S.bar(p, (0, 1.12, -.75), (0, 1.16, .55), .36, .40)
        d = S.smin(d, S.egg(p, (0, 1.42, .48), (.26, .24, .34)), .12)
        head = (0, .55, 1.32) if low else (0, 1.42, 1.28)
        d = S.smin(d, S.bar(p, (0, 1.22, .6), head, .24, .15), .10)
        d = S.smin(d, S.bar(p, head, np.array(head) + (0, -.26, .26), .13, .085), .05)
        for s in (-1, 1):
            for z in (-.82, .52):
                d = S.smin(d, S.bar(p, (s * .20, .95, z), (s * .20, .03, z + .04), .13, .065), .06)
            h = np.array(head) + (s * .08, .10, -.02)
            d = np.minimum(d, S.rope(p, [h, h + (s * .22, .10, .04), h + (s * .30, .34, .12)], [.05, .04, .012]))
        return np.minimum(d, S.rope(p, [(0, 1.38, -1.08), (.03, 1.0, -1.24), (.0, .5, -1.22)], [.045, .03, .05]))
    V, F, _ = S.mesh(f, (-.6, -.03, -1.5), (.6, 2.2, 2.0), .055)
    c = np.array(((.16, .075, .035), (.30, .20, .11), (.055, .035, .022), (.42, .33, .22))[seed % 4]) * r.uniform(.8, 1.2)
    return V, F, np.tile(c, (len(V), 1)) * (1 - .35 * ss(.5, .1, V[:, 1]))[:, None]


def house(m, seed):
    """walls of wattle and daub on a round-cornered square, a deep hat of thatch, a door"""
    r = np.random.default_rng(seed)
    w = r.uniform(3.0, 3.8)
    seg = 40
    a = np.arange(seg) / seg * TAU
    q = (np.abs(np.cos(a)) ** 5 + np.abs(np.sin(a)) ** 5) ** (-1 / 5)

    def shell(rows, sq):
        V = np.concatenate([np.stack([np.cos(a) * x * (1 + (q - 1) * s), 0 * a + y, np.sin(a) * x * (1 + (q - 1) * s)], 1) for (x, y), s in zip(rows, sq)])
        i = (np.arange(len(rows) - 1)[:, None] * seg + np.arange(seg)[None]).reshape(-1)
        j = (np.arange(len(rows) - 1)[:, None] * seg + (np.arange(seg)[None] + 1) % seg).reshape(-1)
        return V, np.stack([i, i + seg, j + seg, j], 1)
    h = r.uniform(2.3, 2.6)
    top = h + w * r.uniform(.74, .86)
    rows, sq = [], []
    for k in range(7):                                                 # the thatch lies in courses
        t = k / 7
        x = (w + .85) * (1 - t ** 1.25) + .16
        y = h - .50 + (top - h + .50) * t
        rows += [(x, y), (x - .10, y + .20)]
        sq += [1 - t, 1 - t]
    rows += [(.16, top), (.03, top + .30)]
    sq += [0, 0]
    V, F = shell(rows, sq)
    V[:, 1] += .05 * look(FINE, V[:, 0] * 3 + V[:, 1] * 2, V[:, 2] * 3, 6)
    WV, WF = shell([(w, -.4), (w, h)], [1, 1])
    dx = .5
    D = np.array([(-dx, 0, w + .03), (dx, 0, w + .03), (dx, 1.75, w + .03), (-dx, 1.75, w + .03)])
    P = [(V, F, m['thatch'], {'smooth': False}), (WV, WF, m['daub'], {'smooth': True}), (D, np.array([(0, 1, 2, 3)]), m['inside'])]
    P.append((*heap([tube([(s * .62, 0, w + .05), (s * .60, 1.85, w + .05)], .07, 6) for s in (-1, 1)] + [tube([(-.8, 1.86, w + .06), (.8, 1.86, w + .06)], .08, 6)]), m['wood'], {'smooth': True}))
    return mesh('house%d' % seed, P)


def timbers(m):
    """six rings of oak posts, the tallest ring with beams across their heads"""
    P, r = [], np.random.default_rng(6)
    for rad, n, th, h in ((19.5, 52, .24, 3.4), (16.5, 32, .30, 4.4), (13.2, 16, .46, 7.0), (10.0, 18, .28, 4.8), (7.2, 16, .24, 4.0), (4.6, 10, .22, 3.4)):
        for i in range(n):
            a = i / n * TAU
            x, z = math.sin(a) * rad, math.cos(a) * rad
            H = h * r.uniform(.96, 1.05)
            P.append(tube([(x, -.5, z), (x, H * .5, z), (x + r.normal(0, .04), H, z)], [th, th * .96, th * .92], 9))
            P.append((np.array([(x, H, z)] + [(x + math.cos(b) * th * .92, H, z + math.sin(b) * th * .92) for b in np.arange(9) / 9 * TAU]), np.array([(0, 1 + (j + 1) % 9, 1 + j, 1 + j) for j in range(9)])))
            if h > 6 or h == 4.4:
                b = (i + 1) / n * TAU
                P.append(tube([(x, H + .2, z), (math.sin(b) * rad, h + .2, math.cos(b) * rad)], th * .75, 8))
    return mesh('timbers', [(*heap(P), m['wood'], {'smooth': True})])


def plume(m, x, z, h, w, lean):
    """smoke that rises straight in the still air, then leans: a card that faces the eye"""
    y, n = float(land(x, z)), 16
    t = np.linspace(0, 1, n)
    ax = np.array((-z, x)) / math.hypot(x, z)                                            # across the line of sight
    s = lean * t ** 1.8 + .22 * w * np.sin(t * 7 + x) * t
    half = w * (.07 + .93 * t ** 1.15) / 2
    V = np.concatenate([np.stack([x + ax[0] * (s + q * half), y + 4.5 * M + t * h, z + ax[1] * (s + q * half)], 1) for q in (-1, 1)])
    i = np.arange(n - 1)
    F = np.stack([i, i + n, i + n + 1, i + 1], 1)
    uv = np.stack([np.concatenate([0 * t, 0 * t + 1]), np.concatenate([t, t])], 1)
    put(mesh('plume', [(V, F, m['smoke'], {'uv': uv[F].reshape(-1, 2)})]))


def banks(m):
    """mist in long flat banks, one behind the other"""
    for r, foot, h, most in ((205, -1.0, 9, 'thin'), (330, -3, 13, 'thin'), (470, -4, 17, 'bank'), (720, -10, 26, 'bank'), (1100, -24, 40, 'bank'), (1700, -44, 62, 'thick'), (2400, -30, 84, 'thick'), (3500, 10, 110, 'thick'), (5400, 60, 150, 'thick')):
        n = 240
        a = np.linspace(-math.pi, math.pi, n + 1)
        b = h * (1 + .35 * np.sin(a * 5 + r) + .2 * np.sin(a * 13 + r * 2))
        V = np.concatenate([np.stack([np.sin(a) * r, G0 + foot + 0 * a, -np.cos(a) * r], 1), np.stack([np.sin(a) * r, G0 + foot + b, -np.cos(a) * r], 1)])
        i = np.arange(n)
        F = np.stack([i, i + 1, i + n + 2, i + n + 1], 1)
        uv = np.stack([np.concatenate([a, a]) / TAU * (14 + r * .004), np.concatenate([0 * a, 0 * a + 1])], 1)
        put(mesh('bank', [(V, F, m[most], {'uv': uv[F].reshape(-1, 2)})]))


def build():
    q = lambda n, c, r=.9, **o: material(n, c, r, **o)
    m = {
        'land': q('land', None, 1.0, noise=.16, scale=.09), 'water': q('water', (.03, .045, .055), .06), 'stone': q('stone', (.33, .30, .245), .95, noise=.20, scale=.22, bump=.5), 'folk': q('folk', None, .9), 'beast': q('beast', None, .9),
        'thatch': q('thatch', (.34, .245, .115), 1.0, noise=.24, scale=1.6, bump=.05), 'daub': q('daub', (.50, .40, .27), .95, noise=.16, scale=.9), 'wood': q('wood', (.23, .155, .085), .9, noise=.22, scale=1.1), 'inside': q('inside', (.012, .009, .007), 1),
        'leaf': q('leaf', (.075, .115, .032), .9, thin=.35, vary=.35), 'bark': q('bark', (.10, .075, .055), .95), 'blade': q('blade', (.165, .205, .070), 1.0, thin=.45, vary=.3), 'fire': W.lamp('fire', None, (120, 50, 14)),
        'thin': veil('thin', (1.3, 1.6, 1), .42), 'bank': veil('bank', (1.0, 1.4, 1), .62), 'thick': veil('thick', (.9, 1.2, 1), .80, .8), 'smoke': veil('smoke', (1.3, 2.6, 1), .72, .42, strong=1.25),
    }
    ground(m)
    banks(m)
    on = lambda x, z, dy=0.0: (x, float(land(x, z)) + dy, z)
    # the Heel Stone leans toward the circle, just beside the way of the sun; two more by the gate, the station stones
    put(mesh('heel', [(*rock(2.7, 2.3, 4.9, 4, .55), m['stone'], {'smooth': True})]), on(13.5, -346), .5, M, (.20, .06))
    put(mesh('gate', [(*rock(2.1, 1.2, 3.1, 9, .7), m['stone'], {'smooth': True})]), on(-30, -262), .2, M, (.04, -.03))
    put(mesh('gate', [(*rock(2.0, 1.3, 2.8, 12, .7), m['stone'], {'smooth': True})]), on(33, -258), -.3, M, (.02, .05))
    for i, az in enumerate((-63, 117, 63, -117)):
        put(mesh('station', [(*rock(1.7, 1.2, 2.3, 20 + i, .7), m['stone'], {'smooth': True})]), on(*spot(az, 222)), az, M, (.03, .03))
    # woods on the ridges, trees by the river, a few on the slopes
    T = [W.tree('oak%d' % i, 30 + i, m, m['leaf'], r, h, s, 1.0) for i, (r, h, s) in enumerate(((5.0, 1.7, 1.12), (4.0, 2.2, 1.35), (5.8, 1.5, .98)))]
    P = [[], [], []]
    n1 = lambda x, z: float(look(BIG, x, z, 1700))
    for _ in range(26000):
        az, d = R.uniform(-180, 180), 700 + 5600 * R.random() ** .8
        x, z = spot(az, d)
        if d < 1500 and abs(az) < 24 or abs(az) < 3.4:
            continue
        e, by = river(np.array(x), np.array(z))
        k = ss(.75, 1.25, n1(x, z)) * ss(900, 2200, d) + (.55 * math.exp(-((abs(float(e)) - 62) / 26) ** 2) if by else 0) + .006
        if any(math.hypot(x - a, z - b) < w * 1.15 for a, b, w in ((*spot(u, r), w) for u, r, w, _ in BARROWS)) or R.random() > k:
            continue
        P[int(R.integers(0, 3))].append((x, float(land(x, z)) - 1.2, z))
    for t, L in zip(T, P):
        scatter(t, L, R.random(len(L)) * TAU, M * R.uniform(.75, 1.35, len(L)))
    print('trees', [len(p) for p in P], flush=True)
    # seeding grass near by, its heads in the light
    B = W.tuft('grass', 3, m['blade'], 60, 3.2, 3.6, .07)
    a, d = R.uniform(0, 360, 6000), 170 + 170 * R.random(6000) ** 1.3
    X, Z = np.sin(np.radians(a)) * d, -np.cos(np.radians(a)) * d
    k = (np.abs(X) > 14) | (Z > 0)
    scatter(B, np.stack([X, land(X, Z), Z], 1)[k], R.random(k.sum()) * TAU, R.uniform(.45, 1.05, k.sum()))
    # the village in the west, the timber circle in the south-east; smoke over both
    H = [house(m, i) for i in range(4)]
    for i, (az, d, turn) in enumerate(((-84, 470, 1.2), (-90, 560, 1.7), (-79, 600, 1.0), (-96, 500, 1.9), (-101, 610, 1.5), (-86, 690, 1.3), (-74, 520, .8), (-107, 520, 2.1), (-92, 760, 1.6), (-68, 640, .9), (-112, 640, 2.0), (-99, 760, 1.8), (-80, 820, 1.2), (-71, 760, .9), (64, 560, -1.2), (70, 640, -1.0), (58, 690, -.9))):
        x, z = spot(az, d)
        put(H[i % 4], on(x, z), turn, M * (1.0 + .12 * (i % 3)))
        if i % 3 == 0:
            plume(m, x, z, 100 + 26 * (i % 4), 40 + 5 * (i % 4), 62 + 9 * (i % 5))
    x, z = spot(128, 640)
    put(timbers(m), on(x, z), 0.2, M)
    plume(m, x, z, 130, 40, 46)
    # cattle and sheep on the grass
    for i in range(34):
        az = [(-150, 9), (-55, 6), (96, 9), (160, 8), (36, 5)][i % 5]
        x, z = spot(R.normal(az[0], az[1]), R.uniform(330, 700))
        put(mesh('ox', [(*ox(i % 8)[:2], m['beast'], {'col': ox(i % 8)[2], 'smooth': True})]) if i < 8 else OX[i % 8], on(x, z), R.random() * TAU, M * R.uniform(.85, 1.05)) if i >= 8 else OX.append(mesh('ox%d' % i, [(*ox(i)[:2], m['beast'], {'col': ox(i)[2], 'smooth': True})]))
    folk(m, on)


OX = []


def folk(m, on):
    """those who come up the avenue two and two with torches, and those who already stand and wait for the sun"""
    cloth = ((.46, .38, .27), (.27, .16, .09), (.62, .56, .44), (.33, .24, .16), (.40, .15, .07), (.20, .22, .24), (.50, .33, .12))
    P = [[mesh('%s%d' % (kind, i), [(*figure(kind, c, i)[:2], m['folk'], {'col': figure(kind, c, i)[2], 'smooth': True})]) for i, c in enumerate(cloth)] for kind in ('standing', 'striding')]
    flame = W.blaze('torch', m['fire'], 3, 5)
    pole = mesh('pole', [(*tube([(0, 0, 0), (0, 2.3, 0)], [.03, .045], 6), m['wood'])])
    n = 0
    for i in range(34):
        for q in (-1, 1):
            z = -300 - i * 17 - R.uniform(-3, 3)
            x = q * (5.5 + R.uniform(-1, 2)) + 5 * math.sin(z / 60)
            put(P[1][int(R.integers(0, 7))], on(x, z), R.normal(0, .2), M * R.uniform(.94, 1.06))
            if (i + (q > 0)) % 3 == 0:
                put(pole, on(x + q * 1.3, z, .5 * M), 0, M, (.05, q * .12))
                put(flame, on(x + q * 2.4, z, 2.7 * M), 0, M * .62)
            n += 1
    for az, d, k in ((-22, 224, 5), (-34, 214, 4), (-47, 226, 6), (17, 226, 5), (28, 212, 4), (41, 224, 6), (55, 216, 4), (-72, 220, 5), (78, 224, 4), (101, 216, 5), (-104, 222, 5), (138, 214, 4), (-141, 220, 5), (163, 226, 4)):
        for i in range(k):
            x, z = spot(az + (i - (k - 1) / 2) * 1.35 + R.normal(0, .2), d + R.uniform(-5, 5))
            s = R.uniform(.60, .72) if R.random() < .22 else R.uniform(.95, 1.06)                                              # children, too
            put(P[0][int(R.integers(0, 7))], on(x, z), math.pi + R.normal(0, .5), M * s)
            n += 1
    print('people', n, flush=True)


def main(out, sky, samples, scale, layers):
    W.begin('stonehenge', EYE, SUN)
    build()
    W.light(np.load(os.path.join(sky, 'sky.npy')) * 1.3, 26.0, (1.0, .48, .177), .012, 6.0)
    os.makedirs(out, exist_ok=True)
    for l in layers:
        W.render(out, l, samples, scale)


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], int(a[2]), float(a[3]), a[4].split(','))
