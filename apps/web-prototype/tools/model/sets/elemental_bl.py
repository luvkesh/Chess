"""Fire and Ice from TRELLIS's sculptures of the set's pictures, finished in Blender (bl.py):
the Ice army frosted glass with deep blue and lit white, the Fire army dark lava stone with
glowing lava and a gold crown, each on a crisp turned foot.
  /opt/bv/bin/python tools/model/bl.py elemental_bl OUT.jpg k w"""
import os

import cv2
import numpy as np

import bl
import lumen_bl as lu

PICS = 'tools/model/pics/elemental-ref'      # the hero pictures cut out (tripo-inputs/elemental)
DETAIL = PICS
TRIPO = '/mnt/project-files/set-remodel/trellis/elemental'
SET = 'elemental'
HEIGHTS = {'k': 1.750, 'q': 1.577, 'b': 1.438, 'n': 1.284, 'r': 1.298, 'p': 0.817}   # game units (sets/elemental.py)
EYE = (6.0, 0.6)
VIEW = {'view': 'Standard', 'look': 'None', 'exposure': -1.0}

_ICE = bl.mat((246, 232, 214), 0.08, coat=0.9, glass=0.35, ior=1.31)
_DEEP = bl.mat((200, 110, 40), 0.1, coat=0.9, glass=0.2, ior=1.31, glow=0.2)
_FROST = bl.mat((255, 250, 240), 0.15, coat=0.6, glow=0.35)
_ROCK = bl.mat((30, 40, 60), 0.35, 0.3, coat=0.3)
_LAVA = bl.mat((20, 110, 255), 0.4, glow=1.0, wear=0.0)
_GOLD = bl.mat((60, 165, 235), 0.2, 1.0)
MATS = {'w': {'body': _ICE, 'deep': _DEEP, 'glow': _FROST, 'gold': _ICE},
        'b': {'body': _ROCK, 'glow': _LAVA, 'gold': _GOLD, 'deep': _ROCK}}
PALETTE = {'w': {}, 'b': {}}
YAW = {'bq': 230}     # degrees, where the outline search picks the back of a figure


def _classes(pic, side):
    """the picture's parts as masks: Ice - deep blue, lit white; Fire - glowing lava, gold"""
    L = pic.lab()
    a, b = L[..., 1] - 128.0, L[..., 2] - 128.0
    hue = np.degrees(np.arctan2(b, a))
    ch = np.hypot(a, b)
    inside = pic.dmask > 0
    if side == 'w':
        deep = (ch > 30) & (hue < -50) & (hue > -150) & (L[..., 0] < 170) & inside
        lit = (L[..., 0] > 235) & inside
        return [('deep', deep), ('glow', lit)]
    lava = (L[..., 0] > 150) & (ch > 45) & (hue > 30) & (hue < 95) & inside
    gold = (L[..., 0] > 110) & (L[..., 0] <= 150) & (ch > 35) & (hue > 55) & (hue < 95) & inside
    return [('gold', gold), ('glow', lava)]


def _ss(x, a, b):
    return np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))


