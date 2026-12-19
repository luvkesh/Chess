"""Painting the picture onto a carved part (a knight's horse) for the Sapphire, Fantasy and Opulent
Blender modules: the cut-out is laid on the part from the picture's camera (the far side takes the
near side's picture, mirrored), its gold becomes polished metal in the set's gold and the rest keeps
the stone's own glaze, so the mane, the eye and the trim read as drawn instead of plain stone."""
import os

import bpy
import cv2
import numpy as np

import bl


def gold_mask(pic, c_min=30.0, hue=(38.0, 95.0), light=0.0, open_px=1, min_area=0.00015):
    """the picture's gold on the detail canvas: warm, coloured pixels (Lab hue angle in `hue`,
    chroma above c_min, lightness above `light`), specks smaller than min_area of the piece dropped"""
    L = pic.lab()
    a, b = L[..., 1] - 128.0, L[..., 2] - 128.0
    ang = np.degrees(np.arctan2(b, a))
    m = ((np.hypot(a, b) > c_min) & (ang > hue[0]) & (ang < hue[1]) & (L[..., 0] > light * 2.55)
         & (pic.dmask > 0)).astype(np.uint8)
    if open_px:
        k = np.ones((2 * open_px + 1,) * 2, np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, k)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    keep = np.zeros(n, bool)
    keep[1:] = st[1:, cv2.CC_STAT_AREA] >= min_area * (pic.dmask > 0).sum()
    return keep[lab].astype(np.uint8)


def paint(P, ob, gold, stone, gold_mat, lift=1.0, tmp='/tmp/bl-paint'):
    """lay the detail picture onto ob: colour from the picture (times `lift`), metal where `gold`
    (0/1 on the detail canvas) is set, in gold_mat's colour; stone: the bl.mat spec whose
    roughness and glaze the rest keeps"""
    pic = P.pic
    os.makedirs(tmp, exist_ok=True)
    H, W = pic.dcrop.shape[:2]
    img = np.clip(pic.dcrop.astype(np.float32) * lift, 0, 255).astype(np.uint8)
    # fill the background from the piece's edge so a texel just off the outline is not grey
    from scipy.ndimage import distance_transform_edt
    inside = pic.dmask > 0
    _, (iy, ix) = distance_transform_edt(~inside, return_indices=True)
    img = img[iy, ix]
    g = (gold.astype(np.float32) * 255)
    g = cv2.GaussianBlur(g, (3, 3), 0)[iy, ix]
    key = f'{P.side}{P.t}'
    pc, gc = os.path.join(tmp, f'{key}-c.png'), os.path.join(tmp, f'{key}-g.png')
    cv2.imwrite(pc, img)
    cv2.imwrite(gc, g.astype(np.uint8))
    # UVs: each corner where the picture's camera sees it (the far side as the near side)
    me = ob.data
    uv = me.uv_layers.new(name='pic')
    f = pic.f
    for loop in me.loops:
        v = me.vertices[loop.vertex_index].co
        yy = -abs(v.y)
        c = float(pic.col(v.x, yy)) * f
        r = float(pic.row(v.z, yy)) * f
        uv.data[loop.index].uv = (c / W, 1.0 - r / H)
    me.uv_layers.active = uv
    # the material
    m = bpy.data.materials.new(f'paint-{key}')
    nt = m.node_tree
    N, Lk = nt.nodes, nt.links
    b = N['Principled BSDF']
    t = N.new('ShaderNodeUVMap')
    t.uv_map = 'pic'
    ci = N.new('ShaderNodeTexImage')
    ci.image = bpy.data.images.load(pc)
    ci.interpolation = 'Cubic'
    gi = N.new('ShaderNodeTexImage')
    gi.image = bpy.data.images.load(gc)
    gi.image.colorspace_settings.name = 'Non-Color'
    for n_ in (ci, gi):
        n_.extension = 'EXTEND'
        Lk.new(t.outputs['UV'], n_.inputs['Vector'])
    # gold: the set's gold, shaded by the picture's own light and dark in the gold
    grey = N.new('ShaderNodeRGBToBW')
    Lk.new(ci.outputs['Color'], grey.inputs['Color'])
    shade = N.new('ShaderNodeMapRange')
    shade.inputs['From Min'].default_value = 0.0
    shade.inputs['From Max'].default_value = 0.5
    shade.inputs['To Min'].default_value = 0.35
    shade.inputs['To Max'].default_value = 1.0
    Lk.new(grey.outputs['Val'], shade.inputs['Value'])
    gcol = N.new('ShaderNodeMix')
    gcol.data_type = 'RGBA'
    gcol.blend_type = 'MULTIPLY'
    gcol.inputs['Factor'].default_value = 1.0
    gcol.inputs['A'].default_value = (*bl._lin(gold_mat['colour']), 1.0)
    Lk.new(shade.outputs['Result'], gcol.inputs['B'])
    mix = N.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    Lk.new(gi.outputs['Color'], mix.inputs['Factor'])
    Lk.new(ci.outputs['Color'], mix.inputs['A'])
    Lk.new(gcol.outputs['Result'], mix.inputs['B'])
    Lk.new(mix.outputs['Result'], b.inputs['Base Color'])
    Lk.new(gi.outputs['Color'], b.inputs['Metallic'])
    rough = N.new('ShaderNodeMapRange')
    rough.inputs['To Min'].default_value = stone['rough']
    rough.inputs['To Max'].default_value = gold_mat['rough']
    Lk.new(gi.outputs['Color'], rough.inputs['Value'])
    Lk.new(rough.outputs['Result'], b.inputs['Roughness'])
    if stone['coat']:
        coat = N.new('ShaderNodeMapRange')
        coat.inputs['To Min'].default_value = stone['coat']
        coat.inputs['To Max'].default_value = 0.0
        Lk.new(gi.outputs['Color'], coat.inputs['Value'])
        Lk.new(coat.outputs['Result'], b.inputs['Coat Weight'])
        b.inputs['Coat Roughness'].default_value = 0.04
    me.materials.clear()
    me.materials.append(m)
    for p in me.polygons:
        p.material_index = 0
    return m


