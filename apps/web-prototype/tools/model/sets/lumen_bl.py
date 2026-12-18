"""Light and Void modelled in Blender (bl.py) to the set's design pictures (cut-outs in
pics/lumen-ref, from the hero pictures): glazed ivory porcelain and midnight enamel, polished
gold (bronze for Void), and light shining from inside (amber for Light, blue for Void).
  /opt/bv/bin/python tools/model/bl.py lumen_bl OUT.jpg r w"""
import math
import os

import cv2
import numpy as np

import bl


GROW = 0.0    # extra radius on every traced outline (the check now lays the render at the camera's own scale)


def fit(P, h0, h1, tol=0.003, grow=GROW):
    """P.fit smoothed harder: the design pictures' soft, glowing edges make the traced outline
    wobble row to row, which a polished body shows as rings"""
    return [(h, r + grow if r > 0 else r) for h, r in bl.smooth(P.fit(h0, h1), tol)]

PICS = 'tools/model/pics/lumen-ref'
TILT = 6.0
# a near camera fits the lineup best (swept 12-11: (5, 1.1) beats every far tilt on all eight)
EYE = (5.0, 1.1)
if os.environ.get('EYE_SWEEP'):      # a near camera (distance, height) for every piece, to sweep
    EYE = tuple(float(x) for x in os.environ['EYE_SWEEP'].split(','))
if os.environ.get('TILT_SWEEP'):     # one angle for every piece, to sweep for the best
    TILT, EYE = float(os.environ['TILT_SWEEP']), None
# the check render keeps a saturated glow its colour
VIEW = {'view': 'Standard', 'look': 'None', 'exposure': -1.3}

_IVORY = bl.mat((198, 216, 238), 0.12, coat=0.8,
                veins={'colour': (70, 160, 225), 'scale': 0.25, 'width': 0.004, 'amount': 0.25, 'warp': 0.5})
_ENAMEL = bl.mat((34, 22, 16), 0.1, coat=0.9)
_GOLD = bl.mat((70, 170, 236), 0.2, 1.0)
_BRONZE = bl.mat((60, 120, 186), 0.24, 1.0)
_AMBER = bl.mat((50, 175, 255), 0.0, glass=1.0, ior=1.77, glow=0.5, wear=0.0)
MATS = {'w': {'crowngold': _GOLD, 'swirl': _ENAMEL, 'pbase': _GOLD, 'pearl': bl.mat((222, 226, 230), 0.08, coat=1.0),
              'leaf': _GOLD, 'core': bl.mat((30, 40, 60), 0.2, 0.6, coat=0.6), 'blue': bl.mat((255, 150, 40), 0.3, glow=1.2, wear=0.0), 'blade': _IVORY, 'stone': _AMBER, 'amber': _AMBER,
              'crystal': bl.mat((40, 150, 240), 0.0, glass=1.0, ior=1.6, glow=0.3, wear=0.0),
              'body': _IVORY, 'gold': _GOLD, 'crown': _IVORY, 'pilaster': _IVORY, 'panel': _IVORY,
              'heart': bl.mat((150, 240, 255), 0.5, glow=2.0, wear=0.0), 'light': bl.mat((30, 140, 255), 0.6, glow=1.3, wear=0.0),
              'gem': bl.gem((40, 150, 250))},
        'b': {'core': bl.mat((255, 140, 30), 0.4, glow=0.5, wear=0.0), 'blade': bl.mat((90, 52, 36), 0.15, 0.5, coat=0.9),
              'leaf': bl.mat((90, 52, 36), 0.15, 0.5, coat=0.9),
              'crowngold': bl.mat((90, 52, 36), 0.15, 0.5, coat=0.9), 'swirl': bl.mat((150, 140, 135), 0.2, 1.0), 'pbase': _ENAMEL, 'pearl': bl.mat((70, 30, 22), 0.05, coat=1.0, glow=0.05),
              'stone': bl.mat((255, 190, 80), 0.0, glass=1.0, ior=1.77, glow=0.6, wear=0.0), 'amber': _AMBER, 'crystal': bl.mat((255, 170, 60), 0.0, glass=1.0, ior=1.6, glow=0.45, wear=0.0),
              'body': _ENAMEL, 'gold': _GOLD, 'crown': bl.mat((80, 140, 200), 0.25, 1.0),
              'panel': bl.mat((80, 30, 10), 0.15, coat=0.9, glow=0.12),
              'heart': bl.mat((255, 210, 120), 0.5, glow=0.9, wear=0.0),
              'pilaster': bl.mat((120, 112, 106), 0.25, 1.0), 'light': bl.mat((255, 120, 0), 0.4, glow=0.2, wear=0.0),
              'robe': bl.mat((150, 45, 12), 0.15, coat=0.9, glow=0.25),
              'gem': bl.gem((250, 160, 60))}}
