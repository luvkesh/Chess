"""Game packs from sets modelled in Blender with bl.py (sets/<set>_bl.py).

  /opt/bv/bin/python tools/model/blpack.py <pack> <set>_bl [<set>_bl ...] [--preview DIR] [--only kqbnrp] [--sides wb]

For each side and piece: the full model is built exactly as the check builds it (bl.py), set
to its game height (HEIGHTS in the module, game units, as the set's older module had them;
{'w': {...}, 'b': {...}} where the two sides differ, as Sun and Shadow's knights do) and
to the square and height rules (build.fit). Its game mesh is one clean skin made from it (a
voxel remesh, so wires, gems and bands become one surface), thinned to the 'show' and 'play'
budgets (build.CAPS) and unwrapped into the piece's cell of its side's atlas (3 x 2 cells).
Then the full model is baked onto it in Cycles, selected to active: its base colour (marble
veins included), roughness, metalness, glow (its own glow, and a little from each stone so
gems catch the eye on the table) and its shape, as an object-space normal map in the game's
axes, so wires, filigree and facets the thinned mesh lost still light as they should.

A set of glass (Murano, crystal) sets GLASS = True in its module: the parts whose material lets
light through (bl.mat(glass=0.5 or more)) are packed as a 'glass' slot, which the game draws
with transmission (meshLook.transmission, default 0.85; thickness 0.4, ior 1.5), tinted by
the atlas colour. Without it, glass and gems stay in the one skin, glossy and lit as stones.

The game reads the maps as a real material, not a photograph: give the set
meshLook: {metal: 1, baked: 0, clearcoat: <its glaze>} in pieces3d.js (the defaults, 0.3 metal
and 0.1 of the atlas as its own light, are for the older photographed atlases).

The pack is written to apps/web-prototype/meshes/<pack>.bin; a module's SET names its game id
(default: the module's name without _bl). A piece takes about 30 seconds (most of it baking),
a set of twelve about six minutes. Never run it beside TripoSG. Look at a trial in the game
before shipping (README section 7: a tst<set> pack and shots.js).
"""
import importlib
import math
import os
import sys

here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
sys.path.insert(0, os.path.join(here, 'sets'))

import cv2  # noqa: E402
import numpy as np  # noqa: E402

import bl  # noqa: E402  (imports bpy)
import bpy  # noqa: E402
import build  # noqa: E402
import kit  # noqa: E402
import pack as packer  # noqa: E402
from mathutils import Matrix  # noqa: E402

ATLAS = (4096, 2048)          # a side's atlas (width, height): six cells, 3 across, 2 down
VOXEL = 0.0032                # the game skin's remesh grid, as a share of the piece's height
CHANNELS = {'col': 'Base Color', 'rough': 'Roughness', 'metal': 'Metallic', 'glow': 'Emission Color'}
SOURCES = dict(CHANNELS, glass='Transmission Weight')     # glass: baked only for a model that has some
GLASS = 0.5                   # a game face of a part this glassy or more goes in the 'glass' slot
GEM_GLOW = 0.25               # a stone's glow: this share of its colour


def _cell(t):
    i = kit.TYPES.index(t)
    W, H = ATLAS
    return (i % 3) * W // 3, (i // 3) * H // 2, W // 3, H // 2


def _select(obs, active):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active


def game_mesh(hi, cap, height):
    """one clean skin of the full model, thinned to `cap` triangles and unwrapped (UVs 0..1)"""
    lo = hi.copy()
    lo.data = hi.data.copy()
    lo.name = hi.name + '-game'
    bpy.context.collection.objects.link(lo)
    for m in list(lo.modifiers):
        lo.modifiers.remove(m)
    rm = lo.modifiers.new('remesh', 'REMESH')
    rm.mode, rm.voxel_size, rm.adaptivity = 'VOXEL', VOXEL * height, 0.0
    kit.apply_mods(lo)
    tris = sum(len(p.vertices) - 2 for p in lo.data.polygons)
    if tris > cap:
        d = lo.modifiers.new('thin', 'DECIMATE')
        d.ratio = cap / tris
        d.use_collapse_triangulate = True
        kit.apply_mods(lo)
    leak_check(lo, hi.name)
    lo.data.materials.clear()
    for p in lo.data.polygons:
        p.use_smooth = True
    _select([lo], lo)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.006, area_weight=0.0,
                             correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    return lo


