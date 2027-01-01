"""The remodelled knight of one set, built in Blender from its sculpture and its design picture, and
packed for the game: meshes/kn-<set>.bin (the set's knights alone, both sides; pieces3d.js takes them
in place of the set's own knights).

  /opt/bv/bin/python tools/knights/knight.py tools/knights/sets/<set>.json [--out meshes/kn-<set>.bin] [--look DIR]

The spec (JSON), one entry per side (w, b):
  sculpt   the sculpted bust (pixal.py's V, F: x across, y up, z toward the picture's right, in
           heights of the cube it was sculpted in) and its job (views.py), to place it on the picture
  pic      the design picture (RGB, plain background): side view, the horse facing right
  cut      bust.py's JSON for that picture: the rows of its top, foot and plinth top, widths per row
  shape    optional: another side whose sculpture and plinth this side wears (one shape, two armies)
  gold     how gold is told in the picture: "hue" (warm, saturated: the default) or "none"
  recolour optional rules for a side that wears the other side's picture: see paint()
  rough    roughness of the body (gold is 0.22), metal of the body
  yaw      degrees the finished knight is turned about its axis for the game (0: it looks to +z)
The finished knight stands HEIGHT game units tall (height in the spec), its foot on y = 0.

What the picture gives: the plinth (turned from its outline, row by row), the colour of every
point (the picture laid on from both sides: the side the point faces more), where gold is.
What the sculpture gives: the head, the mane, the neck, in the round."""
import json
import math
import os
import sys

import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
model = os.path.join(here, '..', 'model')
sys.path[:0] = [here, model]

import cv2  # noqa: E402
import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Matrix  # noqa: E402

CAPS = {'show': 24000, 'play': 6000}
ATLAS = (1024, 2048)          # one knight's maps: 1024 across, 2048 down (width, height)


def srgb_to_lin(c):
    c = np.asarray(c, np.float32)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def load_pic(path):
    im = cv2.imread(path)[..., ::-1].astype(np.float32) / 255
    return im


def goldness(rgb):
    """0..1: how sure a pixel is gold (warm hue, saturated, not dark)"""
    hsv = cv2.cvtColor((rgb * 255).astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32)
    h, s, v = hsv[..., 0] * 2, hsv[..., 1] / 255, hsv[..., 2] / 255
    hue = np.clip(1 - np.abs(h - 42) / 20, 0, 1)
    return np.clip((s - 0.30) / 0.2, 0, 1) * hue * np.clip((v - 0.25) / 0.15, 0, 1)


def sculpt_mesh(npz, job, cut, mask_png):
    """the sculpted bust in picture pixels: X across (px), Y up from the picture's foot row (px), Z to
    the picture's right (px). Which of the sculpture's axes runs across the side picture (and which way)
    is read off the picture itself: the one whose outline lies best on the drawn outline."""
    d = np.load(npz)
    V, F = d['V'].astype(np.float64), d['F'].astype(np.int64)
    top, foot = cut['bust_top'], cut['bust_foot']
    k = 1.1 * (foot - top)
    row = (top + foot) / 2 - V[:, 1] * k
    m = cv2.imread(mask_png, cv2.IMREAD_UNCHANGED)[..., 3] > 127
    c0 = cut.get('sculpt_mid', cut['mid'])
    best = None
    for ax, sg in ((0, 1), (0, -1), (2, 1), (2, -1)):
        col = c0 + sg * V[:, ax] * k
        shadow = np.zeros_like(m)
        r, c = np.clip(row.astype(int), 0, m.shape[0] - 1), np.clip(col.astype(int), 0, m.shape[1] - 1)
        shadow[r, c] = True
        shadow = cv2.morphologyEx(shadow.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) > 0
        iou = (shadow & m).sum() / max(1, (shadow | m).sum())
        if best is None or iou > best[0]:
            best = (iou, ax, sg)
    iou, ax, sg = best
    print('sculpture on the picture: axis', 'xz'[ax // 2], 'sign', sg, 'outline match %.3f' % iou, flush=True)
    Z = (c0 - cut['mid']) + sg * V[:, ax] * k
    X = V[:, 2 - ax]
    X = X * k
    Y = cut['foot'] - row
    return np.stack([X, Y, Z], 1), F


def to_blender(name, P, F):
    P, F = largest(P, F)
    me = bpy.data.meshes.new(name)
    # picture frame (X across, Y up, Z front) -> Blender (x across, z up, -y front)
    me.from_pydata(np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).tolist(), [], F.tolist())
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob


def largest(P, F):
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]]])
    n, lab = connected_components(coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), shape=(len(P), len(P))), directed=False)
    keep = lab == np.bincount(lab[F[:, 0]]).argmax()
    fk = keep[F].all(1)
    idx = np.full(len(P), -1)
    idx[keep] = np.arange(keep.sum())
    return P[keep], idx[F[fk]]