# how the pictures' colours show (BGR samples per class)
PALETTE = {'w': {'light': [(40, 150, 255), (90, 200, 255), (20, 120, 240), (140, 225, 255), (30, 110, 220)],
                 'gold': [(60, 140, 200), (90, 160, 210)],
                 'body': [(220, 225, 230), (190, 196, 205), (240, 242, 245), (160, 168, 180)]},
           'b': {'light': [(255, 170, 60), (255, 210, 120), (230, 120, 30), (255, 240, 190)],
                 'gold': [(60, 120, 186), (90, 160, 220), (40, 80, 130)],
                 'body': [(40, 26, 18), (70, 50, 40), (20, 14, 10), (110, 90, 80)]}}


def rib(P, phi, h0, h1, w, out, mat, body='body', foot=None, shift=0.0):
    return P.pilaster(phi, h0, h1, w, out, mat, body=body, foot=foot, shift=shift)


def plate(P, hw, h0, h1, phi, mat, body='body', out=0.002, rows=36, cols=8, thick=0.004):
    """a thin inlay laid on a part at angle phi from h0 to h1, hw(h) its half width across
    (heights): a lit window, a sill, an arch. Made as a fine grid so it follows the curved
    surface instead of cutting through it"""
    V, F = [], []
    for i in range(rows + 1):
        h = h0 + (h1 - h0) * i / rows
        w = max(hw(h), 1e-4)
        r = max(P.r(h, body), 1e-3)
        for j in range(cols + 1):
            u = -w + 2 * w * j / cols
            Q, N, _, _ = P.frame(h, phi + u / r, body)
            V.append(tuple(Q + N * out))
    for i in range(rows):
        for j in range(cols):
            a = i * (cols + 1) + j
            F.append((a, a + 1, a + cols + 2, a + cols + 1))
    ob = bl.make('plate', V, F, [P.m(mat)], smooth=True, outward=False)
    m = ob.modifiers.new('solid', 'SOLIDIFY')
    m.thickness = thick
    m.offset = -1.0
    return P.add(ob)


def drop(h0, h1, w):
    """the design's drop window from h0 to h1: a round bulb (half width w) at its foot drawn up
    into a thin stem with a small knob at its top; its half width at height h"""
    L = h1 - h0

    def f(h):
        t = (h - h0) / L
        if t < 0.3:                                       # the bulb
            return w * math.sqrt(max(0.0, 1 - ((t - 0.17) / 0.17) ** 2)) if t < 0.17 else w * (1 - (t - 0.17) / 0.13 * 0.25)
        if t < 0.48:                                      # the bulb drawn up into the stem
            return w * (0.75 - (t - 0.3) / 0.18 * 0.57)
        if t < 0.82:
            return w * 0.18
        return w * 0.32 * math.sqrt(max(0.0, 1 - ((t - 0.91) / 0.09) ** 2)) + 1e-4
    return f


def rect(w):
    return lambda h: w


def arch(h0, h1, w):
    return lambda h: w * math.sqrt(max(0.0, 1 - max(0.0, (h - (h0 + 0.5 * (h1 - h0))) / (0.5 * (h1 - h0))) ** 2))


def lancet(h0, h1, w):
    """a lancet window from h0 to h1: half width w, its top drawn to a point"""
    return lambda h: w if h < h1 - 2 * w else w * max(0.0, (h1 - h) / (2 * w)) ** 0.7 + 1e-4


def diamond(h0, h1, w):
    return lambda h: w * (1 - abs(2 * (h - h0) / (h1 - h0) - 1)) + 1e-4