def gild_more(P, ob, gold, rounds=4, close=0):
    """after P.vgild(ob): faces whose middle the picture shows gold (`gold`, 0/1 on the detail
    canvas; the far side as the near one) turn gold too, then a majority vote among neighbouring
    faces (`rounds`) makes whole strands of mane and whole bands instead of flecks"""
    import bmesh
    if close:
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * close + 1,) * 2)
        gold = cv2.morphologyEx(gold.astype(np.uint8), cv2.MORPH_CLOSE, k) & (P.pic.dmask > 0)
    me = ob.data
    nf = len(me.polygons)
    g = np.empty(nf, np.int32)
    me.polygons.foreach_get('material_index', g)
    g = g.astype(np.float32)
    C = np.empty(nf * 3)
    me.polygons.foreach_get('center', C)
    C = C.reshape(nf, 3)
    yy = -np.abs(C[:, 1])
    pic = P.pic
    c = np.round(np.asarray(pic.col(C[:, 0], yy)) * pic.f).astype(np.int64)
    r = np.round(np.asarray(pic.row(C[:, 2], yy)) * pic.f).astype(np.int64)
    ok = (r >= 0) & (r < gold.shape[0]) & (c >= 0) & (c < gold.shape[1])
    g[ok] = np.maximum(g[ok], gold[r[ok], c[ok]])
    bm = bmesh.new()
    bm.from_mesh(me)
    pairs = np.array([(e.link_faces[0].index, e.link_faces[1].index) for e in bm.edges
                      if len(e.link_faces) == 2], np.int64).reshape(-1, 2)
    bm.free()
    for _ in range(rounds):
        acc, deg = g.copy(), np.ones(nf, np.float32)
        np.add.at(acc, pairs[:, 0], g[pairs[:, 1]])
        np.add.at(acc, pairs[:, 1], g[pairs[:, 0]])
        np.add.at(deg, pairs[:, 0], 1)
        np.add.at(deg, pairs[:, 1], 1)
        g = (acc / deg > 0.5).astype(np.float32)
    me.polygons.foreach_set('material_index', g.astype(np.int32))
    me.update()
    print(f'    gild_more {P.side}{P.t}: gold on {g.mean():.0%} of the faces', flush=True)