def bust(ob, floor_y, smooth_iters=2):
    """the sculpture tidied: only its biggest piece, cut flat a little below the plinth top (so it sits in
    the plinth), its holes closed, its surface calmed without shrinking"""
    bpy.context.view_layer.objects.active = ob
    n = len(ob.data.polygons)
    if n > 1200000:
        d = ob.modifiers.new('thin', 'DECIMATE')
        d.ratio = 1200000 / n
        apply(ob)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, floor_y), plane_no=(0, 0, 1), clear_inner=True)
    edges = [e for e in bm.edges if e.is_boundary]
    if edges:
        bmesh.ops.holes_fill(bm, edges=edges, sides=0)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    n = len(ob.data.polygons)
    if n > 500000:
        d = ob.modifiers.new('thin', 'DECIMATE')
        d.ratio = 500000 / n
        apply(ob)
    if smooth_iters:
        md = ob.modifiers.new('calm', 'LAPLACIANSMOOTH')
        md.iterations, md.lambda_factor, md.use_volume_preserve = smooth_iters, 0.25, True
        apply(ob)
    for p in ob.data.polygons:
        p.use_smooth = True


def apply(ob):
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.selected_objects:
        o.select_set(False)
    ob.select_set(True)
    for m in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def plinth(cut, y_top, n=160):
    """the plinth turned from the picture's outline: one ring per picture row, from the plinth top (a
    little into the bust, y_top) down to the foot; radius = half the outline's width there"""
    foot, w = cut['foot'], np.asarray(cut['width'], np.float64)
    rows = np.arange(int(round(foot - y_top)), foot + 1)
    r = w[rows] / 2
    r = cv2.medianBlur(r.astype(np.float32).reshape(-1, 1), 3).ravel().astype(np.float64)
    y = foot - rows
    # a clean foot: the last row is the ground, the bottom is flat
    prof = [(0.0, y[0] + 0.5)] + list(zip(r, y)) + [(r[-1] * 0.98, 0.0), (0.0, 0.0)]
    verts, faces = [], []
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    for rr, yy in prof:
        for t in a:
            verts.append((rr * math.cos(t), rr * math.sin(t), yy))
    for i in range(len(prof) - 1):
        for j in range(n):
            a0, a1 = i * n + j, i * n + (j + 1) % n
            b0, b1 = a0 + n, a1 + n
            faces.append((a0, b0, b1, a1))
    me = bpy.data.meshes.new('plinth')
    me.from_pydata(verts, [], faces)
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-3)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new('plinth', me)
    bpy.context.collection.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = True
    return ob


def filled(pic, mask):
    """the picture with its background replaced by the nearest colours of the piece, so a point seen
    edge-on near the outline never takes the backdrop's grey"""
    m = (mask > 0.5).astype(np.uint8)
    inner = cv2.erode(m, np.ones((5, 5), np.uint8))
    src = (pic * 255).astype(np.uint8)
    out = src.copy()
    # grow the piece's colours outward ring by ring
    cur, have = out.astype(np.float32), inner.astype(np.float32)
    for _ in range(40):
        s = cv2.blur(cur * have[..., None], (5, 5))
        c = cv2.blur(have, (5, 5))
        grow = (have == 0) & (c > 0.01)
        cur[grow] = (s[grow] / c[grow][:, None])
        have = np.maximum(have, grow.astype(np.float32))
    return cur / 255


def unshine(pic, alpha, r=15):
    """the studio's bright reflections taken out: a pale, grey spot much lighter than the stone round it
    is the light's picture on the glaze, which the game's own light puts back where it belongs"""
    u8 = (np.clip(pic, 0, 1) * 255).astype(np.uint8)
    med = cv2.medianBlur(u8, r).astype(np.float32) / 255
    L, Lm = pic.mean(2), med.mean(2)
    sat = (pic.max(2) - pic.min(2)) / np.maximum(pic.max(2), 1e-3)
    shine = np.clip((L - Lm - 0.18) / 0.15, 0, 1) * np.clip((0.3 - sat) / 0.15, 0, 1) * (alpha > 0.5)
    shine = cv2.GaussianBlur(shine.astype(np.float32), (0, 0), 1.5)[..., None]
    return pic * (1 - shine) + med * shine