def vcfinish(P, ob, smooth=3):
    """TRELLIS's own colours (they wrap the whole sculpture, the picture's only its front),
    smoothed and deepened, as one material: Ice frosted glass whose white parts glow, Fire dark
    stone whose orange parts glow as lava and whose yellow parts are gold metal"""
    import bpy
    import bmesh
    me = ob.data
    ca = me.color_attributes.active_color or me.color_attributes[0]
    nv = len(me.vertices)
    n = len(ca.data)
    col = np.empty(n * 4, np.float32)
    ca.data.foreach_get('color_srgb', col)
    col = col.reshape(n, 4)[:, :3]
    if ca.domain != 'POINT':
        li = np.empty(len(me.loops), np.int64)
        me.loops.foreach_get('vertex_index', li)
        acc = np.zeros((nv, 3), np.float32); c = np.zeros(nv, np.float32)
        np.add.at(acc, li, col); np.add.at(c, li, 1)
        col = acc / np.maximum(c, 1)[:, None]
    bm = bmesh.new(); bm.from_mesh(me)
    a = np.array([e.verts[0].index for e in bm.edges]); b = np.array([e.verts[1].index for e in bm.edges])
    bm.free()
    for _ in range(smooth):
        acc = col.copy(); c = np.ones(nv, np.float32)
        np.add.at(acc, a, col[b]); np.add.at(acc, b, col[a]); np.add.at(c, a, 1); np.add.at(c, b, 1)
        col = acc / c[:, None]
    hsv = cv2.cvtColor((col[None].clip(0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2HSV)[0].astype(np.float32)
    H, S, V = hsv[:, 0] * 2, hsv[:, 1] / 255, hsv[:, 2] / 255
    env = lambda k, d: float(os.environ.get(k, d))
    w = P.side == 'w'
    if w:
        S2 = np.clip(S * env('ESAT', 2.0), 0, 1); V2 = V ** env('EGAM', 1.6)
        H = np.where((H > 150) & (H < 215), H + env('HSHIFT', 14), H)     # TRELLIS's teal to the picture's ice blue
        glow = _ss(V, env('GLO', 0.82), env('GHI', 0.97)) * (S < 0.35)
        metal = np.zeros(nv, np.float32)
    else:
        S2 = np.clip(S * env('ESAT', 1.3), 0, 1); V2 = V ** env('EGAM', 2.0)
        hot = _ss(V, env('GLO', 0.7), env('GHI', 0.95)) * _ss(S, 0.5, 0.75)
        glow = hot * ((H < 48) | (H > 340))
        metal = _ss(S, 0.45, 0.6) * _ss(V, 0.35, 0.5) * (1 - _ss(V, 0.7, 0.85)) * ((H > 28) & (H < 60)) * (1 - glow)
    hsv2 = np.stack([H / 2, S2 * 255, V2 * 255], 1).clip(0, 255).astype(np.uint8)
    rgb = cv2.cvtColor(hsv2[None], cv2.COLOR_HSV2RGB)[0].astype(np.float32) / 255
    if not w:     # TRELLIS paints the Fire army pale yellow: its light read through the picture's ramp
        ramp = np.array([(22, 10, 7), (70, 26, 12), (150, 55, 18), (235, 120, 35), (255, 190, 80)], np.float32) / 255
        x = np.clip(V ** env('RGAM', 2.5), 0, 1) * (len(ramp) - 1)
        i0 = np.minimum(x.astype(int), len(ramp) - 2); f = (x - i0)[:, None]
        rgb = ramp[i0] * (1 - f) + ramp[i0 + 1] * f
        rgb = rgb * (1 - glow[:, None] * 0) 
    lin = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)

    def attr(name, vals):
        at = me.color_attributes.new(name, 'FLOAT_COLOR', 'POINT')
        v4 = np.ones((nv, 4), np.float32); v4[:, :3] = vals
        at.data.foreach_set('color', v4.ravel())
    attr('ecol', lin)
    attr('eglow', np.repeat(glow[:, None], 3, 1))
    attr('emet', np.repeat(metal[:, None], 3, 1))
    m = bpy.data.materials.new(f'el-{P.side}{P.t}')
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    bs = N['Principled BSDF']

    def A(name, out='Color'):
        n_ = N.new('ShaderNodeAttribute'); n_.attribute_name = name; return n_.outputs[out]
    c_ = A('ecol')
    L.new(c_, bs.inputs['Base Color'])
    L.new(A('emet', 'Fac'), bs.inputs['Metallic'])
    bs.inputs['Roughness'].default_value = 0.1 if w else 0.3
    bs.inputs['Coat Weight'].default_value = 0.9 if w else 0.4
    bs.inputs['Coat Roughness'].default_value = 0.04
    if w:
        bs.inputs['Transmission Weight'].default_value = env('GLASS', 0.3)
        bs.inputs['IOR'].default_value = 1.31
    mul = N.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'
    mul.inputs['Factor'].default_value = 1.0
    L.new(c_, mul.inputs['A']); L.new(A('eglow'), mul.inputs['B'])
    L.new(mul.outputs['Result'], bs.inputs['Emission Color'])
    bs.inputs['Emission Strength'].default_value = env('GSTR', 3.0 if w else 4.0)
    me.materials.clear(); me.materials.append(m)
    for p_ in me.polygons:
        p_.material_index = 0
    print(f'    vcfinish {P.side}{P.t}: glow {glow.mean():.0%} metal {metal.mean():.0%}', flush=True)


def figure(P, foot=0.03):
    """TRELLIS's sculpture standing on a crisp turned foot; the picture's parts laid on as
    smooth materials"""
    P.lathe(P.fit(0.0, foot + 0.01), [(1.0, 'body')], name='foot')
    yaw = YAW.get(P.side + P.t)
    if os.environ.get('EYAW'):
        yaw = float(os.environ['EYAW'])
    ob = P.tripo(os.path.join(TRIPO, f'{P.side}-{P.t}', 'model.glb'), cut=foot - 0.012, turned=False, iters=2, yaw=yaw,
                 soft=20 if P.t in 'kqn' else 30)
    if os.environ.get('PICPAINT'):
        P.vgild(ob, sat=2.0)
        maps = [(m, lu._clean(mask.astype(np.uint8), k=5, min_area=0.0004)) for m, mask in _classes(P.pic, P.side)]
        lu.paint(P, ob, maps)
        lu.skin(P, ob, mats=MATS)
    else:
        vcfinish(P, ob)
    return ob


MODELS = {t: figure for t in 'kqbnrp'}
