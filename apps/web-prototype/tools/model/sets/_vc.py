"""A TRELLIS sculpture (trellis_cpu.py) finished from its own vertex colours, which wrap the
whole piece (a picture only shows its front): smoothed, deepened and read as one material whose
metal and glow follow the colours. A set module gives a STYLE per side:
  sat, gam      saturation factor and value gamma for the base colour
  hue           (lo, hi, shift) degrees: TRELLIS's hue in lo..hi moved by shift
  ramp          optional [(B, G, R) ...] dark to light: the value read through it instead
  glass, ior, rough, coat, gstr   the Principled settings (gstr: emission strength)
  glow, metal   f(H, S, V) -> 0..1 per vertex (H degrees, S and V 0..1)
  tint          optional (B, G, R): glow colour instead of the vertex's own
  body          optional (B, G, R): the colour wherever metal and glow are 0
used by figure(P, ...) for every piece (TRELLIS whole on a crisp lathed foot)."""
import os

import cv2
import numpy as np


def ss(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def finish(P, ob, st, smooth=3):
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
    glow = np.asarray(st['glow'](H, S, V), np.float32) if st.get('glow') else np.zeros(nv, np.float32)
    if st.get('picglow'):     # lit parts the picture shows (front and its mirror behind), e.g. lamps
        g = cv2.GaussianBlur(st['picglow'](P.pic.dcrop).astype(np.float32), (0, 0), st.get('pblur', 5))
        C = np.empty(nv * 3); me.vertices.foreach_get('co', C); C = C.reshape(nv, 3)
        yy = -np.abs(C[:, 1])
        c_ = np.round(np.asarray(P.pic.col(C[:, 0], yy)) * P.pic.f).astype(np.int64)
        r_ = np.round(np.asarray(P.pic.row(C[:, 2], yy)) * P.pic.f).astype(np.int64)
        ok = (r_ >= 0) & (r_ < g.shape[0]) & (c_ >= 0) & (c_ < g.shape[1])
        pg = np.zeros(nv, np.float32); pg[ok] = g[r_[ok], c_[ok]]
        glow = np.maximum(glow, np.clip(pg, 0, 1))
    metal = np.asarray(st['metal'](H, S, V), np.float32) * (1 - glow) if st.get('metal') else np.zeros(nv, np.float32)
    if st.get('hue'):
        lo, hi, sh = st['hue']
        H = np.where((H > lo) & (H < hi), H + sh, H) % 360
    S2 = np.clip(S * st.get('sat', 1.0), 0, 1)
    V2 = V ** st.get('gam', 1.0)
    hsv2 = np.stack([H / 2, S2 * 255, V2 * 255], 1).clip(0, 255).astype(np.uint8)
    rgb = cv2.cvtColor(hsv2[None], cv2.COLOR_HSV2RGB)[0].astype(np.float32) / 255
    if st.get('ramp'):
        ramp = np.array([c_[::-1] for c_ in st['ramp']], np.float32) / 255
        x = np.clip(V2, 0, 1) * (len(ramp) - 1)
        i0 = np.minimum(x.astype(int), len(ramp) - 2); f = (x - i0)[:, None]
        rgb = ramp[i0] * (1 - f) + ramp[i0 + 1] * f
    if st.get('warm'):        # gold hues moved warmer and deeper, as the picture's
        lo, hi, sh = st['warm']
        hsv3 = cv2.cvtColor((rgb[None] * 255).astype(np.uint8), cv2.COLOR_RGB2HSV)[0].astype(np.float32)
        m_ = (hsv3[:, 0] * 2 > lo) & (hsv3[:, 0] * 2 < hi)
        hsv3[m_, 0] = (hsv3[m_, 0] + sh / 2) % 180
        rgb = cv2.cvtColor(hsv3[None].astype(np.uint8), cv2.COLOR_HSV2RGB)[0].astype(np.float32) / 255
    if st.get('body'):        # one body colour (B, G, R) where the piece is neither trim metal nor lit
        k = np.clip(metal + glow, 0, 1)[:, None]
        rgb = (np.array(st['body'][::-1], np.float32) / 255) * (1 - k) + rgb * k
    lin = lambda c_: np.where(c_ <= 0.04045, c_ / 12.92, ((c_ + 0.055) / 1.055) ** 2.4)
    gcol = lin(rgb)
    if st.get('tint'):
        gcol = np.broadcast_to(lin(np.array(st['tint'][::-1], np.float32) / 255), rgb.shape)

    def attr(name, vals):
        at = me.color_attributes.new(name, 'FLOAT_COLOR', 'POINT')
        v4 = np.ones((nv, 4), np.float32); v4[:, :3] = vals
        at.data.foreach_set('color', v4.ravel())
    attr('ecol', lin(rgb))
    attr('eglow', gcol * glow[:, None])
    attr('emet', np.repeat(metal[:, None], 3, 1))
    m = bpy.data.materials.new(f'vc-{P.side}{P.t}')
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    bs = N['Principled BSDF']

    def A(name, out='Color'):
        n_ = N.new('ShaderNodeAttribute'); n_.attribute_name = name; return n_.outputs[out]
    L.new(A('ecol'), bs.inputs['Base Color'])
    L.new(A('emet', 'Fac'), bs.inputs['Metallic'])
    bs.inputs['Roughness'].default_value = st.get('rough', 0.2)
    bs.inputs['Coat Weight'].default_value = st.get('coat', 0.5)
    bs.inputs['Coat Roughness'].default_value = 0.04
    if st.get('glass'):
        bs.inputs['Transmission Weight'].default_value = st['glass']
        bs.inputs['IOR'].default_value = st.get('ior', 1.45)
    L.new(A('eglow'), bs.inputs['Emission Color'])
    bs.inputs['Emission Strength'].default_value = st.get('gstr', 3.0)
    me.materials.clear(); me.materials.append(m)
    for p_ in me.polygons:
        p_.material_index = 0
    print(f'    vc {P.side}{P.t}: glow {glow.mean():.0%} metal {metal.mean():.0%}', flush=True)


def figure(P, tripo, style, yaw=None, foot=0.03, glb=None):
    """TRELLIS's sculpture (tripo: its folder) standing on a crisp turned foot"""
    P.lathe(P.fit(0.0, foot + 0.01), [(1.0, 'body')], name='foot')
    y = (yaw or {}).get(P.side + P.t)
    if os.environ.get('EYAW'):
        y = float(os.environ['EYAW'])
    ob = P.tripo(os.path.join(tripo, f'{P.side}-{P.t}', (glb or {}).get(P.side + P.t, 'model.glb')), cut=foot - 0.012, turned=False, iters=2,
                 yaw=y, soft=20 if P.t in 'kqn' else 30)
    finish(P, ob, style[P.side])
    return ob