def flatten(pic, alpha, much=1.0, sigma=22):
    """the studio's light and shade taken out of the picture: each place divided by the piece's broad
    lightness round it and lifted to the piece's lit colour, so veins, inlay and gold lines stay but the
    shading (which the game's own light gives again) does not darken the stone twice"""
    m = (alpha > 0.5).astype(np.float32)
    L = pic.mean(2)
    wsum = cv2.GaussianBlur(m, (0, 0), sigma) + 1e-4
    broad = cv2.GaussianBlur(L * m, (0, 0), sigma) / wsum
    lit = np.percentile(L[m > 0], 88)
    k = np.clip(lit / np.maximum(broad, 0.05), 0.5, 3.0)
    k = 1 + (k - 1) * much
    return np.clip(pic * k[..., None], 0, 1)


def sample(img, rows, cols):
    """img (h, w, c) read at float pixel places, bilinear"""
    h, w = img.shape[:2]
    rows = np.clip(rows, 0, h - 1.001)
    cols = np.clip(cols, 0, w - 1.001)
    r0, c0 = np.floor(rows).astype(int), np.floor(cols).astype(int)
    fr, fc = (rows - r0)[:, None], (cols - c0)[:, None]
    im = img.reshape(h, w, -1)
    a = im[r0, c0] * (1 - fr) * (1 - fc) + im[r0 + 1, c0] * fr * (1 - fc) + im[r0, c0 + 1] * (1 - fr) * fc + im[r0 + 1, c0 + 1] * fr * fc
    return a


def paint(ob, spec, cut, pic, gmask, vein=None):
    """colour, roughness and metal for every corner of ob, laid on from the picture along the piece's
    own width (the picture is a side view and the knight is the same on both sides)"""
    me = ob.data
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    # Blender (x across, -y front, z up) -> picture row, column
    # the design's camera looks down a little (pitch, the sine of its angle): a point nearer the camera
    # is drawn lower; the far side wears the near side's colours
    rows = cut['foot'] - co[:, 2] + np.abs(co[:, 0]) * spec.get('pitch', 0.22)
    cols = cut['mid'] + (-co[:, 1])
    # the turned plinth wears its bands all round, read near the middle of the picture, where the drawing
    # shows them square on (at its sides the bands curve away and their inlay smears)
    low = co[:, 2] < (cut['foot'] - cut['plinth_top']) - 1
    cols = np.where(low, cut['mid'] + (-co[:, 1]) * spec.get('band', 0.3), cols)
    rows = np.where(low, cut['foot'] - co[:, 2], rows)
    col = sample(pic, rows, cols)[:, :3]
    g = sample(gmask[..., None], rows, cols)[:, 0]
    v = sample(vein[..., None], rows, cols)[:, 0] if vein is not None else np.zeros_like(g)
    rc = spec.get('recolour')
    if rc and rc.get('ref'):
        rc = dict(rc, **ref_ramp(rc['ref']))
    if rc:
        col, g = recolour(col, g, v, rc)
    rough = np.where(g > 0.5, 0.22, spec.get('rough', 0.3))
    metal = np.where(g > 0.5, 1.0, spec.get('metal', 0.0))
    lin = srgb_to_lin(col)
    a = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.concatenate([lin, np.ones((len(lin), 1))], 1).astype(np.float32).ravel())
    gl = spec.get('glow')
    if gl:
        hsv = cv2.cvtColor((np.clip(col, 0, 1)[None] * 255).astype(np.uint8), cv2.COLOR_RGB2HSV)[0].astype(np.float32)
        h, sat, val = hsv[:, 0] * 2, hsv[:, 1] / 255, hsv[:, 2] / 255
        lo, hi = gl.get('hue', [0, 360])
        on = ((h >= lo) & (h <= hi)).astype(np.float32) * np.clip((sat - gl.get('sat', 0.45)) / 0.2, 0, 1) * np.clip((val - gl.get('val', 0.6)) / 0.2, 0, 1)
        e = me.color_attributes.new('glow', 'FLOAT_COLOR', 'POINT')
        e.data.foreach_set('color', np.concatenate([lin * on[:, None] * gl.get('k', 1.0), np.ones((len(lin), 1))], 1).astype(np.float32).ravel())
    b = me.color_attributes.new('mr', 'FLOAT_COLOR', 'POINT')
    b.data.foreach_set('color', np.stack([rough, metal, np.zeros_like(rough), np.ones_like(rough)], 1).astype(np.float32).ravel())


