"""Sarsen (Stonehenge) by the free method (README section 8): every piece is a carved standing
stone, rough sarsen on the light side and blue bluestone on the dark, so all twelve are TRELLIS's
models of their design pictures (pics/sarsen), in the set's own weathered stone (a lathe would
make them too clean).
  /opt/bv/bin/python tools/model/bl.py sarsen_bl OUT.jpg k w"""
import os

import numpy as np

import bl

PICS = os.environ.get('SAR_PICS', '/tmp/claude-0/ref/sarsen')
TRIPO = os.environ.get('SAR_TRELLIS', '/mnt/project-files/set-remodel/trellis/sarsen')   # <piece>/model.glb
TILT = 6.0
HEIGHTS = {'k': 1.6, 'q': 1.5, 'b': 1.4, 'n': 1.2, 'r': 1.0, 'p': 0.9}

# weathered stone: matte, its weathering from TRELLIS's colours (vshade); lichen-pale sarsen, blue-grey bluestone
_SARSEN = bl.mat((148, 176, 190), 0.85, wear=0.3)
_BLUE = bl.mat((46, 32, 22), 0.8, wear=0.3)
_DARK = {'w': bl.mat((110, 130, 145), 0.9), 'b': bl.mat((45, 42, 38), 0.85)}   # the carving's shadowed grooves
MATS = {s: {'body': m, 'gold': _DARK[s], 'ink': _DARK[s]} for s, m in (('w', _SARSEN), ('b', _BLUE))}
PALETTE = {}
YAW = {}                    # 'auto' unless set: the best outline


def vshade(P, ob, k=1.6, name='body', slot=None):
    """the set's stone, its light and dark taken from TRELLIS's own colours (the weathering, the
    carving's grooves, the lichen), relative to their median so the stone keeps the set's tint:
    base = stone colour x (vertex colour / median) ^ k"""
    me = ob.data
    ca = me.color_attributes.active_color or me.color_attributes[0]
    col = np.empty(len(ca.data) * 4, np.float32)
    ca.data.foreach_get('color', col)                       # linear
    med = np.median(col.reshape(-1, 4)[:, :3], axis=0).clip(0.02, 1)
    m = P.m(name).copy()
    m.name = f'{P.side}{P.t}-{name}-vc'
    nt, L = m.node_tree, m.node_tree.links
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    src = bsdf.inputs['Base Color'].links[0].from_socket if bsdf.inputs['Base Color'].links else None
    at = nt.nodes.new('ShaderNodeAttribute')
    at.attribute_name = ca.name
    lum = float(med.mean())
    div = nt.nodes.new('ShaderNodeVectorMath')
    div.operation = 'DIVIDE'
    div.inputs[1].default_value = (lum, lum, lum)              # grey, so TRELLIS's tint stays out
    bw = nt.nodes.new('ShaderNodeRGBToBW')
    pw = nt.nodes.new('ShaderNodeMath')
    pw.operation = 'POWER'
    pw.inputs[1].default_value = k
    cl = nt.nodes.new('ShaderNodeClamp')
    cl.inputs['Max'].default_value = 1.6
    mul = nt.nodes.new('ShaderNodeMix')
    mul.data_type = 'RGBA'
    mul.blend_type = 'MULTIPLY'
    mul.inputs['Factor'].default_value = 1.0
    L.new(at.outputs['Color'], div.inputs[0])
    L.new(div.outputs[0], bw.inputs[0])
    L.new(bw.outputs[0], pw.inputs[0])
    L.new(pw.outputs[0], cl.inputs['Value'])
    if src is not None:
        L.new(src, mul.inputs['A'])
    else:
        mul.inputs['A'].default_value = bsdf.inputs['Base Color'].default_value
    L.new(cl.outputs[0], mul.inputs['B'])
    L.new(mul.outputs['Result'], bsdf.inputs['Base Color'])
    if slot is None:                                         # the whole model in this stone
        me.materials.clear()
        me.materials.append(m)
        me.polygons.foreach_set('material_index', np.zeros(len(me.polygons), np.int32))
    else:                                                    # only one slot (vgild's body, 0)
        me.materials[slot] = m
    me.update()


# a piece made from the other side's model (the same design): this side's TRELLIS model leaks
# into flakes in the game skin whatever the seed
SHAPE = {'br': 'w-r'}


def stone(P):
    shape = SHAPE.get(P.side + P.t)
    path = os.path.join(TRIPO, shape, 'model.glb') if shape else None
    yaw = os.environ.get('SAR_YAW', YAW.get(P.t, 'auto'))
    yaw = None if yaw in (None, 'auto') else float(yaw)
    ob = P.tripo(path=path, turned=False, yaw=yaw, iters=int(os.environ.get('SAR_ITERS', '2')), soft=30)
    vshade(P, ob, k=float(os.environ.get('SAR_K', '2.5')))


MODELS = {t: stone for t in 'kqbnrp'}