def rook(P):
    """the owner's rook: a stepped plinth, a tower flared at its foot with six square pilasters
    (gold edged) between tall lit lancets, a gold collar, and a straight crown of six merlons
    round a lit pool. Light: a pilaster and a merlon to the front. Void: a lit slit under a
    diamond on each panel, a silver crown with a diamond under each merlon, a merlon to the front"""
    b = P.side == 'b'
    ph = 0.0 if not b else math.pi / 6                    # the pilasters' angles
    P.lathe(bl.groove(fit(P, 0.0, 0.21), 0.125, 0.008, 0.004),
            [(0.02, 'gold'), (0.12, 'body'), (0.13, 'gold'), (0.195, 'body'), (1.0, 'gold')])
    tw = fit(P, 0.2, 0.68, 0.005)
    sink = 0.0 if b else 0.02                               # Light: panels sunk deep between the pillars
    tw = [(h, r - sink) for h, r in tw]
    P.lathe([(0.19, tw[0][1])] + tw, [(1.0, 'panel')], name='tower')
    for k in range(6):
        phi = ph + k * math.pi / 3
        pw, po = (0.065, 0.03) if not b else (0.05, 0.006)
        ft = None
        rib(P, phi, 0.2, 0.67, pw, po, 'pilaster', body='tower', foot=ft)
        for sg in (-1, 1):
            rib(P, phi, 0.2, 0.67, 0.009, po + 0.004, 'gold', body='tower', shift=sg * pw / 2, foot=ft)
    P.lathe([(0.655, bl.radius(tw, 0.66) + sink + 0.008), (0.72, bl.radius(tw, 0.66) + sink + 0.022)], [(1.0, 'gold')], name='collar')
    hd = fit(P, 0.72, 0.88)
    R = max(r for _, r in hd)
    head = [(0.715, hd[0][1])] + hd + [(1.0, R), (1.0, R - 0.035), (0.83, R - 0.035), (0.83, 0.0)]
    P.lathe(head, [(0.735, 'gold'), (1.0, 'crown')], name='head')
    P.lathe([(0.832, 0.0), (0.832, 0.45 * R), (0.836, 0.45 * R), (0.836, 0.0)], [(1.0, 'light')], name='pool')
    nr, nw = (float(x) for x in os.environ.get('NOTCH', '0,0.155').split(','))
    P.notches('head', 0.89, [nr + math.pi / 6 + k * math.pi / 3 for k in range(6)], nw, inner=R - 0.035)
    for k in range(6):
        phi = ph + math.pi / 6 + k * math.pi / 3           # the panels
        if b:
            plate(P, lancet(0.22, 0.49, 0.012), 0.22, 0.49, phi, 'light', body='tower')
            plate(P, lancet(0.23, 0.48, 0.005), 0.23, 0.48, phi, 'heart', body='tower', out=0.004)
            plate(P, arch(0.2, 0.26, 0.04), 0.2, 0.26, phi, 'light', body='tower')
            plate(P, diamond(0.505, 0.565, 0.02), 0.505, 0.565, phi, 'light', body='tower', out=0.004)
            plate(P, diamond(0.76, 0.82, 0.018), 0.76, 0.82, k * math.pi / 3, 'light', body='head', out=0.004)
        else:
            # a deep window: a raised gold frame, the amber glass inside it, a bright core rising to its point
            plate(P, lancet(0.25, 0.635, 0.05), 0.25, 0.635, phi, 'gold', body='tower', out=0.008, thick=0.012)
            plate(P, lancet(0.265, 0.615, 0.036), 0.265, 0.615, phi, 'light', body='tower', out=0.0095, thick=0.002)
            plate(P, lancet(0.29, 0.6, 0.016), 0.29, 0.6, phi, 'heart', body='tower', out=0.0105, thick=0.001)
            plate(P, rect(0.055), 0.24, 0.258, phi, 'gold', body='tower', out=0.009, thick=0.012)
    if not b:
        # gold bands: the tower's foot, under the crown, and the crown's rim under the merlons
        tf = bl.radius(tw, 0.215) + sink
        P.lathe([(0.205, tf + 0.004), (0.225, tf + 0.006)], [(1.0, 'gold')], name='foot')
        P.lathe([(0.765, bl.radius(hd, 0.77) + 0.004), (0.785, bl.radius(hd, 0.78) + 0.005)], [(1.0, 'gold')], name='rim')
        # the gold clasp at the front of the collar
        plate(P, diamond(0.66, 0.735, 0.03), 0.66, 0.735, ph, 'gold', body='collar', out=0.006, thick=0.012)
    # the porcelain's gold flecks (Light) / bronze rivets (Void), scattered as the picture shows them
    import random
    rnd = random.Random(7)
    for _ in range(36):
        h = rnd.uniform(0.74, 0.86) if rnd.random() < 0.45 else rnd.uniform(0.22, 0.64)
        phi = rnd.uniform(-math.pi, math.pi)
        d = rnd.uniform(0.006, 0.011)
        plate(P, diamond(h - d, h + d, d), h - d, h + d, phi, 'gold', body='head' if h > 0.72 else 'tower',
              out=0.003, rows=4, cols=4)


