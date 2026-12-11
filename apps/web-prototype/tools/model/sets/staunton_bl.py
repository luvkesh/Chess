"""Staunton Classic modelled in Blender (bl.py) to the design pictures the owner approved
2026-12-10 (/mnt/project-files/set-remodel/designs/staunton.jpg): turned boxwood and walnut,
the classic club shapes. Cut-outs in pics/staunton-ref (from the approved design pictures).
  /opt/bv/bin/python tools/model/bl.py staunton_bl OUT.jpg kqbrp wb"""
import math

import numpy as np

import bl
from regency_bl import recentre, soft  # noqa: F401  (shared helpers of the Group 6 sets)

PICS = 'tools/model/pics/staunton-ref'
TILT = 8.0
STRAIGHTEN = True

_BOX = bl.mat((70, 172, 215), 0.42, coat=0.2)
_WALNUT = bl.mat((7, 16, 34), 0.5, coat=0.12)
GRAIN = {'w': (35, 120, 180), 'b': (4, 10, 20)}       # the darker growth rings (BGR)


def wood(P):
    """the body's material given grain: growth rings along the piece (a noise field stretched
    up the axis), banded into darker lines"""
    m = P.m('body')
    if m.get('grain'):
        return
    m['grain'] = 1
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    b = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord')
    mp = N.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (5.0, 5.0, 0.35)
    wave = N.new('ShaderNodeTexWave')
    wave.wave_type = 'BANDS'
    wave.bands_direction = 'X'
    wave.inputs['Scale'].default_value = 0.9
    wave.inputs['Distortion'].default_value = 9.0
    wave.inputs['Detail Scale'].default_value = 2.0
    wave.inputs['Detail'].default_value = 3.0
    ramp = N.new('ShaderNodeMapRange')
    ramp.inputs['From Min'].default_value = 0.45
    ramp.inputs['To Max'].default_value = 0.7
    ramp.inputs['From Max'].default_value = 1.0
    mix = N.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.inputs['A'].default_value = b.inputs['Base Color'].default_value
    mix.inputs['B'].default_value = (*bl._lin(GRAIN[P.side]), 1.0)
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    L.new(mp.outputs['Vector'], wave.inputs['Vector'])
    L.new(wave.outputs['Fac'], ramp.inputs['Value'])
    L.new(ramp.outputs['Result'], mix.inputs['Factor'])
    L.new(mix.outputs['Result'], b.inputs['Base Color'])
MATS = {'w': {'body': _BOX}, 'b': {'body': _WALNUT}}
PALETTE = {}


def plate(P, h0, h1, thick, mat='body', h_cut=None):
    """a flat part (a cross, a finial's blade) cut from the picture's outline above height h0
    up to h1, `thick` deep, its edges rounded: built as the outline extruded through y"""
    import cv2
    pic = P.pic
    r0, r1 = int(pic.row(h1)) - 2, int(math.ceil(pic.row(h0)))
    m = np.zeros_like(pic.mask)
    m[max(r0, 0):r1 + 1] = pic.mask[max(r0, 0):r1 + 1]
    m = cv2.GaussianBlur(m, (0, 0), 1.0)
    cons, _ = cv2.findContours((m > 127).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cons, key=cv2.contourArea)[:, 0, :].astype(float)[::2]
    pts = [pic.at(r, col) for col, r in c]
    n = len(pts)
    V = [(x, -thick / 2, h) for x, h in pts] + [(x, thick / 2, h) for x, h in pts]
    F = [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        F.append((i, j, n + j, n + i))
    ob = bl.make('plate', V, F, [P.m(mat)], smooth=False)
    import bpy
    bv = ob.modifiers.new('round', 'BEVEL')
    bv.width = min(thick * 0.3, 0.008)
    bv.segments = 3
    tri = ob.modifiers.new('tri', 'TRIANGULATE')  # noqa: F841  (n-gon caps made safe for the bevel)
    ob.modifiers.move(1, 0)
    return P.add(bl.evaluated(ob))


def king(P):
    recentre(P)
    wood(P)
    P.lathe(fit(P, 0.0, 0.865), [(1.0, 'body')])
    plate(P, 0.855, 1.0, 0.05)


def queen(P):
    recentre(P)
    wood(P)
    P.lathe(fit(P, 0.0, 0.905), [(1.0, 'body')])
    plate(P, 0.895, 1.0, 0.045)


def bishop(P):
    recentre(P)
    wood(P)
    P.lathe(fit(P, 0.0, 1.0), [(1.0, 'body')])
    # the mitre's slit: a slot cut down through the head at a slant
    import bpy
    ob = P.objs['body']
    R = max(r for h, r in P.bodies['body']['prof'] if 0.65 < h < 0.9) + 0.05
    w, hh = 0.03, 0.1
    V, F = [], []
    for a in (-w / 2, w / 2):
        for y in (-R, 0.01):
            for z in (-hh, hh):
                V.append((a, y, z))
    q = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    cut = bl.make('cut', V, q, smooth=False)
    cut.rotation_euler = (0.0, math.radians(-50), 0.0)
    cut.location = (0.02, 0.0, 0.775)
    bpy.context.view_layer.update()
    cut.data.transform(cut.matrix_world)
    cut.matrix_world.identity()
    mod = ob.modifiers.new('slit', 'BOOLEAN')
    mod.operation = 'DIFFERENCE'
    mod.solver = 'EXACT'
    mod.object = cut
    i = P.parts.index(ob)
    new = bl.evaluated(ob)
    bpy.data.objects.remove(cut, do_unlink=True)
    P.parts[i] = new
    P.objs['body'] = new


def rook(P):
    recentre(P)
    wood(P)
    prof = fit(P, 0.0, 1.0)
    R = bl.radius(prof, 0.97)
    head = [(h, r) for h, r in prof if h <= 0.99] + [(1.0, R), (1.0, R - 0.05), (0.9, R - 0.05), (0.9, 0.0)]
    P.lathe(head, [(1.0, 'body')])
    P.notches('body', 0.9, [k * math.pi / 3 + math.pi / 6 for k in range(6)], 0.085, inner=R - 0.05, round_=0.006)


def pawn(P):
    recentre(P)
    wood(P)
    prof = fit(P, 0.0, 0.62)
    P.lathe(prof, [(1.0, 'body')])
    tr = P.trace(0.72, 1.0)
    Rb = max(r for _, r in tr)
    c = 1.0 - Rb
    ball = [(c - Rb * math.cos(a), Rb * math.sin(a)) for a in np.linspace(0, math.pi, 60)]
    ball = [(0.6, 0.0)] + [p for p in ball if p[0] > 0.6]
    P.lathe(ball, [(1.0, 'body')], name='ball')


def fit(P, h0, h1, sigma=2.0, **kw):
    return soft(P.fit(h0, h1, tol=1.5, **kw), sigma)


MODELS = {'k': king, 'q': queen, 'b': bishop, 'r': rook, 'p': pawn}