def leak_check(lo, name):
    """stop before a leaked game skin ships. A voxel remesh of a model with a hole in it leaks: its
    inside runs out through the hole and the skin comes out as hundreds of loose flakes (the
    'thousands of tiny islands' in the atlas). Sound skins measured 1 to 11 loose parts with at
    most 0.2% of their faces in bits under 50 faces; leaked ones 700 to 900 parts and 12 to 18%.
    LEAK_OK=1 lets a pack through with only the warning (a piece made of many floating bits)."""
    me = lo.data
    ev = np.empty(len(me.edges) * 2, np.int64)
    me.edges.foreach_get('vertices', ev)
    ev = ev.reshape(-1, 2)
    n = len(me.vertices)
    import scipy.sparse
    import scipy.sparse.csgraph
    g = scipy.sparse.coo_matrix((np.ones(len(ev)), (ev[:, 0], ev[:, 1])), shape=(n, n))
    k, lab = scipy.sparse.csgraph.connected_components(g, directed=False)
    ls = np.empty(len(me.polygons), np.int64)
    me.polygons.foreach_get('loop_start', ls)
    lv = np.empty(len(me.loops), np.int64)
    me.loops.foreach_get('vertex_index', lv)
    size = np.bincount(lab[lv[ls]], minlength=k)
    flakes = float(size[size < 50].sum()) / max(1, len(ls))
    if k > 200 or flakes > 0.05:
        msg = (f'{name}: the game skin came out as {k} loose parts, {flakes:.0%} of it in flakes: the '
               'model is open somewhere and the remesh leaked through it. Piece.tripo closes a '
               "generated model's holes; a part built some other way may need it (bl.close_holes), "
               'or try another TRELLIS seed, or turn that part in Blender.')
        if os.environ.get('LEAK_OK') != '1':
            raise SystemExit(msg)
        print('WARNING ' + msg, flush=True)
    elif k > 30 or flakes > 0.01:
        print(f'WARNING {name}: the game skin has {k} loose parts, {flakes:.1%} of it in small bits: '
              'look at it in the game before shipping', flush=True)


def _rewire(hi, which):
    """every material of the full model shows one channel as its light (undone by the return)"""
    undo = []
    for slot in hi.material_slots:
        m = slot.material
        if m is None or m.node_tree is None:
            continue
        nt = m.node_tree
        out = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None)
        bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if out is None or bsdf is None:
            continue
        old = out.inputs['Surface'].links[0].from_socket if out.inputs['Surface'].links else None
        em = nt.nodes.new('ShaderNodeEmission')
        src = bsdf.inputs[SOURCES[which]]
        strength = 1.0
        if which == 'glow':
            strength = bsdf.inputs['Emission Strength'].default_value
            glass = bsdf.inputs['Transmission Weight'].default_value
            if strength <= 0 and glass > 0:                  # a stone: a little of its own colour
                src, strength = bsdf.inputs['Base Color'], GEM_GLOW
        if src.links:
            nt.links.new(src.links[0].from_socket, em.inputs['Color'])
        else:
            v = src.default_value
            em.inputs['Color'].default_value = (v[0], v[1], v[2], 1.0) if hasattr(v, '__len__') else (v, v, v, 1.0)
        em.inputs['Strength'].default_value = strength
        nt.links.new(em.outputs[0], out.inputs['Surface'])
        undo.append((nt, out, old, em))
    return undo


def _restore(undo):
    for nt, out, old, em in undo:
        if old is not None:
            nt.links.new(old, out.inputs['Surface'])
        nt.nodes.remove(em)


def _pixels(img):
    a = np.empty(img.size[0] * img.size[1] * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)[::-1, :, :3]      # top row first


def glassy(hi):
    """whether any material of the full model lets light through (bl.mat(glass=...))"""
    for slot in hi.material_slots:
        m = slot.material
        if m is None or m.node_tree is None:
            continue
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                tw = n.inputs['Transmission Weight']
                if tw.links or tw.default_value > 0.05:
                    return True
    return False