def ref_ramp(path):
    """the other army's body colours, read off its own reference picture: its darker and lighter
    stone (not its gold), as the ends of the ramp the recoloured side wears"""
    import sys as _s
    _s.path.insert(0, '/tmp/w/cast')
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 4:
        a = im[..., 3] > 127
    else:
        from cutout import cut
        a = cut(im[..., :3]) > .5
    rgb = im[..., :3][..., ::-1].astype(np.float32) / 255
    body = a & (goldness(rgb) < 0.3)
    px = rgb[body]
    L = px.mean(1)
    lo, hi = np.percentile(L, 15), np.percentile(L, 88)
    dark = np.median(px[np.abs(L - lo) < 0.04], 0)
    light = np.median(px[np.abs(L - hi) < 0.04], 0)
    # the body's tones from dark to light in 16 steps (each the median colour of its sixteenth), so the
    # recoloured side wears the reference's own spread of tones, not mostly its lightest
    o = np.argsort(L)
    pal = [np.median(px[o[int(len(o) * i / 16):max(int(len(o) * (i + 1) / 16), int(len(o) * i / 16) + 1)]], 0).tolist() for i in range(16)]
    return {'dark': dark.tolist(), 'light': light.tolist(), 'palette': pal}


def recolour(col, g, v, rc):
    """a side that wears the other side's picture: body colours by their lightness onto a new ramp,
    and (vein_gold) its darker veins become gold"""
    L = col.mean(1)
    lo, hi = np.asarray(rc['dark'], np.float32), np.asarray(rc['light'], np.float32)
    t = np.clip((L - rc.get('l0', 0.35)) / (rc.get('l1', 0.95) - rc.get('l0', 0.35)), 0, 1)[:, None]
    if rc.get('invert'):
        t = 1 - t
    body = lo * (1 - t) + hi * t
    keep = g > 0.5
    if rc.get('palette'):
        pal = np.asarray(rc['palette'], np.float32)
        r = np.argsort(np.argsort(L)).astype(np.float32) / max(len(L) - 1, 1)
        if rc.get('invert'):
            r = 1 - r
        x = np.linspace(0, 1, len(pal))
        body = np.stack([np.interp(r, x, pal[:, c]) for c in range(3)], 1)
    if rc.get('keep_sat'):  # enamel and gems keep their colour
        sat = (col.max(1) - col.min(1)) / np.maximum(col.max(1), 1e-3)
        keep = keep | (sat > rc['keep_sat'])
    out = np.where(keep[:, None], col, body)
    if rc.get('vein_gold'):
        vein = (v > rc.get('vein', 0.5)) & (g <= 0.5)
        out[vein] = np.asarray(rc.get('gold', (0.83, 0.66, 0.32)), np.float32)
        g = np.where(vein, 1.0, g)
    return out, g