def shell(P, prof, a, hw, h0, h1, mat, thick=0.02, inset=0.0, rows=48, cols=10, name='blade', ang=False, curl=0.0):
    """a curved blade round the axis centred at angle a, from h0 to h1: its outer face on the
    profile `prof` (less `inset`), hw(h) its half width across in heights (an angle where the
    body is thin; ang: hw gives half its angle instead), thick deep; made as a surface given depth by Solidify"""
    V, F = [], []
    for i in range(rows + 1):
        h = h0 + (h1 - h0) * i / rows
        r = max(bl.radius(prof, h) - inset, 0.01)
        A = max(hw(h), 1e-4) if ang else min(max(hw(h), 1e-4) / r, 0.5)
        for jj in range(cols + 1):
            u = -1 + 2 * jj / cols
            phi = a + A * u
            rr = r * (1 - curl * min(1.0, A / 0.4) * u * u)   # curl: its edges turned in toward the axis
            V.append((rr * math.sin(phi), -rr * math.cos(phi), h))
    for i in range(rows):
        for jj in range(cols):
            q = i * (cols + 1) + jj
            F.append((q, q + 1, q + cols + 2, q + cols + 1))
    ob = bl.make(name, V, F, [P.m(mat)], smooth=True, outward=False)
    m = ob.modifiers.new('solid', 'SOLIDIFY')
    m.thickness = thick
    m.offset = -1.0
    return P.add(ob)


def blade_w(h0, h1, w, tip=0.12):
    """a blade's half width: w along its run, drawn to a point over its top `tip`"""
    return lambda h: w * min(1.0, max(0.0, (h1 - h) / tip)) ** 0.8


def table(pts):
    """a function of height from (h, value) points, straight between them"""
    def f(h):
        if h <= pts[0][0]:
            return pts[0][1]
        for (h0, v0), (h1, v1) in zip(pts, pts[1:]):
            if h <= h1:
                return v0 + (v1 - v0) * (h - h0) / (h1 - h0)
        return pts[-1][1]
    return f


# a queen's blade, half its angle by height: narrow at the foot, meeting its neighbours at the waist,
# drawn to a sharp point at the top
BLADE = table([(0.11, 0.2), (0.2, 0.3), (0.35, 0.4), (0.5, 0.46), (0.6, 0.44), (0.72, 0.42), (0.82, 0.3), (0.88, 0.0)])