def bake(hi, lo, size, height, glass=False):
    """the full model's channels baked onto the game skin's UVs: {name: float image (h, w, 3)};
    with glass, also how much light each part lets through"""
    w, h = size
    img = bpy.data.images.new('bake', w, h, float_buffer=True, alpha=False)
    mat = bpy.data.materials.new('bake')
    tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = img
    mat.node_tree.nodes.active = tex
    lo.data.materials.append(mat)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 1
    bk = sc.render.bake
    bk.use_selected_to_active = True
    bk.cage_extrusion = 0.012 * height
    bk.max_ray_distance = 0.03 * height
    bk.margin = 6
    bk.use_clear = True
    _select([hi, lo], lo)
    out = {}
    for which in list(CHANNELS) + (['glass'] if glass else []):
        undo = _rewire(hi, which)
        try:
            bpy.ops.object.bake(type='EMIT')
        finally:
            _restore(undo)
        out[which] = _pixels(img).copy()
    # the shape, in the game's axes (x, y up, z to the front = Blender x, z, -y)
    bk.normal_space = 'OBJECT'
    bk.normal_r, bk.normal_g, bk.normal_b = 'POS_X', 'POS_Z', 'NEG_Y'
    bpy.ops.object.bake(type='NORMAL')
    out['nrm'] = _pixels(img).copy()
    bpy.data.images.remove(img)
    return out


def split_glass(P, N, U, I, gmap):
    """a game mesh's triangles in two slots: 'glass', where the baked glass map (the cell's,
    from bake()) is GLASS or more at the triangle's middle, and 'skin', the rest. The game draws
    the glass slot with transmission (pieces3d.js: meshLook.transmission, default 0.85), so a
    Murano body or a crystal shows light through it while its gold stays metal. Only for a set
    module with GLASS = True: every other set keeps its gems in the skin, lit as stones."""
    if gmap is None:
        return {'skin': (P, N, U, I)}
    t = I.reshape(-1, 3)
    uc = U[t].mean(1)
    ch, cw = gmap.shape[:2]
    rr = np.clip(((1 - uc[:, 1]) * ch).astype(np.int64), 0, ch - 1)
    cc = np.clip((uc[:, 0] * cw).astype(np.int64), 0, cw - 1)
    g = gmap[rr, cc, 0] >= GLASS
    out = {}
    for name, m in (('skin', ~g), ('glass', g)):
        if not m.any():
            continue
        tt = t[m]
        used = np.unique(tt)
        remap = np.full(len(P), -1, np.int64)
        remap[used] = np.arange(len(used))
        out[name] = (P[used], N[used], U[used], remap[tt].ravel())
    return out