def material(ob):
    m = bpy.data.materials.new('kn')
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    c = nt.nodes.new('ShaderNodeAttribute')
    c.attribute_name = 'col'
    r = nt.nodes.new('ShaderNodeAttribute')
    r.attribute_name = 'mr'
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(c.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(r.outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs['Red'], bsdf.inputs['Roughness'])
    nt.links.new(sep.outputs['Green'], bsdf.inputs['Metallic'])
    if 'glow' in ob.data.color_attributes:
        e = nt.nodes.new('ShaderNodeAttribute')
        e.attribute_name = 'glow'
        nt.links.new(e.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 1.0
    ob.data.materials.clear()
    ob.data.materials.append(m)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def build_side(spec, sides, s):
    """the full knight of one side in Blender, in picture pixels (foot at z = 0)"""
    me_spec = sides[s]
    shp = sides[me_spec.get('shape', s)]
    cut = json.load(open(shp['cut']))
    ob = to_blender('bust', *sculpt_mesh(shp['sculpt'], shp['job'], cut, shp['cut'][:-5] + '.png'))
    bust(ob, cut['foot'] - cut['plinth_top'] - cut.get('sink', 6), shp.get('calm', 2))
    parts = [ob]
    if not shp.get('no_plinth'):
        parts.append(plinth(cut, cut['foot'] - cut['plinth_top'] + cut.get('overlap', 2)))
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    hi = bpy.context.view_layer.objects.active
    # colour from this side's own picture, moved onto the shape's outline when it wears another side's shape
    own = me_spec.get('cut', shp['cut'])
    pcut = json.load(open(own))
    pic = load_pic(me_spec.get('pic', shp['pic']))
    alpha = cv2.imread(own[:-5] + '-full.png', cv2.IMREAD_UNCHANGED)[..., 3].astype(np.float32) / 255
    if own != shp['cut']:
        pic, alpha = align(pic, alpha, pcut, cut)
    pic = unshine(pic, alpha)
    if me_spec.get('flatten', 0):
        pic = flatten(pic, alpha, me_spec['flatten'])
    pic = filled(pic, alpha)
    g = goldness(pic) if me_spec.get('gold', 'hue') == 'hue' else np.zeros(pic.shape[:2], np.float32)
    g = cv2.GaussianBlur(g, (0, 0), 0.8)
    L = pic.mean(2).astype(np.float32)
    vein = np.clip(((cv2.GaussianBlur(L, (0, 0), 5) - L) - 0.03) / 0.05, 0, 1)
    paint(hi, me_spec, cut, pic, g, vein)
    material(hi)
    return hi, cut


def align(pic, alpha, src, dst):
    """a picture of the other army moved and scaled so its outline lies on the shape's picture's"""
    k = (dst['foot'] - dst['top']) / (src['foot'] - src['top'])
    M = np.float32([[k, 0, dst['mid'] - src['mid'] * k], [0, k, dst['foot'] - src['foot'] * k]])
    h, w = pic.shape[:2]
    return cv2.warpAffine(pic, M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE), cv2.warpAffine(alpha, M, (w, h))


def game(spec, out_pack, look=None):
    import blpack
    import build
    import kit
    import pack as packer
    sid = spec['set']
    W, H = ATLAS
    geoms, res = {}, {}
    for s in ('w', 'b'):
        reset()
        hi, cut = build_side(spec, spec['sides'], s)
        tall = max(v.co.z for v in hi.data.vertices)
        sc = spec['height'] / tall
        hi.data.transform(Matrix.Rotation(math.radians(spec.get('yaw', 0)), 4, 'Z') @ Matrix.Scale(sc, 4))
        hi.data.update()
        height = spec['height']
        lo = blpack.game_mesh(hi, CAPS['show'], height)
        got = blpack.bake(hi, lo, (W, H), height)
        for lod in ('show', 'play'):
            tris = sum(len(p.vertices) - 2 for p in lo.data.polygons)
            Pn, N, U, I = kit.mesh_arrays(lo, min(1.0, CAPS[lod] / max(tris, 1)))
            U = np.stack([U[:, 0], 1 - U[:, 1]], 1)
            geoms[f'{s}.n.{lod}'] = {'skin': (Pn, N, U, I)}
            print(sid, s, lod, len(Pn), 'verts', len(I) // 3, 'tris', flush=True)
        bgr = lambda a: np.ascontiguousarray(a[..., ::-1])
        alb = (blpack._srgb(got['col']) * 255 + 0.5).astype(np.uint8)
        mr = np.zeros((H, W, 3), np.float32)
        mr[..., 1] = got['rough'][..., 0]
        mr[..., 2] = got['metal'][..., 0]
        mr8 = (np.clip(mr, 0, 1) * 255 + 0.5).astype(np.uint8)
        nrm8 = (np.clip(got['nrm'], 0, 1) * 255 + 0.5).astype(np.uint8)
        res[s] = {'albedo': build.webp(bgr(alb), 88), 'mr': build.webp(bgr(mr8), 82), 'normal': build.webp(bgr(nrm8), 92)}
        glow8 = (blpack._srgb(got['glow']) * 255 + 0.5).astype(np.uint8)
        if glow8.max() > 8:
            res[s]['glow'] = build.webp(bgr(cv2.resize(glow8, (W // 2, H // 2), interpolation=cv2.INTER_AREA)), 80)
        if look:
            os.makedirs(look, exist_ok=True)
            for k, a in (('albedo', alb), ('mr', mr8), ('normal', nrm8)):
                cv2.imwrite(os.path.join(look, f'{sid}-{s}-{k}.jpg'), bgr(a), [cv2.IMWRITE_JPEG_QUALITY, 88])
            bpy.ops.wm.save_as_mainfile(filepath=os.path.join(look, f'{sid}-{s}.blend'))
    res['geoms'] = geoms
    packer.write_pack(out_pack, {sid: res})
    print(out_pack, os.path.getsize(out_pack))


if __name__ == '__main__':
    a = sys.argv[1:]
    spec = json.load(open(a[0]))
    out = a[a.index('--out') + 1] if '--out' in a else os.path.join(here, '..', '..', 'meshes', 'kn-%s.bin' % spec['set'])
    look = a[a.index('--look') + 1] if '--look' in a else None
    os.chdir(os.path.join(here, '..', '..'))
    game(spec, out, look)
