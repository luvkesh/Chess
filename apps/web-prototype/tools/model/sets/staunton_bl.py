"""Staunton Classic modelled in Blender (bl.py) to the design pictures the owner approved
2026-12-10 (/mnt/project-files/set-remodel/designs/staunton.jpg): turned boxwood and walnut,
the classic club shapes. Cut-outs in pics/staunton-ref (from the approved design pictures).
  /opt/bv/bin/python tools/model/bl.py staunton_bl OUT.jpg kqbrp wb"""
import os
import math

import numpy as np

import bl
from regency_bl import recentre, soft, horse, steed  # noqa: F401  (the Group 6 sets' shared helpers)

PICS = 'tools/model/pics/staunton-ref'
TILT = 8.0
STRAIGHTEN = True
HEIGHTS = {'k': 1.70, 'q': 1.50, 'b': 1.32, 'n': 1.15, 'r': 1.00, 'p': 0.78}   # game units (live Regency's heights)
TRIPO = '/mnt/project-files/set-remodel/trellis/staunton'
DETAIL = 'tools/model/pics/staunton-ref'       # the design pictures themselves (figure() needs them)

_BOX = bl.mat((60, 150, 205), 0.42, coat=0.2)           # honey boxwood, as the king and knight in the design
_WALNUT = bl.mat((10, 24, 46), 0.45, coat=0.15)
GRAIN = {'w': (30, 95, 150), 'b': (3, 8, 16)}       # the darker growth rings (BGR)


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


def king(P):
    recentre(P)
    wood(P)
    P.lathe(fit(P, 0.0, 0.865), [(1.0, 'body')])
    P.plate(0.855, 1.0, 0.05)


def queen(P):
    recentre(P)
    wood(P)
    P.lathe(fit(P, 0.0, 0.905), [(1.0, 'body')])
    P.plate(0.895, 1.0, 0.045)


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
    if P.side == 'b':
        # the dark rook's hand-carved wavy crown is TRELLIS's sculpt on the crisp turned tower
        tower = fit(P, 0.0, 0.8)
        P.lathe(tower, [(tower[-1][0], 'body')])
        ob = P.tripo(cut=0.785, turned=True, iters=2, soft=30)
        ob.data.materials.clear()
        ob.data.materials.append(P.m('body'))
        return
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


def knight(P):
    wood(P)
    steed(P, 0.15 if P.side == 'w' else 0.04, sat=1.0, plinth='body')   # the dark foot is carved: TRELLIS's


MODELS = {'k': king, 'q': queen, 'n': knight, 'b': bishop, 'r': rook, 'p': pawn}