def queen(P):
    """the owner's queen: a disc plinth, a lit core, six curved blades (gold edged) waisted like
    an hourglass and opening at the top into a crown of points, inner crown points between them,
    a big stone at the front and a tall crystal on top. The front is a gap showing the core"""
    b = P.side == 'b'
    P.lathe(bl.groove(fit(P, 0.0, 0.12, grow=0.004), 0.1, 0.006, 0.003), [(0.015, 'gold'), (0.09, 'body'), (0.105, 'gold'), (1.0, 'body')])
    out = fit(P, 0.1, 0.72, 0.012, grow=0.0 if P.side == 'w' else 0.01)
    # above 0.72 the outline is the crown's rim seen from above: the blades sweep on out to their tips
    rt = max(r for h, r in fit(P, 0.72, 0.92, 0.012))
    r7 = bl.radius(out, 0.72)
    out = out + [(0.76, r7 + 0.7 * (rt - r7)), (0.8, rt), (0.84, rt), (0.88, rt - 0.012)]
    P.lathe([(0.1, 0.08), (0.14, 0.062), (0.5, 0.055), (0.6, 0.065), (0.72, 0.06), (0.74, 0.0)], [(1.0, 'core')], name='core')
    if b:
        for k in range(6):
            a = math.pi / 6 + k * math.pi / 3
            shell(P, out, a, BLADE, 0.11, 0.62, 'blade', name='blade', ang=True, curl=0.3, cols=16)
            shell(P, out, a, BLADE, 0.6, 0.88, 'crowngold', name='bladetop', ang=True, curl=0.3, cols=16, rows=24)
            shell(P, out, a, lambda h: BLADE(h) * 1.06 + 0.012 * min(1.0, (0.88 - h) / 0.1), 0.11, 0.88, curl=0.3, cols=16, mat= 'gold', inset=0.004, thick=0.012, name='piping', ang=True)
    else:
        # Light: four broad ivory blades, thick gold piped, crossing to an hourglass, the dark core
        # showing in the gaps; above them two rings of pointed petals, ivory faced and gold rimmed
        for k in range(4):
            a = math.pi / 4 + k * math.pi / 2
            shell(P, out, a, QBLADE, 0.11, 0.68, 'blade', name='blade', ang=True, curl=0.35, cols=20)
            shell(P, out, a, lambda h: QBLADE(h) + 0.06 * min(1.0, (0.68 - h) / 0.05), 0.11, 0.68, 'gold', curl=0.35,
                  cols=20, inset=0.005, thick=0.016, name='piping', ang=True)
        r6 = bl.radius(out, 0.62)
        P.crown(0.6, 0.88, r6 - 0.01, rt, 4, 'blade', rim='gold', shape='flame', phase=math.pi / 4, width=1.2, flare=1.4,
                thick=0.016, wire=0.007)
        P.crown(0.6, 0.84, r6 - 0.03, rt - 0.03, 4, 'leaf', rim='gold', shape='rhombus', phase=0.0, width=0.9, flare=1.2,
                thick=0.016, wire=0.006)
    # inner crown: a cup of six pointed leaves, gold rimmed, the front one carrying the stone
    inner = [(0.58, 0.06), (0.8, 0.15)]
    P.lathe([(0.56, 0.0), (0.56, 0.065), (0.6, 0.075), (0.62, 0.0)], [(1.0, 'leaf')], name='cup')
    P.crown(0.56, 0.84, 0.07, 0.17, 6, 'leaf', rim='gold', shape='flame', phase=0.0, flare=1.1, thick=0.014)
    from mathutils import Vector
    rg = bl.radius(inner, 0.665) + 0.012
    P.gem_at(Vector((0.0, -rg, 0.665)), 0.0, 0.045, 0.07, 'amber', lean=0.2, cut='rhombus', bezel='gold')
    for h in (0.2, 0.3, 0.42, 0.52):
        plate(P, diamond(h - 0.025, h + 0.025, 0.012), h - 0.025, h + 0.025, 0.0, 'light', body='core', out=0.003)
    if not b:   # the blue glow in the gap at the foot
        P.lathe([(0.12, 0.0), (0.12, 0.07), (0.16, 0.066), (0.2, 0.0)], [(1.0, 'blue')], name='foot')
    P.lathe([(0.7, 0.0), (0.72, 0.03), (0.86, 0.074), (1.0, 0.0)], [(1.0, 'crystal')], name='crystal', sides=6)


QBLADE = table([(0.11, 0.35), (0.2, 0.5), (0.35, 0.62), (0.5, 0.66), (0.6, 0.64), (0.68, 0.55)])
BBLADE = table([(0.11, 0.32), (0.25, 0.45), (0.38, 0.5), (0.48, 0.36), (0.56, 0.0)])


def lens(h0, h1, w):
    """a pointed oval (vesica) from h0 to h1, half width w"""
    return lambda h: w * math.sin(math.pi * min(1.0, max(0.0, (h - h0) / (h1 - h0)))) ** 0.8 + 1e-4