def _srgb(x):
    x = np.clip(x, 0.0, 1.0)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def build_set(name, only='kqbnrp', sides='wb'):
    mod = importlib.import_module('sets.' + name)
    sid = getattr(mod, 'SET', name[:-3] if name.endswith('_bl') else name)
    heights = mod.HEIGHTS
    tilt = getattr(mod, 'TILT', 0.0)
    eye = getattr(mod, 'EYE', None)
    W, H = ATLAS
    geoms, out = {}, {}
    for s in sides:
        maps = {k: np.zeros((H, W, 3), np.float32) for k in ('col', 'rough', 'metal', 'glow', 'nrm', 'glass')}
        maps['rough'][:] = 0.5
        maps['nrm'][:] = 0.5
        tall = {}
        for t in kit.TYPES:
            if t not in only:
                continue
            fn = mod.MODELS.get(s + t) or mod.MODELS.get(t)
            if not fn:
                raise SystemExit(f'{name}: no model for {s}{t}: every piece of both sides goes in a pack')
            bl.reset()
            eye_ = eye.get(s + t, eye.get(s)) if isinstance(eye, dict) else eye
            tilt_ = tilt.get(s + t, tilt.get(s, 0.0)) if isinstance(tilt, dict) else tilt     # as bl.py reads it
            det = [os.path.join(getattr(mod, 'DETAIL', '') or '/nonexistent', f'{s}-{t}{e}') for e in ('.png', '.jpg')]
            det = [d for d in det if os.path.exists(d) and os.path.exists(os.path.splitext(d)[0] + '-mask.png')]
            pic = bl.Pic(os.path.join(mod.PICS, f'{s}-{t}.png'), tilt_, detail=det[0] if det else None,
                         straighten=getattr(mod, 'STRAIGHTEN', False), turned=t != 'n' and getattr(mod, 'TURNED', True),
                         eye=eye_)
            P = bl.Piece(pic, mod.MATS[s], s, t)
            P.tripo_path = bl.tripo_path(mod, s, t)
            try:
                fn(P)
            except Exception as e:                 # a figure whose free-model shape is not made yet
                if type(e).__name__ != 'Missing':
                    raise
                raise SystemExit(f'{name} {s}{t}: its figure shape is queued ({e}); make it with '
                                 '~/.cache/chackmate/pv/bin/python tools/model/tsg.py, then run again')
            hi = P.done()
            # to its game height (the model stands 1 tall), then the set's square and height rules
            side_h = heights[s] if isinstance(heights.get(s), dict) else heights    # 'b' is also the bishop
            hi.data.transform(Matrix.Scale(side_h[t], 4))
            hi.data.update()
            build.fit(hi, t, tall, square=getattr(mod, 'SQUARE', build.SQUARE))
            height = max(v.co.z for v in hi.data.vertices)
            cap = build.CAPS['show'].get(t, build.CAPS['show']['default'])
            lo = game_mesh(hi, cap, height)
            cx, cy, cw, ch = _cell(t)
            got = bake(hi, lo, (cw, ch), height, glass=bool(getattr(mod, 'GLASS', False)) and glassy(hi))
            for k, a in got.items():
                maps[k][cy:cy + ch, cx:cx + cw] = a
            for lod in ('show', 'play'):
                c = build.CAPS[lod].get(t, build.CAPS[lod]['default'])
                tris = sum(len(p.vertices) - 2 for p in lo.data.polygons)
                Pn, N, U, I = kit.mesh_arrays(lo, min(1.0, c / max(tris, 1)))
                slots = split_glass(Pn, N, U, I, got.get('glass'))
                for k, (Ps, Ns, Us, Is) in slots.items():
                    # the cell's UVs (Blender's v up) -> the atlas (the game's v down, flipY false)
                    Us = np.stack([(cx + Us[:, 0] * cw) / W, (cy + (1 - Us[:, 1]) * ch) / H], 1)
                    slots[k] = (Ps, Ns, Us, Is)
                geoms[f'{s}.{t}.{lod}'] = slots
                print(sid, s, t, lod, len(Pn), 'verts', len(I) // 3, 'tris'
                      + (f', {len(slots["glass"][3]) // 3} of them glass' if 'glass' in slots else ''), flush=True)
        # encode: albedo in sRGB; roughness in green and metalness in blue (three.js); the
        # normal map as baked (x, y, z in r, g, b); glow in sRGB
        bgr = lambda a: np.ascontiguousarray(a[..., ::-1])
        alb = (_srgb(maps['col']) * 255 + 0.5).astype(np.uint8)
        mr = np.zeros((H, W, 3), np.float32)
        mr[..., 1] = maps['rough'][..., 0]
        mr[..., 2] = maps['metal'][..., 0]
        hw = (W // 2, H // 2)
        # metalness and roughness at the albedo's own size: at half size a gold edge's metal was
        # averaged with the stone beside it, and in the game the edge of every gold part (and
        # all of a small one) came out brown (Pharaoh, 2026-12-18)
        mr8 = (np.clip(mr, 0, 1) * 255 + 0.5).astype(np.uint8)
        nrm8 = cv2.resize((np.clip(maps['nrm'], 0, 1) * 255 + 0.5).astype(np.uint8), hw, interpolation=cv2.INTER_AREA)
        glow8 = cv2.resize((_srgb(maps['glow']) * 255 + 0.5).astype(np.uint8), hw, interpolation=cv2.INTER_AREA)
        out[s] = {'albedo': build.webp(bgr(alb), 88), 'mr': build.webp(bgr(mr8), 82), 'normal': build.webp(bgr(nrm8), 92)}
        if glow8.max() > 8:
            out[s]['glow'] = build.webp(bgr(glow8), 75)
        out[s]['_preview'] = {'albedo': bgr(alb), 'mr': bgr(mr8), 'normal': bgr(nrm8), 'glow': bgr(glow8)}
    out['geoms'] = geoms
    return sid, out


def main():
    args = sys.argv[1:]
    prev, only, sides = None, 'kqbnrp', 'wb'
    for flag in ('--preview', '--only', '--sides'):
        if flag in args:
            i = args.index(flag)
            v = args[i + 1]
            del args[i:i + 2]
            prev, only, sides = (v, only, sides) if flag == '--preview' else (prev, v, sides) if flag == '--only' else (prev, only, v)
    pack_name, names = args[0], args[1:]
    os.chdir(os.path.dirname(os.path.dirname(here)))           # apps/web-prototype
    sets = {}
    for name in names:
        sid, d = build_set(name, only, sides)
        for s in sides:
            pv = d[s].pop('_preview')
            if prev:
                os.makedirs(prev, exist_ok=True)
                for k, a in pv.items():
                    cv2.imwrite(os.path.join(prev, f'{sid}-{s}-{k}.jpg'), a, [cv2.IMWRITE_JPEG_QUALITY, 88])
        sets[sid] = d
    path = os.path.join('meshes', pack_name + '.bin')
    packer.write_pack(path, sets)
    print(path, os.path.getsize(path))


if __name__ == '__main__':
    main()