def bishop(P):
    """the owner's bishop: a disc plinth, a lit core in six waisted blades (as the queen's) that
    open into short points at the waist, and above them a bud drawn up to a pointed tip, opened
    at the front round a big lit stone, gold lipped"""
    from mathutils import Vector
    P.lathe(bl.groove(fit(P, 0.0, 0.12, grow=0.004), 0.1, 0.006, 0.003), [(0.015, 'gold'), (0.09, 'body'), (0.105, 'gold'), (1.0, 'body')])
    low = fit(P, 0.1, 0.52, 0.025, grow=0.0 if P.side == 'w' else 0.01)
    low = low + [(0.56, bl.radius(low, 0.52) + 0.01)]
    P.lathe([(0.1, 0.07), (0.14, 0.05), (0.4, 0.04), (0.55, 0.05), (0.58, 0.0)], [(1.0, 'core')], name='core')
    for k in range(6):
        a = math.pi / 6 + k * math.pi / 3
        shell(P, low, a, BBLADE, 0.11, 0.56, 'blade', name='blade', ang=True, curl=0.3, cols=16)
        shell(P, low, a, lambda h: BBLADE(h) * 1.06 + 0.012 * min(1.0, (0.56 - h) / 0.06), 0.11, 0.56, 'gold',
              curl=0.3, cols=16, inset=0.004, thick=0.012, name='piping', ang=True)
    # the bud
    if P.side == 'w':
        bud = fit(P, 0.54, 0.97, 0.006, grow=0.004)
        bud = [(0.53, 0.0), (0.535, bud[0][1] * 0.7)] + bud + [(0.975, 0.0)]
    else:   # Void's flame leans to the player's right: its outline is not a turned one, drawn here
        bud = [(0.53, 0.0), (0.535, 0.07), (0.58, 0.12), (0.65, 0.155), (0.72, 0.158), (0.78, 0.14),
               (0.85, 0.1), (0.92, 0.058), (0.97, 0.022), (1.0, 0.0)]
    first = len(P.parts)
    P.lathe(bud, [(1.0, 'blade')], name='bud')
    # two side petals curling round the bud, gold edged
    for sg in (-1, 1):
        a = sg * 1.0
        pet = lambda h: 0.55 * math.sin(math.pi * min(1.0, max(0.0, (h - 0.54) / 0.4))) ** 0.6
        shell(P, bud, a, pet, 0.54, 0.94, 'swirl', inset=-0.016, thick=0.012, name='petal', ang=True, curl=0.25, cols=16)
        shell(P, bud, a, lambda h: pet(h) * 1.08 + 0.01, 0.54, 0.94, 'gold', inset=-0.012, thick=0.01, name='petalrim',
              ang=True, curl=0.25, cols=16)
    # its front opening: gold lips round a lit slot, the stone in it
    plate(P, lens(0.52, 0.88, 0.05), 0.52, 0.88, 0.0, 'gold', body='bud', out=0.002)
    plate(P, lens(0.54, 0.86, 0.036), 0.54, 0.86, 0.0, 'light', body='bud', out=0.004)
    rg = bl.radius(bud, 0.66) + 0.008
    P.gem_at(Vector((0.0, -rg, 0.66)), 0.0, 0.04, 0.075, 'stone', lean=0.1, cut='rhombus', bezel='gold')
    if P.side == 'w':   # the gold finial
        P.lathe([(0.955, 0.0), (0.955, 0.012), (0.975, 0.016), (1.0, 0.0)], [(1.0, 'gold')], name='tip', sides=4)
    else:               # the lean
        for ob in P.parts[first:]:
            for v in ob.data.vertices:
                t = max(0.0, (v.co.z - 0.55) / 0.45)
                v.co.x += 0.075 * t * t


def pawn(P):
    """the owner's pawn: a gold (Void: enamel) plinth, a bell with a lit diamond on its front, a
    collar, and a pearl (Void: midnight glass) with a lit visor slit across its front"""
    b = P.side == 'b'
    g = 0.004 if P.side == 'w' else -0.004
    P.lathe(fit(P, 0.0, 0.21, 0.01, grow=g), [(0.02, 'gold'), (0.185, 'pbase'), (1.0, 'gold')])
    P.lathe(fit(P, 0.2, 0.56, 0.02, grow=g), [(1.0, 'body')], name='bell')
    P.lathe(fit(P, 0.55, 0.63, 0.01, grow=g), [(0.585, 'gold'), (1.0, 'body')], name='collar')
    # the ball: a true sphere as wide as the outline's widest, its top at the piece's top
    rb = max(r for _, r in fit(P, 0.62, 1.0, grow=g - 0.004))
    cz = 1.0 - rb
    P.lathe([(cz + rb * math.cos(math.pi * (1 - i / 32)), rb * math.sin(math.pi * i / 32) + (1e-4 if 0 < i < 32 else 0.0))
             for i in range(33)], [(1.0, 'pearl')], name='ball')
    plate(P, diamond(0.28, 0.44, 0.04), 0.28, 0.44, 0.0, 'gold', body='bell', out=0.002)
    plate(P, diamond(0.29, 0.43, 0.03), 0.29, 0.43, 0.0, 'light', body='bell', out=0.004)
    plate(P, diamond(0.06, 0.15, 0.025), 0.06, 0.15, 0.0, 'light', out=0.003)
    # the visor: a lit slit across the ball's front, a little below its middle
    c, hh = cz - 0.08 * rb, 0.02
    plate(P, lambda h: 0.85 * rb * math.sqrt(max(0.0, 1 - ((h - c) / (1.8 * hh)) ** 2)) + 1e-4, c - 1.8 * hh,
          c + 1.8 * hh, 0.0, 'light', body='ball', out=0.002, cols=24)
    plate(P, lambda h: 0.7 * rb * math.sqrt(max(0.0, 1 - ((h - c) / hh) ** 2)) + 1e-4, c - hh, c + hh, 0.0, 'heart',
          body='ball', out=0.004, cols=24)
    # gold seams sweeping round the bell, either side of each diamond panel
    for k in range(6):
        for sg in (-1, 1):
            P.meridian(lambda h, k=k, sg=sg: k * math.pi / 3 + sg * (0.22 + 0.5 * (h - 0.22)), 0.22, 0.54, 'gold',
                       radius=0.0035, body='bell')


MODELS = {'r': rook, 'q': queen, 'b': bishop, 'p': pawn}


DETAIL = 'tools/model/pics/lumen-detail'
TRIPO = '/mnt/project-files/set-remodel/trellis/lumen'   # TRELLIS's sculptures (trellis_cpu.py)   # lineup crops 3x (white) and the hero pictures (black)


def _gold(pic, c_min=40.0, min_area=0.0003):
    """the picture's gold on a figure: strongly coloured gold-hued pixels in pieces big enough
    to be a part; specks and warm shading left out"""
    L = pic.lab()
    a, b = L[..., 1] - 128.0, L[..., 2] - 128.0
    hue = np.degrees(np.arctan2(b, a))
    m = ((np.hypot(a, b) > c_min) & (hue > 40) & (hue < 90) & (pic.dmask > 0)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    keep = np.zeros(n, bool)
    keep[1:] = st[1:, cv2.CC_STAT_AREA] >= min_area * m.size
    return keep[lab].astype(np.uint8)


def _clean(m, k=7, min_area=0.0006):
    """a class mask made into parts: median smoothed, opened and closed, specks dropped"""
    m = cv2.medianBlur((m > 0).astype(np.uint8) * 255, k) > 0
    m = m.astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((k, k), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    keep = np.zeros(n, bool)
    keep[1:] = st[1:, cv2.CC_STAT_AREA] >= min_area * m.size
    return keep[lab].astype(np.uint8)


def _deep(pic):
    """Void's deep blue (the robe, the knight's swirls), dark or bright"""
    L = pic.lab()
    a, b = L[..., 1] - 128.0, L[..., 2] - 128.0
    hue = np.degrees(np.arctan2(b, a))
    return ((np.hypot(a, b) > 22) & (hue < -50) & (hue > -150) & (pic.dmask > 0)).astype(np.uint8)


def _glow(pic, side):
    """the picture's lit parts: Light's amber (bright, saturated orange-yellow), Void's blue"""
    L = pic.lab()
    a, b = L[..., 1] - 128.0, L[..., 2] - 128.0
    hue = np.degrees(np.arctan2(b, a))
    ch = np.hypot(a, b)
    if side == 'w':
        m = (L[..., 0] > 200) & (ch > 45) & (hue > 50) & (hue < 95)
    else:
        m = (ch > 35) & (hue < -50) & (hue > -150) & (L[..., 0] > 70)
    return (m & (pic.dmask > 0)).astype(np.uint8)


def paint(P, ob, maps, rounds=3):
    """give a figure's faces the material whose picture mask covers their middle (later maps
    win; the far side as the near one), then a few rounds of majority vote among neighbouring
    faces so the parts have clean edges instead of pixel steps"""
    import bmesh
    me = ob.data
    nf = len(me.polygons)
    lab = np.array([p_.material_index for p_ in me.polygons], np.int32)
    cen = np.array([tuple(ob.matrix_world @ p_.center) for p_ in me.polygons], np.float64)
    yy = -np.abs(cen[:, 1])
    cols = np.array([float(P.pic.col(x, y)) for x, y in zip(cen[:, 0], yy)]) * P.pic.f
    rows = np.array([float(P.pic.row(z, y)) for z, y in zip(cen[:, 2], yy)]) * P.pic.f
    for mat, mask in maps:
        gi = len(me.materials)
        me.materials.append(P.m(mat))
        Hg, Wg = mask.shape
        r_, c_ = rows.astype(int), cols.astype(int)
        ok = (r_ >= 0) & (r_ < Hg) & (c_ >= 0) & (c_ < Wg)
        hit = np.zeros(nf, bool)
        hit[ok] = mask[r_[ok], c_[ok]] > 0
        lab[hit] = gi
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    nb = [[g.index for e in f.edges for g in e.link_faces if g.index != f.index] for f in bm.faces]
    bm.free()
    for _ in range(rounds):
        new = lab.copy()
        for k in range(nf):
            if nb[k]:
                v = np.bincount(np.append(lab[nb[k]], lab[k]))
                if v.max() * 2 > len(nb[k]) + 1:
                    new[k] = v.argmax()
        lab = new
    for k, p_ in enumerate(me.polygons):
        p_.material_index = int(lab[k])


def carve(P, cut, smooth=10, glow_mat=None):
    """a carved figure from the picture, its gold and its lit parts as parts, not specks"""
    w = P.side == 'w'
    ob = P.figure(cut=cut, smooth=smooth)
    maps = [('gold', _clean(_gold(P.pic, c_min=40.0 if w else 22.0, min_area=0.0)))]
    if glow_mat:
        maps.append((glow_mat, _clean(_glow(P.pic, P.side), k=5, min_area=0.0003)))
    paint(P, ob, maps)
    return ob


def _trim(P, ob, grow=4):
    """drop the faces that stand outside the cut-out's outline as the camera sees them: a flat
    backdrop TRELLIS made behind a small picture"""
    import bmesh
    m = cv2.dilate((P.pic.mask > 127).astype(np.uint8), np.ones((2 * grow + 1, 2 * grow + 1), np.uint8))
    H, W = m.shape
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    mw = ob.matrix_world
    dead = []
    for f in bm.faces:
        c = mw @ f.calc_center_median()
        col, row = int(float(P.pic.col(c.x, c.y))), int(float(P.pic.row(c.z, c.y)))
        if not (0 <= row < H and 0 <= col < W) or not m[row, col]:
            dead.append(f)
    bmesh.ops.delete(bm, geom=dead, context='FACES')
    bm.to_mesh(ob.data)
    bm.free()
    print(f'    trim: {len(dead)} faces outside the outline dropped', flush=True)


def sculpt(P, cut, glow_mat=None, soft=30, trim=False):
    """TRELLIS's sculpture of the picture standing on the turned plinth: the set's stone and
    gold by its colours and the picture's, its lit parts glowing where the picture's are"""
    w = P.side == 'w'
    ob = P.tripo(cut=cut, turned=False, iters=2, soft=soft)
    if trim:
        _trim(P, ob)
    P.vgild(ob, palette=None if w else PALETTE[P.side], sat=float(os.environ.get('VSAT', 0.45)) if w else 0.2)
    maps = []
    if w:   # the picture's gold, whole parts (TRELLIS paints warm ivory and gold alike pale)
        maps.append(('gold', _clean(_gold(P.pic, c_min=float(os.environ.get('GMIN', 38))), k=5, min_area=0.0004)))
    if not w:
        maps.append(('robe', _clean(_deep(P.pic), k=9, min_area=0.002)))
    if glow_mat:
        maps.append((glow_mat, _clean(_glow(P.pic, P.side), k=7, min_area=0.0008)))
    paint(P, ob, maps)
    return ob


def knight(P):
    w = P.side == 'w'
    top = 0.15 if w else 0.25
    base = fit(P, 0.0, top + 0.03, tol=0.006)
    spans = ([(1.0, 'gold')] if w else
             [(0.03, 'gold'), (0.14, 'body'), (0.155, 'gold'), (1.0, 'body')])
    P.lathe(base, spans)
    sculpt(P, top - 0.015, glow_mat=None if w else 'core', soft=30)


def king(P):
    w = P.side == 'w'
    top = 0.1 if w else 0.12
    base = fit(P, 0.0, top + 0.03, tol=0.006)
    P.lathe(base, [(1.0, 'gold')] if w else [(0.03, 'gold'), (top - 0.015, 'body'), (1.0, 'gold')])
    sculpt(P, top - 0.015, glow_mat='light' if w else 'core', soft=20, trim=w)


MODELS.update({'n': knight, 'k': king})


def queen_fig(P):
    """the queen as one carved figure: its crossing blades, petals and crystal are not turned
    shapes, so the free model's shape of the picture, warped to the cut-out, carries them; a
    turned plinth below; gold where the picture is gold; the lit stone and crystal set in"""
    w = P.side == 'w'
    P.lathe(bl.groove(fit(P, 0.0, 0.13, grow=0.004), 0.1, 0.006, 0.003),
            [(1.0, 'gold')] if w else [(0.015, 'gold'), (0.09, 'body'), (0.105, 'gold'), (1.0, 'body')])
    sculpt(P, 0.105, glow_mat='light' if w else 'core', soft=20, trim=True)


def bishop_fig(P):
    w = P.side == 'w'
    P.lathe(bl.groove(fit(P, 0.0, 0.13, grow=0.004), 0.1, 0.006, 0.003),
            [(1.0, 'gold')] if w else [(0.015, 'gold'), (0.09, 'body'), (0.105, 'gold'), (1.0, 'body')])
    sculpt(P, 0.105, glow_mat='light' if w else 'core', soft=20, trim=True)


if not os.environ.get('TURNED_QB'):      # TRELLIS's carved blades and petals beat the lathe's
    MODELS.update({'q': queen_fig, 'b': bishop_fig})
