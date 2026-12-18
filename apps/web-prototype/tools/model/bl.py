"""Blender modelling kit: chess pieces built as real geometry in Blender and checked against their
reference picture (the owner, 2026-12-11: "All models are not close to the references. Can you use
blender to match exactly").

Why: fields on a grid (turn.py) and the free model (TripoSG) both soften a machined piece, and
colours painted on from a picture smear (gold patches over marble, the live Royal Navy). Here a
piece is made the way a 3D artist makes it: every part its own mesh in its own material, turned
bodies spun from the picture's outline, gold bands, faceted gems in their settings, crown points,
the picture's gold lines and emblems traced into raised wire and relief. Runs in Blender's Python
in the cloud (/opt/bv/bin/python, bpy 5.3); nothing on anyone's own computer.

The check (bl.check; the command below): every piece rendered in Blender from the picture's own
camera (looking down TILT degrees) beside its cut-out, the two outlines laid over each other (red:
the model only, blue: the picture only) and their IoU. A piece is done at IoU >= 0.985 with every
detail of the picture in place.

    /opt/bv/bin/python tools/model/bl.py SETMODULE OUT.jpg [types] [sides]    (from apps/web-prototype)
    /opt/bv/bin/python tools/model/bl.py ruler CUTOUT.png OUT.png [tilt]      (heights to read parts off)

Units are heights: 0 the foot, 1 the top of the piece, radii and depths in heights too. Blender Z
is up, the picture's front faces -Y (the camera looks along +Y), the picture's x is +X, and phi
(radians) runs round the axis from the front toward +X.

A set module (sets/<set>_bl.py):

    import bl
    PICS = 'tools/model/pics/navy-ref'      # <side>-<type>.png and -mask.png, cut from the picture
    TILT = 4.0                              # how far the picture's camera looks down, in degrees
                                            # (or a dict by side and side+type: {'w': 12, 'bp': 10},
                                            # where pieces stand at different depths in the picture)
    MATS = {'w': {'marble': bl.mat((222, 228, 234), 0.1, coat=0.6), 'gold': bl.GOLD,
                  'ruby': bl.gem((40, 30, 200))}, 'b': {...}}       # colours BGR, as cv2 reads
    def queen(P):                           # P: a bl.Piece (its picture, materials and parts)
        P.lathe(P.fit(0.0, 0.875), [(0.045, 'gold'), (0.225, 'marble'), (0.25, 'gold'), ...])
        P.gem(0.15, 0.0, 0.05, 0.075, 'ruby', bezel='gold')
        P.wire(P.lines('gold', (0.27, 0.6)), 'gold', repeat=4)
    MODELS = {'q': queen}

See README.md, section 7 "Blender pieces", for the method, the parts and the checks."""
import importlib
import math
import os
import sys

import cv2
import numpy as np

M = os.path.dirname(os.path.abspath(__file__))
if M not in sys.path:
    sys.path.insert(0, M)

import bpy  # noqa: E402
import bmesh  # noqa: E402,F401
from mathutils import Matrix, Vector  # noqa: E402,F401

SEGS = 128          # round parts: segments round the axis
FILLET = 0.0025     # the round on a made part's edges (heights): edges catch the light, as polished ones do


# ---------------------------------------------------------------------------- materials
def mat(colour, rough=0.3, metal=0.0, coat=0.0, glass=0.0, ior=1.5, glow=0.0, veins=None, wear=1.0):
    """a material: colour BGR 0..255 (as cv2 reads a picture), roughness, metalness, clear coat (a
    lacquer or glaze over it, 0..1), glass (how much light goes through: gems, crystal), its index
    of refraction, glow (how much it shines by itself), veins ({colour, scale, width, ...} as
    turn.marble takes them) and wear (polish cloud and fine scratches, none on gems)."""
    return {'colour': tuple(float(c) for c in colour), 'rough': float(rough), 'metal': float(metal),
            'coat': float(coat), 'glass': float(glass), 'ior': float(ior), 'glow': float(glow),
            'veins': veins, 'wear': float(wear)}


GOLD = mat((106, 196, 240), 0.22, 1.0)          # the game's gold leaf


def gem(colour, ior=1.77):
    """a cut gem's material (ruby 1.77, sapphire 1.77, emerald 1.58, diamond 2.42)"""
    return mat(colour, 0.0, glass=1.0, ior=ior, wear=0.0)


def _lin(bgr):
    c = np.array(bgr[::-1], float) / 255.0
    return tuple(float(x) for x in np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4))


def material(name, spec):
    """the Blender material for a spec (made once per name)"""
    m = bpy.data.materials.get(name)
    if m is not None:
        return m
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    base = (*_lin(spec['colour']), 1.0)
    b.inputs['Base Color'].default_value = base
    b.inputs['Metallic'].default_value = spec['metal']
    b.inputs['Roughness'].default_value = spec['rough']
    if spec['coat']:
        b.inputs['Coat Weight'].default_value = spec['coat']
        b.inputs['Coat Roughness'].default_value = 0.04
    if spec['glass']:
        b.inputs['Transmission Weight'].default_value = spec['glass']
        b.inputs['IOR'].default_value = spec['ior']
    if spec['glow']:
        b.inputs['Emission Color'].default_value = base
        b.inputs['Emission Strength'].default_value = 4.0 * spec['glow']
    v = spec.get('veins')
    if v:
        # veins for the check render: cracks between cells (Voronoi edges) bent by noise, as
        # turn.marble paints them into the game's atlas
        N = nt.nodes
        tc = N.new('ShaderNodeTexCoord')
        noise = N.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 2.0 / v.get('scale', 0.3)
        noise.inputs['Detail'].default_value = 4.0
        mix = N.new('ShaderNodeVectorMath')
        mix.operation = 'MULTIPLY_ADD'
        mix.inputs[1].default_value = (v.get('warp', 0.3),) * 3
        vor = N.new('ShaderNodeTexVoronoi')
        vor.feature = 'DISTANCE_TO_EDGE'
        vor.inputs['Scale'].default_value = 1.0 / v.get('scale', 0.3)
        ramp = N.new('ShaderNodeMapRange')
        ramp.inputs['From Min'].default_value = 0.0
        ramp.inputs['From Max'].default_value = v.get('width', 0.02) / v.get('scale', 0.3) * 2.0
        ramp.inputs['To Min'].default_value = v.get('amount', 0.8)
        ramp.inputs['To Max'].default_value = 0.0
        mixc = N.new('ShaderNodeMix')
        mixc.data_type = 'RGBA'
        mixc.inputs['A'].default_value = base
        mixc.inputs['B'].default_value = (*_lin(v['colour']), 1.0)
        L = nt.links
        L.new(tc.outputs['Object'], noise.inputs['Vector'])
        L.new(noise.outputs['Color'], mix.inputs[0])
        L.new(tc.outputs['Object'], mix.inputs[2])
        L.new(mix.outputs[0], vor.inputs['Vector'])
        L.new(vor.outputs['Distance'], ramp.inputs['Value'])
        L.new(ramp.outputs['Result'], mixc.inputs['Factor'])
        L.new(mixc.outputs['Result'], b.inputs['Base Color'])
    return m


# ---------------------------------------------------------------------------- meshes
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make(name, verts, faces, mats=(), mat_ids=None, smooth=True, sharp=None, outward=True):
    """a mesh object from vertices (n x 3) and faces (lists of vertex indices)"""
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.asarray(verts, float).tolist(), [], [list(map(int, f)) for f in faces])
    me.validate(clean_customdata=False)
    if outward:
        # faces wound outward, as booleans and the game's lighting need
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
    me.update()
    for m in mats:
        me.materials.append(m)
    if mat_ids is not None and len(me.polygons):
        me.polygons.foreach_set('material_index', np.asarray(mat_ids, np.int32)[:len(me.polygons)])
    if smooth:
        me.shade_smooth()
        if sharp:
            me.set_sharp_from_angle(angle=math.radians(sharp))
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob


def evaluated(ob):
    """an object's mesh with its modifiers applied, as a new plain object in its place"""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    out = bpy.data.objects.new(ob.name, me)
    out.matrix_world = ob.matrix_world
    bpy.context.collection.objects.link(out)
    bpy.data.objects.remove(ob, do_unlink=True)
    return out


def scallop_f(phi, scallop):
    """the radius share at angle phi of a body of n convex leaves (seams at phase + k 2pi/n
    sunk by `depth`): (n, depth, phase)"""
    n, depth, phase = scallop
    return 1.0 - depth * (1.0 - np.sqrt(np.abs(np.sin(n * (np.asarray(phi) - phase) / 2.0))))


def spin(prof, segs=SEGS, phase=0.0, close=(True, True), scallop=None):
    """a profile [(h, r)] (bottom to top) turned round the axis: vertices, faces and each face's
    profile segment. Points on the axis (r ~ 0) become one vertex; open ends are closed flat.
    scallop: (n, depth, phase) leaves round it, the seams sunk (scallop_f)."""
    prof = [(float(h), max(float(r), 0.0)) for h, r in prof]
    ph = phase + np.arange(segs) * 2 * np.pi / segs
    s, c = np.sin(ph), -np.cos(ph)
    if scallop:
        k = scallop_f(ph, scallop)
        s, c = s * k, c * k
    V, rings = [], []
    for h, r in prof:
        if r < 1e-5:
            rings.append([len(V)])
            V.append((0.0, 0.0, h))
        else:
            rings.append(list(range(len(V), len(V) + segs)))
            V.extend(zip(r * s, r * c, np.full(segs, h)))
    F, seg = [], []
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]
        if len(a) == 1 and len(b) == 1:
            continue
        for j in range(segs):
            k = (j + 1) % segs
            if len(a) == 1:
                F.append((a[0], b[k], b[j]))
            elif len(b) == 1:
                F.append((a[j], a[k], b[0]))
            else:
                F.append((a[j], a[k], b[k], b[j]))
            seg.append(i)
    if close[0] and len(rings[0]) > 1:
        F.append(tuple(reversed(rings[0])))
        seg.append(-1)
    if close[1] and len(rings[-1]) > 1:
        F.append(tuple(rings[-1]))
        seg.append(len(prof) - 1)
    return np.array(V), F, np.array(seg)


def fillet(prof, radius=FILLET, angle=25.0, n=4):
    """a profile with each corner sharper than `angle` degrees rounded off (radius in heights)"""
    P = [np.array(p, float) for p in prof]
    out = [P[0]]
    for i in range(1, len(P) - 1):
        a, b, c = P[i - 1], P[i], P[i + 1]
        u, w = a - b, c - b
        lu, lw = np.linalg.norm(u), np.linalg.norm(w)
        if lu < 1e-9 or lw < 1e-9:
            continue
        u, w = u / lu, w / lw
        turn_ = 180 - math.degrees(math.acos(np.clip(u @ w, -1, 1)))
        if turn_ < angle or b[1] < 1e-5:
            out.append(b)
            continue
        d = min(radius / math.tan(math.radians(180 - turn_) / 2), 0.45 * lu, 0.45 * lw)
        p0, p1 = b + u * d, b + w * d
        for t in np.linspace(0, 1, n + 2):
            # a quadratic Bezier through the corner: close to an arc for these small rounds
            out.append((1 - t) ** 2 * p0 + 2 * (1 - t) * t * b + t ** 2 * p1)
    out.append(P[-1])
    return [(float(h), float(r)) for h, r in out]


def smooth(prof, tol):
    """a profile through a smoothing spline that stays within about tol (heights) of it: the
    pixel steps of a traced outline gone (a polished body shows each as a ring of glints), its
    real steps kept"""
    from scipy.interpolate import UnivariateSpline
    h = np.array([p[0] for p in prof])
    r = np.array([p[1] for p in prof])
    if len(h) < 8 or np.any(np.diff(h) <= 0):
        return prof
    sp = UnivariateSpline(h, r, k=3, s=len(h) * tol ** 2)
    return [(float(a), float(max(b, 0.0))) for a, b in zip(h, sp(h))]


def groove(prof, h, width, depth):
    """a profile with a V notch cut round it at height h (a line between two gold discs)"""
    out = []
    for a, r in prof:
        d = abs(a - h)
        out.append((a, r - depth * max(0.0, 1 - d / (width / 2)) if d < width / 2 else r))
    return out


def split(prof, hs):
    """a profile with a point added at each height in hs (where a material changes)"""
    out = [prof[0]]
    for (h0, r0), (h1, r1) in zip(prof, prof[1:]):
        for h in sorted(hs):
            if min(h0, h1) + 1e-7 < h < max(h0, h1) - 1e-7:
                t = (h - h0) / (h1 - h0)
                out.append((h, r0 + t * (r1 - r0)))
        out.append((h1, r1))
    return out


_RCACHE = {}


def radius(prof, h):
    """the radius of a profile at height h (its outermost where a step stands at h)"""
    key = id(prof)
    a = _RCACHE.get(key)
    if a is None or a[0] is not prof:
        hs = np.array([p[0] for p in prof], float)
        rs = np.array([p[1] for p in prof], float)
        if np.all(np.diff(hs) >= 0):
            # at a flat step (two points at one height) keep the wider
            u, inv = np.unique(hs, return_inverse=True)
            rmax = np.zeros(len(u))
            np.maximum.at(rmax, inv, rs)
            a = (prof, u, rmax)
        else:
            a = (prof, None, None)
        _RCACHE[key] = a
    if a[1] is not None:
        return float(np.interp(h, a[1], a[2]))
    best = 0.0
    for (h0, r0), (h1, r1) in zip(prof, prof[1:]):
        if min(h0, h1) - 1e-9 <= h <= max(h0, h1) + 1e-9:
            t = 0.0 if abs(h1 - h0) < 1e-12 else (h - h0) / (h1 - h0)
            best = max(best, r0 + t * (r1 - r0))
    return best


radius_ = radius


def slope(prof, h, dh=0.004):
    """d radius / d height of a profile at h"""
    return (radius(prof, h + dh) - radius(prof, h - dh)) / (2 * dh)


# ---------------------------------------------------------------------------- the picture
def _axis(mask, top, bot, whole=False):
    """a cut-out's axis column: the middle of its foot rows (the lowest eighth), as a median; whole:
    of all its rows from 5 to 95 % of its height (a turned piece, every row centred alike)"""
    rows = range(top + int((bot - top) * 0.05), bot - int((bot - top) * 0.05)) if whole else \
        range(bot - int((bot - top) * 0.12), bot - 1)
    cs = [(np.nonzero(mask[r])[0].min() + np.nonzero(mask[r])[0].max()) / 2 for r in rows if mask[r].any()]
    return float(np.median(cs))


class Pic:
    """a piece's cut-out from the reference picture: crop (BGR), mask, its rows top..bot, the axis
    column, and the camera's tilt. Heights (0 foot, 1 top) map to rows through the tilted view:
    a point at height h, depth y (toward the camera negative) shows at screen height
    h cos(tilt) + y sin(tilt), the foot's front edge lowest, the top highest."""

    def __init__(self, path, tilt=0.0, detail=None, straighten=False, turned=False, eye=None):
        self.crop = cv2.imread(path)
        # eye: (distance, height) of a perspective camera in piece heights, looking level with
        # its view shifted up or down (verticals stay vertical), instead of the tilted far camera
        self.eye = tuple(eye) if eye else None
        m = cv2.imread(path[:-4] + '-mask.png', cv2.IMREAD_GRAYSCALE)
        self.mask = (m > 127).astype(np.uint8) * 255
        if straighten:
            self._straighten()
        ys, xs = np.nonzero(self.mask)
        self.top, self.bot = int(ys.min()), int(ys.max())
        self.axis = _axis(self.mask, self.top, self.bot, whole=turned)
        if turned:
            # a turned piece is the same on both sides: where the cut-out takes a bite out of one
            # side (Segment Anything loses a filigree edge against a busy background), that side
            # takes the other side's width
            self._repair()
            self.axis = _axis(self.mask, self.top, self.bot, whole=True)
        self.tilt = math.radians(tilt)
        self.hw = self._halfwidths()
        # the foot's and the top's radius (heights): the front edge of the foot shows below its
        # middle and the back edge of a flat top above it, by radius x sin(tilt). First guesses
        # from the rows by the bottom and the top; fit() sets them from the traced outline.
        H = self.bot - self.top
        self.foot = self.hw[max(self.bot - max(2, int(0.03 * H)), 0)] / H
        self.crest = self.hw[self.top:self.top + max(3, int(0.03 * H))].max() / H
        # where details are read: the cut-out itself (f = 1), or a sharper picture of the same
        # piece laid onto it, f times finer (register())
        self.f, self.dcrop, self.dmask = 1, self.crop, self.mask
        self.detail, self.dW = detail, None
        if detail:
            self.dW = self.register(detail)

    def _repair(self):
        """rows that are one solid run (no crenel or crown gap) are made even on both sides at the
        wider side's width, unless that width is a spike against its neighbours (a speck of the
        background or a neighbour stuck on)"""
        from scipy.ndimage import median_filter
        H = self.mask.shape[0]
        w = np.zeros(H)
        one = np.zeros(H, bool)
        m = cv2.morphologyEx(self.mask, cv2.MORPH_CLOSE, np.ones((1, 4), np.uint8))
        ax = int(round(self.axis))
        for r in range(self.top, self.bot + 1):
            c = np.nonzero(m[r])[0]
            if not len(c) or not m[r, ax]:
                continue
            L = R = ax
            while L > 0 and m[r, L - 1]:
                L -= 1
            while R < m.shape[1] - 1 and m[r, R + 1]:
                R += 1
            # the run through the axis holds nearly all the row (bits beyond it are the bite's crumbs)
            one[r] = (R - L + 1) >= 0.85 * len(c)
            w[r] = max(self.axis - L + 0.5, R - self.axis + 0.5)
        wm = median_filter(w, 11, mode='nearest')
        self.repaired = 0
        for r in range(self.top, self.bot + 1):
            if not one[r] or w[r] > 1.05 * wm[r]:
                continue
            x0, x1 = int(round(self.axis - w[r] + 0.5)), int(round(self.axis + w[r] - 0.5))
            if (self.mask[r, max(x0, 0):x1 + 1] == 0).any():
                self.mask[r, max(x0, 0):x1 + 1] = 255
                self.repaired += 1

    def _straighten(self):
        """a drawn design that leans (a foot's middle a few pixels off its tower's): each row's
        middle fitted with one smooth curve (rows with an arm or a held thing left out) and every
        row slid so that curve stands upright over the foot. For turned pieces, not figures."""
        ys, _ = np.nonzero(self.mask)
        top, bot = int(ys.min()), int(ys.max())
        rows, cs = [], []
        for r in range(top, bot + 1):
            c = np.nonzero(self.mask[r])[0]
            if len(c) > 3:
                rows.append(r)
                cs.append((c.min() + c.max()) / 2)
        rows, cs = np.array(rows, float), np.array(cs)
        keep = np.ones(len(rows), bool)
        for _ in range(5):
            p = np.polyfit(rows[keep], cs[keep], 2)
            res = cs - np.polyval(p, rows)
            keep = np.abs(res) < 2.5 * max(np.std(res[keep]), 0.5)
        H, W = self.mask.shape
        shift = np.polyval(p, float(bot)) - np.polyval(p, np.arange(H, dtype=float))
        mx = (np.arange(W, dtype=np.float32)[None, :] - shift[:, None].astype(np.float32))
        my = np.repeat(np.arange(H, dtype=np.float32)[:, None], W, 1)
        self.crop = cv2.remap(self.crop, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        self.mask = (cv2.remap(self.mask, mx, my, cv2.INTER_LINEAR) > 127).astype(np.uint8) * 255
        self.lean = float(shift[top])                  # pixels the top was moved

    def register(self, path, f=None):
        """a sharper picture of the same piece (a hero picture drawn from this cut-out, with its
        own -mask.png) laid onto the cut-out f times finer: scaled and placed by the two outlines,
        then fitted (an affine ECC on the softened masks). The lines, reliefs and colour classes
        are then read from it, while the outline and the IoU stay the cut-out's. Use it where the
        reference is too small to show a detail; what the reference does show must still match it."""
        d = cv2.imread(path)
        dm = (cv2.imread(os.path.splitext(path)[0] + '-mask.png', cv2.IMREAD_GRAYSCALE) > 127).astype(np.uint8) * 255
        ys, _ = np.nonzero(dm)
        Td, Bd = int(ys.min()), int(ys.max())
        Ad = _axis(dm, Td, Bd)
        f = f or max(1, int(round((Bd - Td) / max(self.bot - self.top, 1))))
        Hc, Wc = self.mask.shape[0] * f, self.mask.shape[1] * f
        s = (self.bot - self.top) * f / max(Bd - Td, 1)            # canvas pixels per detail pixel
        W = np.float32([[1 / s, 0, Ad - self.axis * f / s], [0, 1 / s, Td - self.top * f / s]])
        tmpl = cv2.GaussianBlur(cv2.resize(self.mask, (Wc, Hc), interpolation=cv2.INTER_LINEAR).astype(np.float32) / 255, (0, 0), 2 * f)
        inp = cv2.GaussianBlur(dm.astype(np.float32) / 255, (0, 0), 2 * f / s)
        try:
            _, W = cv2.findTransformECC(tmpl, inp, W, cv2.MOTION_AFFINE,
                                        (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), None, 5)
        except cv2.error:
            pass                                                  # keep the outlines' placing
        flags = cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP
        self.dcrop = cv2.warpAffine(d, W, (Wc, Hc), flags=flags, borderMode=cv2.BORDER_REPLICATE)
        self.dmask = (cv2.warpAffine(dm, W, (Wc, Hc), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP) > 127).astype(np.uint8) * 255
        self.f = f
        for k in ('_lab',):
            self.__dict__.pop(k, None)
        return W

    def _halfwidths(self):
        """each row's half width about the axis (pixels): the nearer side where the two differ a
        lot (a neighbour or a held thing on one side), else their mean"""
        out = np.zeros(self.mask.shape[0])
        for r in range(self.mask.shape[0]):
            c = np.nonzero(self.mask[r])[0]
            if len(c):
                a, b = self.axis - c.min() + 0.5, c.max() - self.axis + 0.5
                if a <= 0 or b <= 0:
                    out[r] = max(a, b, 0.0)       # only one side shows in this row
                else:
                    out[r] = (a + b) / 2 if abs(a - b) < 0.12 * max(a, b) else min(a, b)
        return out

    # screen units (heights): a point (x, h) at depth y (toward the camera negative) shows at
    # sx, sy. The far tilted camera: sx = x, sy = h cos(tilt) + y sin(tilt). The near camera
    # (eye = (D, e)): sx = x k, sy = e + (h - e) k with k = D / (D + y), so the side contour
    # (y = 0) reads true heights and widths, and nearer things show bigger and further from the
    # eye's height: the front of a foot below the eye lower, the front of a crown above it higher.
    def scale(self, y):
        """how much bigger a thing at depth y shows than one on the axis's plane"""
        if self.eye:
            return self.eye[0] / (self.eye[0] + np.asarray(y, float))
        return np.ones_like(np.asarray(y, float))

    def sy(self, h, y=0.0):
        if self.eye:
            e = self.eye[1]
            return e + (np.asarray(h, float) - e) * self.scale(y)
        return np.asarray(h, float) * math.cos(self.tilt) + np.asarray(y, float) * math.sin(self.tilt)

    def ends(self):
        """the screen heights of the lowest and highest points: the foot's front edge (back edge
        for an eye below it) and the top's back edge (front edge for an eye below the top)"""
        lo = min(float(self.sy(0.0, -self.foot)), float(self.sy(0.0, self.foot)))
        hi = max(float(self.sy(1.0, -self.crest)), float(self.sy(1.0, self.crest)))
        return lo, hi

    def span(self):
        """screen extent of the piece (heights)"""
        lo, hi = self.ends()
        return hi - lo

    def px(self):
        """pixels per height"""
        return (self.bot - self.top) / self.span()

    def row(self, h, y=0.0):
        """the picture row of a point at height h and depth y"""
        r = self.bot - (self.sy(h, y) - self.ends()[0]) * self.px()
        return float(r) if np.ndim(r) == 0 else r

    def col(self, x, y=0.0):
        c = self.axis + np.asarray(x, float) * self.scale(y) * self.px()
        return float(c) if np.ndim(c) == 0 else c

    def at(self, row, col, y=0.0):
        """picture pixel -> (x, h) of a point at depth y"""
        k = self.px()
        sx = (col - self.axis) / k
        sy = (self.bot - row) / k + self.ends()[0]
        if self.eye:
            e, s_ = self.eye[1], self.scale(y)
            return sx / s_, e + (sy - e) / s_
        return sx, (sy - y * math.sin(self.tilt)) / math.cos(self.tilt)

    def front(self, h):
        """the true height of a band edge read off the ruler at the front middle of a part: the
        camera shows the front of a part off its side contour (the tilted camera lower by radius
        x tan(tilt); the near one further from the eye's height). Piece.seen() does the same
        exactly for a part already made."""
        if self.eye:
            e = self.eye[1]
            return float(e + (h - e) * float(self.scale(-self.width(h))) ** -1)
        return float(h + self.width(h) * math.tan(self.tilt))

    def smooth_hw(self):
        """the rows' half widths (pixels) with the pixel steps smoothed out (a median, then a
        Gaussian of about a row)"""
        if not hasattr(self, '_hws'):
            from scipy.ndimage import gaussian_filter1d, median_filter
            self._hws = gaussian_filter1d(median_filter(self.hw, 3, mode='nearest'), 0.8, mode='nearest')
        return self._hws

    def width(self, h, core=False):
        """the outline's half width (heights) at the side contour of height h. core: only the run
        of the cut-out through the axis (a finial between crown points, a neck inside its arms)"""
        r = np.asarray(self.row(h), float)
        hw = self.core_hw() if core else self.smooth_hw()
        return np.interp(r, np.arange(len(hw)), hw) / self.px()

    def core_hw(self):
        if not hasattr(self, '_core'):
            from scipy.ndimage import gaussian_filter1d
            out = np.zeros(self.mask.shape[0])
            a = int(round(self.axis))
            for r in range(self.mask.shape[0]):
                row = self.mask[r] > 0
                if not row[a]:
                    continue
                L = a
                while L > 0 and row[L - 1]:
                    L -= 1
                R = a
                while R < len(row) - 1 and row[R + 1]:
                    R += 1
                out[r] = min(self.axis - L + 0.5, R - self.axis + 0.5)
            self._core = gaussian_filter1d(out, 0.8, mode='nearest')
        return self._core

    def trace(self, h0, h1, step=0.0015, core=False):
        """the outline as a profile [(h, r)] between h0 and h1, read at each height's side contour"""
        hs = np.arange(h0, h1 + 1e-9, step)
        return [(float(h), float(max(r, 0.0))) for h, r in zip(hs, self.width(hs, core))]

    # colours (read from the detail picture when there is one: f times the cut-out's pixels)
    def lab(self):
        if not hasattr(self, '_lab'):
            self._lab = cv2.cvtColor(self.dcrop, cv2.COLOR_BGR2LAB).astype(np.float32)
        return self._lab

    def box(self, h0, h1, x0, x1, y=0.0):
        """the detail picture's rows and columns (slices) of a box in heights (x across)"""
        f = self.f
        r0, r1 = int(self.row(h1, y) * f), int(math.ceil(self.row(h0, y) * f))
        c0, c1 = int(self.col(x0) * f), int(math.ceil(self.col(x1) * f))
        return slice(max(r0, 0), max(r1 + 1, 0)), slice(max(c0, 0), max(c1 + 1, 0))

    def salient(self, margin=12.0, win=0.05, hue=(35.0, 95.0), min_c=28.0):
        """thin raised details that stand out from the part around them: pixels whose chroma rises
        `margin` above the median chroma within `win` heights around them (and whose hue angle in
        Lab lies in `hue`, gold's by default, and chroma is at least min_c). Where the colour
        classes fail: warm-shaded ivory reads as gold in its shadows, but a gold fleur, border or
        scroll is still more saturated than the ivory right round it. A 0/1 mask on the detail
        picture's pixels, for relief(mask=...) and lines(mask=...)."""
        L = self.lab()
        a, b = L[..., 1] - 128.0, L[..., 2] - 128.0
        C = np.hypot(a, b)
        k = max(3, int(win * self.px() * self.f) | 1)
        bg = cv2.medianBlur(np.clip(C, 0, 255).astype(np.uint8), min(k, 255)).astype(np.float32)
        m = (C - bg > margin) & (C >= min_c)
        if hue:
            hh = np.degrees(np.arctan2(b, a))
            m &= (hh >= hue[0]) & (hh <= hue[1])
        m &= self.dmask > 0
        return m.astype(np.uint8)

    def emblem(self, box, mirror=False, smooth=1.0, scale=2.0, holes=3):
        """one raised shape of the picture (a fleur-de-lis, a crest, scrolls) as a solid 0/1 mask on
        the detail picture's pixels: inside box (h0, h1, x0, x1, heights), the pixels more
        saturated than an Otsu threshold of the box's chroma (gold or enamel against marble or
        lacquer), holes under `holes` cut-out pixels filled, the outline softened by `smooth`
        cut-out pixels. mirror:
        the shape is symmetric about its own middle column, so each side fills the other's
        highlights (a polished emblem's brightest spots are nearly white and fall out)."""
        L = self.lab()
        C = np.hypot(L[..., 1] - 128.0, L[..., 2] - 128.0)
        sl = self.box(*box)
        c8 = np.clip(C[sl] * scale, 0, 255).astype(np.uint8)
        _, m = cv2.threshold(c8, 0, 1, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        m &= (self.dmask[sl] > 0).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((self.f + 1, self.f + 1), np.uint8))
        if mirror and m.any():
            # the mirror line where the shape and its mirror image agree best
            c0 = np.average(np.arange(m.shape[1]), weights=m.sum(0))
            best = None
            for mid in np.arange(c0 - 0.12 * m.shape[1], c0 + 0.12 * m.shape[1], 0.5):
                M_ = np.float32([[-1, 0, 2 * mid], [0, 1, 0]])
                mm = cv2.warpAffine(m, M_, (m.shape[1], m.shape[0]), flags=cv2.INTER_NEAREST)
                sc = (m & mm).sum() / max((m | mm).sum(), 1)
                if best is None or sc > best[0]:
                    best = (sc, mm)
            m = m | best[1]
        n, lab, st, _ = cv2.connectedComponentsWithStats(1 - m, connectivity=4)
        for i in range(1, n):
            x_, y_, w_, h_, a_ = st[i]
            if a_ < holes * self.f * self.f and x_ > 0 and y_ > 0 and x_ + w_ < m.shape[1] and y_ + h_ < m.shape[0]:
                m[lab == i] = 1
        if smooth:
            m = (cv2.GaussianBlur(m.astype(np.float32), (0, 0), smooth * self.f) > 0.5).astype(np.uint8)
        out = np.zeros(self.dmask.shape, np.uint8)
        out[sl] = m
        return out

    def classes(self, palette, light=0.25):
        """each pixel's nearest palette colour ({name: BGR as it shows in the picture}), judged
        mostly by hue and chroma (a and b in Lab) so a highlight or a shadow of gold stays gold;
        -1 outside the cut-out. On the detail picture's pixels (f x the cut-out's)."""
        L = self.lab()
        names = list(palette)
        ds = []
        for n in names:
            samples = palette[n] if isinstance(palette[n][0], (tuple, list)) else [palette[n]]
            P = cv2.cvtColor(np.array([samples], np.uint8), cv2.COLOR_BGR2LAB)[0].astype(np.float32)
            ds.append(np.min(np.stack([((L[..., 1:] - p[1:]) ** 2).sum(-1) + light * (L[..., 0] - p[0]) ** 2 for p in P], -1), -1))
        out = np.argmin(np.stack(ds, -1), -1).astype(np.int32)
        out[self.dmask == 0] = -1
        return names, out


# ---------------------------------------------------------------------------- a piece
# a fleur-de-lis outline, right half, x in half widths, y in 0..1.32 (Piece.fleur)
FLEUR = [(0.0, 1.32), (0.09, 1.2), (0.17, 1.02), (0.19, 0.86), (0.15, 0.72), (0.1, 0.62), (0.22, 0.6),
          (0.36, 0.7), (0.56, 0.84), (0.78, 0.9), (0.95, 0.82), (1.0, 0.66), (0.93, 0.52), (0.8, 0.47), (0.72, 0.54),
          (0.78, 0.62), (0.7, 0.66), (0.55, 0.6), (0.42, 0.5), (0.42, 0.45), (0.46, 0.45), (0.46, 0.35), (0.14, 0.35),
          (0.24, 0.22), (0.38, 0.1), (0.3, 0.0), (0.14, 0.05), (0.05, 0.16), (0.0, 0.2)]


class Piece:
    """one piece being built: its picture, its side's materials and the parts made so far"""

    def __init__(self, pic, mats, side, t, segs=SEGS):
        self.pic, self.mats, self.side, self.t, self.segs = pic, mats, side, t, segs
        self.parts = []
        self.bodies = {}            # name -> profile, sides, phase of each turned part (to place things on it)
        self.objs = {}              # name -> its object
        self._m = {}
        self._spots, self._bvh = {}, {}
        self.tripo_path = None      # Tripo's model of this piece (main() sets it from the module's TRIPO)

    def m(self, name):
        if name not in self._m:
            self._m[name] = material(f'{self.side}.{name}', self.mats[name])
        return self._m[name]

    # ------------------------------------------------------------ outlines
    def trace(self, h0, h1, step=0.0015, core=False):
        return self.pic.trace(h0, h1, step, core)

    def fit(self, h0, h1, iters=8, rate=0.8, keep=(), core=False, step=0.0015, tol=0.3):
        """the outline between h0 and h1 traced, then corrected until a turned body seen from the
        picture's tilted camera has the picture's outline (the tilt shows the tops of discs and the
        front of the foot, which a plain trace takes for width). keep: height ranges left as
        traced; core: trace only the run through the axis; tol: the smoothing allowed (pixels:
        raise it to 1-2 for a soft drawn design whose outline wobbles, or a polished body shows rings)."""
        from scipy.ndimage import gaussian_filter1d
        prof = self.trace(h0, h1, step, core)
        for _ in range(2):
            if h0 <= 0.0:
                self.pic.foot = prof[0][1]
            if h1 >= 1.0 - 1e-6:
                self.pic.crest = prof[-1][1]
            if h0 <= 0.0 or h1 >= 1.0 - 1e-6:
                prof = self.trace(h0, h1, step, core)
        hs = np.array([h for h, _ in prof])
        rs = np.array([r for _, r in prof])
        want = np.array([r for _, r in prof])
        sig = 0.6 / self.pic.px() / step          # about half a row, in profile points
        for _ in range(iters):
            w = silhouette(list(zip(hs, rs)), self.pic, lo=h0, hi=h1)
            rows = self.pic.row(hs)
            have = np.interp(rows, np.arange(len(w)) / 4.0, w)
            fix = gaussian_filter1d(rate * (want - have), sig, mode='nearest')
            for a, b in keep:
                fix[(hs >= a) & (hs <= b)] = 0
            rs = np.maximum(rs + fix, 0.0)
        return smooth(list(zip(hs, rs)), tol / self.pic.px())

    # ------------------------------------------------------------ parts
    def add(self, ob):
        self.parts.append(ob)
        return ob

    def lathe(self, prof, spans, name='body', segs=None, sides=0, phase=0.0, round_=0.0, close=(True, True), scallop=None):
        """a turned part from a profile; spans [(up to height, material)] bottom to top give each
        stretch its material (the last one runs to the top). sides > 0: a faceted (flat-sided)
        part with that many faces, phase turning it (0: a corner to the front... see phase).
        scallop: (n, depth, phase): n convex leaves round it, their seams sunk by depth (a share
        of the radius); the profile is widened so its outline still matches the picture's."""
        if round_:
            prof = fillet(prof, round_)
        tops = [h for h, _ in spans[:-1]]
        prof = split(prof, tops)
        if scallop:
            a = np.linspace(0, np.pi, 2001)
            k = float(np.max(scallop_f(a, scallop) * np.sin(a)))
            prof = [(h, r / k) for h, r in prof]
        n = sides or segs or self.segs
        if scallop and not sides:
            n = max(n, 32 * scallop[0])
        ph = phase if sides else 0.0
        V, F, seg = spin(prof, n, ph, close, scallop)
        names = [s for _, s in spans]
        mats = [self.m(s) for s in dict.fromkeys(names)]
        idx = {s: i for i, s in enumerate(dict.fromkeys(names))}

        def which(h):
            for top, s in spans:
                if h <= top + 1e-9:
                    return idx[s]
            return idx[spans[-1][1]]
        hm = []
        for i in seg:
            if i < 0:
                hm.append(which(prof[0][0]))
            elif i >= len(prof) - 1:
                hm.append(which(prof[-1][0] - 1e-6))
            else:
                hm.append(which((prof[i][0] + prof[i + 1][0]) / 2 - 1e-9))
        ob = make(name, V, F, mats, hm, smooth=True, sharp=(30 if sides else 50))
        self.bodies[name] = {'prof': prof, 'sides': sides, 'phase': ph, 'scallop': scallop}
        self.objs[name] = ob
        return self.add(ob)

    def r(self, h, body='body'):
        return radius(self.bodies[body]['prof'], h)

    def frame(self, h, phi, body='body', out=0.0):
        """a point on a turned (or faceted) part's surface at height h, angle phi, pushed out by
        `out` along its normal; with the surface's normal N, the tangent T round the axis and the
        one up it U"""
        b = self.bodies[body]
        prof, sides, phase = b['prof'], b['sides'], b['phase']
        R, k = radius(prof, h), slope(prof, h)
        if sides:
            step = 2 * math.pi / sides
            fc = phase + step / 2 + round((phi - phase - step / 2) / step) * step   # the face's middle
            c = math.cos(step / 2)
            a, ka = R * c, k * c
            r = a / max(math.cos(phi - fc), 1e-3)
            L = math.hypot(1.0, ka)
            nr, nz = 1.0 / L, -ka / L
            N = Vector((nr * math.sin(fc), -nr * math.cos(fc), nz))
            T = Vector((math.cos(fc), math.sin(fc), 0.0))
        else:
            r = R * (float(scallop_f(phi, b['scallop'])) if b.get('scallop') else 1.0)
            L = math.hypot(1.0, k)
            nr, nz = 1.0 / L, -k / L
            N = Vector((nr * math.sin(phi), -nr * math.cos(phi), nz))
            T = Vector((math.cos(phi), math.sin(phi), 0.0))
        U = N.cross(T).normalized()
        if U.z < 0:
            U = -U
        P = Vector((r * math.sin(phi), -r * math.cos(phi), h)) + N * out
        return P, N, T, U

    def on_front(self, x, h, body='body'):
        """the angle phi at which the front view's point (x across, h up) lies on a part"""
        lo, hi = -math.pi / 2, math.pi / 2
        for _ in range(26):
            mid = (lo + hi) / 2
            if self.frame(h, mid, body)[0].x < x:
                lo = mid
            else:
                hi = mid
        return (lo + hi) / 2

    def seen(self, h, x=0.0, body='body'):
        """the true height of a point on the front of a part that the picture shows at height h
        (as the ruler reads it, which is drawn for the side contour) and x across: the tilted
        camera shows the front of a part lower than its middle by radius x sin(tilt)"""
        return self.place(self.pic.col(x), self.pic.row(h), body)[1]

    def place(self, col, row, body='body'):
        """a picture pixel on the front of a part: (x, h, phi) with the camera's tilt allowed for"""
        x, h = self.pic.at(row, col)
        phi = 0.0
        for _ in range(3):
            phi = self.on_front(x, h, body)
            y = self.frame(h, phi, body)[0].y
            x, h = self.pic.at(row, col, y)
        return x, h, self.on_front(x, h, body)

    def ring(self, h, thick, body='body', mat='gold', out=0.0, shape='round', segs=None, r=None):
        """a band round a turned part at height h: 'round' a half-round bead (a torus), 'flat' a
        strap with rounded edges. thick: its height; out: how far it stands proud"""
        R = (r if r is not None else self.r(h, body))
        a = thick / 2
        if shape == 'round':
            th = np.linspace(-math.pi / 2, math.pi / 2, 13)
            prof = [(h + a * math.sin(t), R - 0.6 * a + (out + 0.6 * a) * math.cos(t)) for t in th]
            prof = [(h - a, R - 0.6 * a)] + prof + [(h + a, R - 0.6 * a)]
        else:
            prof = fillet([(h - a, R - 0.004), (h - a, R + out), (h + a, R + out), (h + a, R - 0.004)], min(a * 0.45, FILLET * 1.5))
        V, F, _ = spin(prof, segs or self.segs, 0.0, (True, True))
        return self.add(make('ring', V, F, [self.m(mat)]))

    def gem(self, h, phi, half_w, half_h, mat, cut='rhombus', body='body', bezel='gold', rim=0.18, rise=0.35, tilt=0.0,
            upright=0.0, out=0.0):
        """a faceted gem set on a turned part at height h, angle phi: 'rhombus' (a diamond on its
        point, as Royal Navy's), 'kite', 'oval' or 'round'. half_w, half_h: its half size (heights);
        bezel: the metal setting round it (None for none); rise: the crown's height against its width;
        upright: turned toward facing straight out (0..1); out: set that far proud of the surface."""
        P, N, T, U = self.frame(h, phi, body)
        if upright:
            # turned toward level (0: lying on the surface, 1: facing straight out): a stone the
            # picture shows face on where the surface itself slopes
            Nh = Vector((N.x, N.y, 0.0)).normalized()
            N = (N * (1 - upright) + Nh * upright).normalized()
            U = N.cross(T).normalized()
            if U.z < 0:
                U = -U
        if tilt:
            U = (U * math.cos(tilt) + N * math.sin(tilt)).normalized()
            N = T.cross(U).normalized()
        P = P + N * out                     # standing proud (a stone set upright on a bulging part)
        self._gem(P, N, T, U, half_w, half_h, mat, cut, bezel, rim, rise)
        return P

    def crown(self, h0, h1, r0, r1, n, mat, rim='gold', shape='flame', width=None, thick=0.012,
              phase=0.0, flare=1.6, curl=0.0, gem=None, gem_size=(0.5, 0.45), only=None, wire=0.0045):
        """crown points standing round the axis from height h0 (radius r0) to their tips at h1,
        leaning out to radius r1 (the lean grows as height ** flare, curl more at the tip). n
        points, the first at phi = phase; width: each point's width at its foot (radians, all
        round by default); shape 'flame' (curved sides to a point), 'rhombus' (a diamond on its
        point), 'arch' (round top) or a function v -> half width share; rim: a wire of that
        material round each outline; gem: a material for a stone set in each point (gem_size:
        its half width and half height as shares of the point's); only: the indices to make."""
        width = width or 2 * math.pi / n
        if callable(shape):
            f = shape
        elif shape == 'rhombus':
            def f(v):
                return 1.0 - abs(2 * v - 1) if v > 0.02 else 0.94
        elif shape == 'arch':
            def f(v):
                return math.sqrt(max(0.0, 1 - max(0.0, (v - 0.55) / 0.45) ** 2))
        else:
            def f(v):
                # a flame: full at the foot, the sides swelling out a little, then sweeping in to
                # a sharp tip
                return max(0.0, (1 - v ** 1.6)) * (1 + 0.25 * math.sin(math.pi * v))
        nv, ns = 28, 14

        def surf(k, v, s, depth):
            phi = phase + k * 2 * math.pi / n + s * width / 2 * f(v)
            h = h0 + v * (h1 - h0)
            R = r0 + (r1 - r0) * v ** flare + curl * v ** 4 - depth
            return Vector((R * math.sin(phi), -R * math.cos(phi), h))
        made = []
        for k in range(n):
            if only is not None and k not in only:
                continue
            V, F = [], []
            vs = np.linspace(0, 1, nv)
            vs[-1] = 0.995
            ss = np.linspace(-1, 1, ns)
            for depth in (0.0, thick):
                for v in vs:
                    for s in ss:
                        V.append(tuple(surf(k, v, s, depth)))
            off = nv * ns

            def at(i, j, b):
                return b * off + i * ns + j
            for i in range(nv - 1):
                for j in range(ns - 1):
                    F.append((at(i, j, 0), at(i, j + 1, 0), at(i + 1, j + 1, 0), at(i + 1, j, 0)))
                    F.append((at(i, j, 1), at(i + 1, j, 1), at(i + 1, j + 1, 1), at(i, j + 1, 1)))
            # walls round the outline
            ring = [(i, 0) for i in range(nv)] + [(nv - 1, j) for j in range(1, ns)] + \
                   [(i, ns - 1) for i in range(nv - 2, -1, -1)] + [(0, j) for j in range(ns - 2, 0, -1)]
            for a_, b_ in zip(ring, ring[1:] + ring[:1]):
                F.append((at(*a_, 0), at(*b_, 0), at(*b_, 1), at(*a_, 1)))
            made.append(self.add(make('point', V, F, [self.m(mat)])))
            if rim:
                line = [surf(k, v, -1, -wire * 0.2) for v in vs] + [surf(k, v, 1, -wire * 0.2) for v in vs[::-1]]
                if f(0.0) > 0.05:
                    line = line + [line[0]]
                self.tube(line, rim, wire)
            if gem:
                vm = 0.45
                hc = h0 + vm * (h1 - h0)
                phi = phase + k * 2 * math.pi / n
                Rm = r0 + (r1 - r0) * vm ** flare + curl * vm ** 4
                half_w = gem_size[0] * width / 2 * f(vm) * Rm
                half_h = gem_size[1] * (h1 - h0) / 2
                self.gem_at(Vector((Rm * math.sin(phi), -Rm * math.cos(phi), hc)), phi, half_w, half_h, gem,
                            lean=math.atan2(r1 - r0, h1 - h0) * 0.8)
        return made

    def crown_wall(self, h0, valley, peak, r0, r1, n, mat='body', rim='gold', phase=0.0, flare=2.0, thick=0.012,
                   gem=None, frame_r=0.0045, rim_r=0.005, gem_share=0.82, curl=0.0, radius=None, gem_rise=0.2,
                   bottom=None):
        """a crown as one wall round the axis with a zigzag top: n points (the first at phi = phase)
        rising from the valleys at height `valley` to their tips at `peak`, the wall standing from
        h0 at radius r0 and leaning out to r1 at the tips (as height ** flare; curl bends the tips
        out further). Each point is a rhombus: its upper edges are the zigzag, its lower ones
        mirror them down to 2 valley - peak; with `gem` a stone fills it in a gold frame (frame_r)
        and the wall's top edge carries a gold rim (rim_r). The wall's own material shows in the
        triangles between the rhombi's feet; bottom: their lower corners' height instead (a
        rhombus longer below than above). radius: the wall's radius as a function of height
        instead of r0, r1 and flare, e.g. the picture's own width where the points stand on the
        outline (Pic.width). (Royal Navy's queen: eight ruby rhombi.)"""
        per = 2 * math.pi / n
        K = 24

        def top(phi):
            u = ((phi - phase) / per) % 1.0
            return valley + (peak - valley) * abs(1.0 - 2.0 * u)

        def R(h):
            v = max(0.0, (h - h0) / (peak - h0))
            if radius is not None:
                return radius(h) + curl * v ** 4
            return r0 + (r1 - r0) * v ** flare + curl * v ** 4

        def at(phi, h, d=0.0):
            r = R(h) - d
            return Vector((r * math.sin(phi), -r * math.cos(phi), h))
        phis = [phase + i * per / K for i in range(n * K)]
        vs = np.linspace(0.0, 1.0, 20)
        V, F = [], []
        for d in (0.0, thick):
            for phi in phis:
                for v in vs:
                    V.append(tuple(at(phi, h0 + v * (top(phi) - h0), d)))
        nv, npf = len(vs), len(phis)

        def ix(d, i, j):
            return d * npf * nv + (i % npf) * nv + j
        for i in range(npf):
            for j in range(nv - 1):
                F.append((ix(0, i, j), ix(0, i + 1, j), ix(0, i + 1, j + 1), ix(0, i, j + 1)))
                F.append((ix(1, i, j), ix(1, i, j + 1), ix(1, i + 1, j + 1), ix(1, i + 1, j)))
            F.append((ix(0, i, nv - 1), ix(0, i + 1, nv - 1), ix(1, i + 1, nv - 1), ix(1, i, nv - 1)))
            F.append((ix(0, i, 0), ix(1, i, 0), ix(1, i + 1, 0), ix(0, i + 1, 0)))
        self.add(make('crown', V, F, [self.m(mat)], sharp=40))
        if rim:
            edge = [at(phi, top(phi), -rim_r * 0.3) for phi in phis]
            self.tube(edge + [edge[0]], rim, rim_r)
        if gem:
            bot = 2 * valley - peak if bottom is None else bottom
            for k in range(n):
                pc = phase + k * per
                corners = [(pc, peak), (pc + per / 2, valley), (pc, bot), (pc - per / 2, valley)]
                line = []
                for (pa, ha), (pb, hb) in zip(corners, corners[1:] + corners[:1]):
                    for t in np.linspace(0, 1, 10, endpoint=False):
                        line.append(at(pa + (pb - pa) * t, ha + (hb - ha) * t, -frame_r * 0.4))
                self.tube(line + [line[0]], 'gold', frame_r)
                # the stone: a faceted rhombus wrapped onto the wall (u round it, v up it, d out of
                # it), its girdle inside the frame and its table standing out `gem_rise` x its half width
                Rv = R(valley)
                up, down = (peak - valley) * gem_share, (valley - bot) * gem_share
                half_w, half_h = Rv * per / 2 * gem_share, (up + down) / 2

                def wrap(u, v, d, pc=pc):
                    h = valley + v * (up if v > 0 else down) / half_h
                    dr = (R(h + 0.002) - R(h - 0.002)) / 0.004
                    n_ = Vector((math.sin(pc + u / Rv), -math.cos(pc + u / Rv), -dr)).normalized()
                    return at(pc + u / Rv, h) + n_ * d
                self._gem(at(pc, valley), None, None, None, half_w, half_h, gem, 'rhombus', None, 0.0, gem_rise, at=wrap)
        return self.objs.setdefault('crown', self.parts[-1])

    def tube(self, pts, mat, radius, sides=10, closed=False):
        """a round wire through 3D points (a gold rim, a filigree line)"""
        P = [Vector(p) for p in pts]
        if closed and (P[0] - P[-1]).length > 1e-9:
            P.append(P[0].copy())
        # drop points too close together
        Q = [P[0]]
        for p in P[1:]:
            if (p - Q[-1]).length > radius * 0.3:
                Q.append(p)
        if len(Q) < 2:
            return None
        V, F = [], []
        n = len(Q)
        prev = None
        for i, p in enumerate(Q):
            t = (Q[min(i + 1, n - 1)] - Q[max(i - 1, 0)]).normalized()
            if prev is None:
                a = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
                prev = t.cross(a).normalized()
            u = (prev - t * prev.dot(t)).normalized()
            w = t.cross(u)
            prev = u
            for j in range(sides):
                a = 2 * math.pi * j / sides
                V.append(tuple(p + (u * math.cos(a) + w * math.sin(a)) * radius))
        for i in range(n - 1):
            for j in range(sides):
                k = (j + 1) % sides
                F.append((i * sides + j, i * sides + k, (i + 1) * sides + k, (i + 1) * sides + j))
        # round caps: a point a radius out beyond each end
        for end, i0, sgn in ((0, 0, -1), (1, n - 1, 1)):
            t = (Q[i0] - Q[i0 - sgn]).normalized() if n > 1 else Vector((0, 0, 1))
            c = len(V)
            V.append(tuple(Q[i0] + t * radius * 0.8))
            for j in range(sides):
                k = (j + 1) % sides
                a_, b_ = i0 * sides + j, i0 * sides + k
                F.append((a_, b_, c) if end else (b_, a_, c))
        return self.add(make('wire', V, F, [self.m(mat)]))

    def gem_at(self, P, phi, half_w, half_h, mat, lean=0.0, cut='kite', bezel=None):
        """a gem at a 3D point facing out from the axis at angle phi, leaning back by `lean`"""
        N = Vector((math.sin(phi), -math.cos(phi), 0.0))
        T = Vector((math.cos(phi), math.sin(phi), 0.0))
        U = Vector((0, 0, 1))
        if lean:
            U, N = (U * math.cos(lean) + N * math.sin(lean)), (N * math.cos(lean) - U * math.sin(lean))
        self._gem(P, N, T, U, half_w, half_h, mat, cut, bezel)

    def wire(self, lines, mat, radius=0.0035, body='body', repeat=2, mirror=False, proud=0.35, smooth_px=1.5, onto=None):
        """gold lines from the picture as raised round wire on a turned part: lines are polylines
        in picture pixels [(col, row)] (from lines()) or in heights [(x, h)] (given as
        heights=True by passing floats < 2). Each point is put on the part where the front view
        sees it (the camera's tilt allowed for). repeat: copies round the axis (2: the back shows
        the front's pattern); mirror: also the picture's lines mirrored across the axis. onto: any
        part(s) by name instead of a turned body (each point cast from the camera onto it)."""
        from scipy.ndimage import gaussian_filter1d
        out = []
        for line in lines:
            L = np.array(line, float)
            if onto is not None:
                if L.max() <= 2.0:                    # heights -> pixels (front, depth 0)
                    L = np.array([(self.pic.col(x), float(self.pic.row(h))) for x, h in L])
                if len(L) >= 5 and smooth_px:
                    L = np.stack([gaussian_filter1d(L[:, 0], smooth_px, mode='nearest'),
                                  gaussian_filter1d(L[:, 1], smooth_px, mode='nearest')], 1)
                for Lv in [L] + ([L * (-1, 1) + (2 * self.pic.axis, 0)] if mirror else []):
                    for k in range(repeat if repeat > 1 else 1):
                        rot = Matrix.Rotation(k * 2 * math.pi / max(repeat, 1), 3, 'Z')
                        pts = []
                        for c, r in Lv:
                            Pn, N = self.project(c, r, onto)
                            pts.append(rot @ (Pn + N * radius * (proud - 0.5) * 2))
                        if len(pts) >= 2:
                            out.append(self.tube(pts, mat, radius))
                continue
            prof = self.bodies[body]['prof']
            if L.max() > 2.0:                         # pixels -> heights
                L = np.array([self._spot(c, r, body)[:2] for c, r in L])
            if len(L) >= 5 and smooth_px:
                s = smooth_px
                L = np.stack([gaussian_filter1d(L[:, 0], s, mode='nearest'), gaussian_filter1d(L[:, 1], s, mode='nearest')], 1)
            variants = [L] + ([L * (-1, 1)] if mirror else [])
            for Lv in variants:
                for k in range(repeat):
                    pts = []
                    for x, h in Lv:
                        if radius_(prof, h) < 1e-4:
                            continue
                        phi = self.on_front(x, h, body) + k * 2 * math.pi / repeat
                        Pn, N, _, _ = self.frame(h, phi, body)
                        pts.append(Pn + N * radius * (proud - 0.5) * 2)
                    if len(pts) >= 2:
                        out.append(self.tube(pts, mat, radius))
        return out

    def meridian(self, phi, h0, h1, mat, radius=0.004, body='body', n=80, proud=0.35):
        """a wire running up a turned part from h0 to h1 at angle phi(h) (a number or a function
        of height): ribs, seams, the edges of leaves"""
        pts = []
        for h in np.linspace(h0, h1, n):
            a = phi(h) if callable(phi) else phi
            Pn, N, _, _ = self.frame(h, a, body)
            pts.append(Pn + N * radius * (proud - 0.5) * 2)
        return self.tube(pts, mat, radius)

    def lines(self, palette, cls, box, min_px=6, thin=True, exclude=(), mask=None):
        """the picture's lines of one colour class inside box (h0, h1, x0, x1 in heights; x
        across) as polylines in the cut-out's pixels [(col, row)], longest first: the class's
        pixels thinned to their middle lines and walked end to end (on the detail picture when
        the Pic has one, so a fine line stays a line)"""
        from skimage.morphology import skeletonize
        f = self.pic.f
        if mask is None:
            names, C = self.pic.classes(palette)
            m = np.isin(C, [names.index(c) for c in ([cls] if isinstance(cls, str) else cls)])
        else:
            m = np.asarray(mask) > 0
        for a, b, c, d in exclude:
            m[self.pic.box(a, b, c, d)] = False
        keep = np.zeros_like(m)
        keep[self.pic.box(*box)] = True
        m &= keep
        k = max(2, f + 1)
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((k, k), np.uint8)) > 0
        sk = skeletonize(m) if thin else m
        return [[(c / f, r / f) for c, r in line] for line in walk(sk, min_px * f)]

    def ribs(self, palette, cls, h0, h1, x0=-1.0, x1=0.0, gap=3, min_share=0.25, exclude=()):
        """the picture's near-vertical lines of one colour class between heights h0 and h1 (and x0
        to x1 across), followed row by row: each row's runs of the class (their middles) joined to
        the line they continue. Lines covering at least min_share of the rows come back as
        polylines in picture pixels [(col, row)], ready for wire() (mirror=True for the other side)."""
        f = self.pic.f
        names, C = self.pic.classes(palette)
        m = C == names.index(cls)
        for a, b, c, d in exclude:
            m[self.pic.box(a, b, c, d)] = False
        rt, rb = int(math.ceil(self.pic.row(h1) * f)), int(self.pic.row(h0) * f)
        ca, cb = int(self.pic.col(x0) * f), int(math.ceil(self.pic.col(x1) * f))
        gap *= f
        tracks = []                                   # [[(col, row), ...], last_row]
        for r in range(rt, rb + 1):
            row = m[r, max(ca, 0):cb + 1]
            runs, start = [], None
            for i, v in enumerate(np.append(row, False)):
                if v and start is None:
                    start = i
                elif not v and start is not None:
                    runs.append((start + i - 1) / 2 + max(ca, 0))
                    start = None
            used = set()
            for c in runs:
                best, bd = None, 3.0 * f
                for ti, tr in enumerate(tracks):
                    if ti in used or r - tr[1] > gap:
                        continue
                    d = abs(tr[0][-1][0] - c)
                    if d < bd:
                        best, bd = ti, d
                if best is None:
                    tracks.append([[(c, float(r))], r])
                    used.add(len(tracks) - 1)
                else:
                    tracks[best][0].append((c, float(r)))
                    tracks[best][1] = r
                    used.add(best)
        need = min_share * (rb - rt)
        return [[(c / f, r / f) for c, r in t[0]] for t in tracks if t[0][-1][1] - t[0][0][1] >= need]

    def relief(self, palette, cls, box, mat, depth=0.008, body='body', exclude=(), min_px=12, sink=0.35,
               repeat=1, mirror=False, bevel=0.35, close=2, holes=30, onto=None, mask=None, fine=1.25):
        """the picture's shapes of one colour class inside box (h0, h1, x0, x1, in heights) raised
        from a part: their outlines (holes kept) filled, `depth` thick, edges rounded, wrapped on
        the part where the front view sees them. A fleur-de-lis, a shield's border, a crest.
        body: the turned part they sit on; onto: any part(s) by name instead (a shield, a banner, a
        knight's head: each point is cast from the picture's camera onto it). repeat: copies round
        the axis; mirror: the shapes mirrored across the axis too. mask: a ready 0/1 mask on the
        detail picture's pixels instead of the colour class (from shape() or drawn)."""
        f = self.pic.f
        if mask is None:
            names, C = self.pic.classes(palette)
            m = np.isin(C, [names.index(c) for c in ([cls] if isinstance(cls, str) else cls)]).astype(np.uint8)
        else:
            m = (np.asarray(mask) > 0).astype(np.uint8)
        keep = np.zeros_like(m)
        keep[self.pic.box(*box, y=-0.3)] = 1
        m &= keep
        for a, b, c, d in exclude:
            m[self.pic.box(a, b, c, d, y=-0.3)] = 0
        if close:
            k = close * f
            m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((k, k), np.uint8))
        n, lab, st, _ = cv2.connectedComponentsWithStats(m)
        for i in range(1, n):
            if st[i, cv2.CC_STAT_AREA] < min_px * f * f:
                m[lab == i] = 0
        if holes:
            # holes smaller than `holes` pixels are highlights or shadows, not openings
            n, lab, st, _ = cv2.connectedComponentsWithStats(1 - m, connectivity=4)
            for i in range(1, n):
                x_, y_, w_, h_, a_ = st[i]
                if a_ < holes * f * f and x_ > 0 and y_ > 0 and x_ + w_ < m.shape[1] and y_ + h_ < m.shape[0]:
                    m[lab == i] = 1
        # outlines traced at four times the cut-out's pixels, softened: smooth curves, not stairs
        g = max(1, int(math.ceil(4 / f)))
        F_ = f * g                                           # traced pixels per cut-out pixel
        m4 = cv2.GaussianBlur(cv2.resize(m.astype(np.float32), None, fx=g, fy=g, interpolation=cv2.INTER_LINEAR), (0, 0), 0.4 * F_)
        m4 = (m4 > 0.5).astype(np.uint8)
        cons, _ = cv2.findContours(m4, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
        cu = bpy.data.curves.new('relief', 'CURVE')
        cu.dimensions = '2D'
        cu.fill_mode = 'BOTH'
        cu.extrude = 1.0
        cu.bevel_depth = bevel
        cu.bevel_resolution = 2
        step = max(1, int(round(F_ * 0.75)))
        for c in cons:
            c = c[:, 0, :].astype(float)
            if len(c) < 2 * F_:
                continue
            c = c[::step]
            sp = cu.splines.new('POLY')
            sp.points.add(len(c) - 1)
            for i, (x, y) in enumerate(c):
                sp.points[i].co = ((x + 0.5) / F_ - 0.5, -((y + 0.5) / F_ - 0.5), 0.0, 1.0)
            sp.use_cyclic_u = True
        cob = bpy.data.objects.new('relief', cu)
        bpy.context.collection.objects.link(cob)
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(cob.evaluated_get(dg))
        bpy.data.objects.remove(cob, do_unlink=True)
        # the filled faces cut into fine triangles (no edge longer than `fine` of the cut-out's
        # pixels across), so a shape wrapped on a curved part follows it and doesn't cut through
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        for _ in range(10):
            long_ = [e for e in bm.edges if math.hypot(*(e.verts[0].co - e.verts[1].co).xy) > fine]
            if not long_:
                break
            bmesh.ops.subdivide_edges(bm, edges=long_, cuts=1)
            bmesh.ops.triangulate(bm, faces=[f_ for f_ in bm.faces if len(f_.verts) > 3])
        bm.to_mesh(me)
        bm.free()
        V = np.array([v.co[:] for v in me.vertices])
        F = [list(p.vertices) for p in me.polygons]
        bpy.data.meshes.remove(me)
        if not len(V):
            return []
        zmin, zmax = V[:, 2].min(), V[:, 2].max()
        made = []
        for mir in ([1, -1] if mirror else [1]):
            for k in range(repeat):
                rot = Matrix.Rotation(k * 2 * math.pi / repeat, 3, 'Z')
                out = []
                for v in V:
                    col, row = v[0], -v[1]
                    if mir < 0:
                        col = 2 * self.pic.axis - col
                    t = (v[2] - zmin) / max(zmax - zmin, 1e-9)
                    if onto is not None:
                        Pn, N = self.project(col, row, onto)
                    else:
                        x, h, phi = self._spot(col, row, body)
                        Pn, N, _, _ = self.frame(h, phi, body)
                    out.append(tuple(rot @ (Pn + N * (depth * t - sink * depth))))
                FF = F if mir > 0 else [f_[::-1] for f_ in F]
                made.append(self.add(make('relief', out, FF, [self.m(mat)], sharp=50)))
        return made

    def _spot(self, col, row, body):
        """place() remembered per pixel spot (a relief's points share their spots)"""
        key = (round(col, 3), round(row, 3), body)
        if key not in self._spots:
            self._spots[key] = self.place(col, row, body)
        return self._spots[key]

    # ------------------------------------------------------------ any part, seen from the camera
    def surface(self, onto):
        """parts (a name in objs, an object, or a list of them) as one ray-cast tree with their
        smooth (split) normals, cached until the parts change"""
        from mathutils.bvhtree import BVHTree
        names = [onto] if isinstance(onto, (str, bpy.types.Object)) else list(onto)
        obs = [self.objs[n] if isinstance(n, str) else n for n in names]
        key = tuple(o.name for o in obs)
        if key in self._bvh:
            return self._bvh[key]
        dg = bpy.context.evaluated_depsgraph_get()
        V, T, NN = [], [], []
        for ob in obs:
            ev = ob.evaluated_get(dg)
            me = ev.to_mesh()
            me.calc_loop_triangles()
            M = ob.matrix_world
            Mn = M.to_3x3().inverted().transposed()
            base = len(V)
            V.extend(M @ v.co for v in me.vertices)
            for lt in me.loop_triangles:
                T.append(tuple(base + i for i in lt.vertices))
                NN.append([(Mn @ Vector(n)).normalized() for n in lt.split_normals])
            ev.to_mesh_clear()
        self._bvh[key] = (BVHTree.FromPolygons(V, T), V, T, NN)
        return self._bvh[key]

    def ray(self, col, row):
        """the picture camera's ray through a pixel: (origin in front of the piece, direction)"""
        if self.pic.eye:
            D, e = self.pic.eye
            x, h = self.pic.at(row, col, 0.0)
            return Vector((0.0, -D, e)), Vector((x, D, h - e)).normalized()
        t = self.pic.tilt
        x, h = self.pic.at(row, col, -3.0)
        return Vector((x, -3.0, h)), Vector((0.0, math.cos(t), -math.sin(t)))

    def project(self, col, row, onto):
        """a picture pixel cast from the camera onto part(s) `onto`: (point, smooth normal facing
        the camera) where the ray first meets them; a ray that misses (a shape's edge past the
        part's) takes the part's nearest point to where the ray passes it"""
        from mathutils.geometry import barycentric_transform
        bvh, V, T, NN = self.surface(onto)
        o, d = self.ray(col, row)
        loc, _, i, _ = bvh.ray_cast(o, d)
        if loc is None:
            # the ray's nearest pass to the part: try along it
            best = None
            for s in np.linspace(0.0, 6.0, 121):
                q = o + d * float(s)
                hit = bvh.find_nearest(q)
                if hit[0] is not None and (best is None or hit[3] < best[3]):
                    best = hit
            loc, _, i, _ = best
        a, b, c = (V[j] for j in T[i])
        w = barycentric_transform(loc, a, b, c, Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)))
        n = (NN[i][0] * w[0] + NN[i][1] * w[1] + NN[i][2] * w[2]).normalized()
        if n.dot(d) > 0:
            n = -n
        return loc, n

    def pilaster(self, phi, h0, h1, w, out, mat, body='body', foot=None, shift=0.0, n=40):
        """a square pilaster (a flat-faced rib) up a turned part at angle phi from h0 to h1: w wide
        across, its face `out` proud of the surface, sharp edged, following the part's outline.
        foot (up to h, extra) flares it out in a curve to `extra` more at its foot; shift moves it
        sideways (heights), as for thin gold strips along a pilaster's edges:
            P.pilaster(phi, .2, .67, .05, .006, 'marble', body='tower')
            for s in (-1, 1): P.pilaster(phi, .2, .67, .008, .009, 'gold', body='tower', shift=s * .025)"""
        sn, cs = math.sin(phi), math.cos(phi)
        V, F = [], []
        for i in range(n + 1):
            h = h0 + (h1 - h0) * i / n
            o = out + (foot[1] * ((foot[0] - h) / (foot[0] - h0)) ** 2 if foot and h <= foot[0] else 0.0)
            R = radius(self.bodies[body]['prof'], h)
            for r in (R - 0.02, R + o):
                for u in (shift - w / 2, shift + w / 2):
                    V.append((r * sn + u * cs, -r * cs + u * sn, h))
        for i in range(n):
            a, b = 4 * i, 4 * (i + 1)
            F += [(a, a + 1, b + 1, b), (a + 2, b + 2, b + 3, a + 3), (a, b, b + 2, a + 2), (a + 1, a + 3, b + 3, b + 1)]
        F += [(0, 2, 3, 1), (4 * n, 4 * n + 1, 4 * n + 3, 4 * n + 2)]
        return self.add(make('pilaster', V, F, [self.m(mat)], smooth=True, sharp=30))

    def knots(self, h0, h1, n=14, body='body', mat='gold', strand=0.0042, frame=0.003, medallion=True, spokes=6):
        """a Celtic knot band round a turned part between h0 and h1, drawn rather than traced (for
        a band too small in the picture to read): two strands weaving over and under each other
        in n loops round the part, a wire above and below, and (medallion) a ring with `spokes`
        spokes facing out at the front. The Jarls' and Runecarved plinths."""
        mid, amp = (h0 + h1) / 2, (h1 - h0) * 0.36
        r = lambda h: self.r(h, body) + 0.002
        for sgn in (1, -1):
            pts = []
            for i in range(721):
                phi = 2 * math.pi * i / 720
                h = mid + sgn * amp * math.sin(n * phi)
                lift = 0.004 * (1 + sgn * math.cos(n * phi)) / 2      # over and under at the crossings
                R = r(h) + lift
                pts.append(Vector((R * math.sin(phi), -R * math.cos(phi), h)))
            self.tube(pts, mat, strand, closed=True)
        for h in (h0, h1):
            R = r(h)
            self.tube([Vector((R * math.sin(a), -R * math.cos(a), h)) for a in
                       [2 * math.pi * i / 360 for i in range(361)]], mat, frame, closed=True)
        if medallion:
            R0 = r(mid) + 0.006
            rad = (h1 - h0) * 0.55
            c = Vector((0, -R0, mid))
            self.tube([Vector((rad * math.cos(a), -R0 - 0.002, mid + rad * math.sin(a))) for a in
                       [2 * math.pi * i / 96 for i in range(97)]], mat, strand * 1.07, closed=True)
            for k in range(spokes):
                a = k * 2 * math.pi / spokes
                self.tube([c + Vector((0, -0.003, 0)), Vector((rad * math.cos(a), -R0 - 0.003, mid + rad * math.sin(a)))],
                          mat, strand * 0.76)

    def notches(self, body, h, phis, width, inner=0.0, round_=0.0025):
        """crenels: a notch cut down to height h through a part at each angle in phis, `width`
        wide (heights, across), straight-sided; edges rounded by `round_`"""
        ob = self.objs[body]
        V, F = [], []
        Rm = max(r for _, r in self.bodies[body]['prof']) + 0.1
        for phi in phis:
            n = Vector((math.sin(phi), -math.cos(phi), 0.0))
            t = Vector((math.cos(phi), math.sin(phi), 0.0))
            b = len(V)
            for u in (-width / 2, width / 2):
                for v in (max(inner - 0.02, 0.0) if inner else 0.02, Rm):
                    for z in (h, 3.0):
                        V.append(tuple(t * u + n * v + Vector((0, 0, z))))
            # a box: corners index b + 4*iu + 2*iv + iz
            q = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
            F.extend(tuple(b + i for i in f_) for f_ in q)
        cut = make('cut', V, F, smooth=False)
        mod = ob.modifiers.new('cut', 'BOOLEAN')
        mod.operation = 'DIFFERENCE'
        mod.solver = 'EXACT'
        mod.use_self = True
        mod.object = cut
        if round_:
            bv = ob.modifiers.new('round', 'BEVEL')
            bv.width = round_
            bv.segments = 2
            bv.limit_method = 'ANGLE'
            bv.angle_limit = math.radians(40)
        i = self.parts.index(ob)
        new = evaluated(ob)
        bpy.data.objects.remove(cut, do_unlink=True)
        self.parts[i] = new
        self.objs[body] = new
        return new

    def _gem(self, P, N, T, U, half_w, half_h, mat, cut='rhombus', bezel='gold', rim=0.18, rise=0.35, at=None):
        """a faceted stone: girdle (half_w across T, half_h along U) round P, its table `rise` x its
        smaller half size out along N. at(u, v, d): the stone's own frame wrapped onto a curved
        surface instead of the flat one (crown_wall sets its stones so, flush with the wall)"""
        k = 32 if cut in ('oval', 'round') else 4
        if cut == 'rhombus':
            girdle = [(0, -1), (1, 0), (0, 1), (-1, 0)]
        elif cut == 'kite':
            girdle = [(0, -1), (1, 0.25), (0, 1), (-1, 0.25)]
        else:
            girdle = [(math.sin(a), -math.cos(a)) for a in np.linspace(0, 2 * math.pi, k, endpoint=False)]
        g = np.array(girdle, float) * (half_w, half_h)
        size = min(half_w, half_h)
        depth = rise * size
        V, F = [], []
        n = len(g)

        def put(u, v, d):
            V.append(tuple(at(float(u), float(v), float(d)) if at else P + T * float(u) + U * float(v) + N * float(d)))
            return len(V) - 1
        base = [put(u, v, -0.4 * size) for u, v in g]
        gird = [put(u, v, 0.08 * size) for u, v in g]
        mid = [put(u * 0.78, v * 0.78, depth * 0.62) for u, v in g]
        table = [put(u * 0.45, v * 0.45, depth) for u, v in g]
        for i in range(n):
            j = (i + 1) % n
            F.append((base[i], base[j], gird[j], gird[i]))
            F.append((gird[i], gird[j], mid[j], mid[i]))
            F.append((mid[i], mid[j], table[j], table[i]))
        F.append(tuple(table))
        F.append(tuple(reversed(base)))
        self.add(make('gem', V, F, [self.m(mat)], smooth=False))
        if bezel:
            V, F = [], []
            o = 1.0 + rim
            rings = [(1.0, 0.16 * size), (1.04, 0.2 * size), (o - 0.04, 0.2 * size), (o, 0.1 * size), (o, -0.5 * size), (1.0, -0.5 * size)]
            idx = []
            for s_, d in rings:
                row = []
                for u, v in g:
                    row.append(len(V))
                    V.append(tuple(at(float(u * s_), float(v * s_), float(d)) if at else
                                   P + T * float(u * s_) + U * float(v * s_) + N * float(d)))
                idx.append(row)
            idx.append(idx[0])
            for a_, b_ in zip(idx, idx[1:]):
                for i in range(n):
                    j = (i + 1) % n
                    F.append((a_[i], a_[j], b_[j], b_[i]))
            self.add(make('bezel', V, F, [self.m(bezel)], smooth=cut in ('oval', 'round'), sharp=40))

    # ------------------------------------------------------------ carved figures
    def figure(self, cut=0.0, top=1.01, seed=None, iters=5, voxel=0.0035, smooth=4, mat='body', gold=None,
               name='figure', depth=1.0):
        """a carved figure (a knight's horse, a mitre, a robed figure) as one clean solid: the free
        model's shape of the detail picture (DETAIL, with its -mask.png; tsg.py makes it, about 4
        minutes, the first call queues it and raises tsg.Missing), set in the piece's frame through
        the detail picture's registration, its outline then warped until, seen from the picture's
        camera, it is the cut-out's (iters passes, each moving the outline onto the picture's
        and the inside with it smoothly), remeshed on a `voxel` grid and smoothed. Only what stands
        between heights cut and top is kept (a turned foot below is lathed). gold: a 0/1 canvas
        mask (Pic.salient()) whose faces take the 'gold' material, both sides alike (the far
        side mirrors the near one); depth scales the model's front-to-back thickness."""
        import tsg
        from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
        from skimage.measure import marching_cubes
        pic = self.pic
        if not pic.detail:
            raise ValueError('figure() needs the detail picture (DETAIL) of this piece and its -mask.png')
        crop = cv2.imread(pic.detail)
        dmask = cv2.imread(os.path.splitext(pic.detail)[0] + '-mask.png', cv2.IMREAD_GRAYSCALE)
        v, box, (cx, cy, side) = tsg.volume(crop, dmask, seed or tsg.SEED)
        V, Fc, _, _ = marching_cubes(np.pad(v, 1, constant_values=-1.0), 0.0)
        V -= 1.0
        for a in range(3):
            V[:, a] = box[a][0] + V[:, a] * (box[a][1] - box[a][0]) / (v.shape[a] - 1)
        # model units -> detail pixels (its input square is 2 units, `side` pixels, wide) -> canvas
        # pixels (the registration) -> cut-out pixels
        k = side / 2.0
        det = np.stack([cx + V[:, 2] * k, cy - V[:, 1] * k, np.ones(len(V))], 1)
        Wi = cv2.invertAffineTransform(np.float64(pic.dW))
        cvs = det @ Wi.T
        col, row = cvs[:, 0] / pic.f, cvs[:, 1] / pic.f
        sc = math.sqrt(abs(np.linalg.det(Wi[:, :2]))) / pic.f           # cut-out pixels per detail pixel
        yd = -V[:, 0] * k * sc / pic.px() * depth                         # toward the camera is -y
        # the figure's depth middle where it stands (its lowest tenth) on the axis
        x0, h0 = pic.at(row, col, 0.0)
        low = h0 < np.percentile(h0, 10)
        yd -= (yd[low].min() + yd[low].max()) / 2
        x, h = pic.at(row, col, yd)
        X = np.stack([x, yd, h], 1)
        # the cut-out's outline on a canvas f times finer
        f = pic.f
        Hc, Wc = pic.mask.shape[0] * f, pic.mask.shape[1] * f
        target = cv2.resize(pic.mask, (Wc, Hc), interpolation=cv2.INTER_LINEAR) > 127
        sd = distance_transform_edt(~target) - distance_transform_edt(target)   # > 0 outside the picture
        gy, gx = np.gradient(gaussian_filter(sd, 1.0))
        tris = Fc.astype(np.int64)

        def seen(X):
            c = pic.col(X[:, 0], X[:, 1]) * f
            r = pic.row(X[:, 2], X[:, 1]) * f
            return c, r

        def silhouette(c, r):
            # the triangles are a pixel or two across on this canvas: their corners, middles and
            # edge middles splatted and closed cover what they cover (cv2.fillPoly would fill
            # their union by the even-odd rule, cancelling the front and back faces out)
            T = np.stack([c, r], 1)[tris]
            P_ = np.concatenate([T.reshape(-1, 2), T.mean(1), (T[:, 0] + T[:, 1]) / 2, (T[:, 1] + T[:, 2]) / 2,
                                 (T[:, 0] + T[:, 2]) / 2])
            ci = np.clip(np.round(P_[:, 0]).astype(np.int64), 0, Wc - 1)
            ri = np.clip(np.round(P_[:, 1]).astype(np.int64), 0, Hc - 1)
            img = np.zeros((Hc, Wc), np.uint8)
            img[ri, ci] = 1
            return cv2.morphologyEx(img, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) > 0
        for it in range(iters):
            c, r = seen(X)
            S = silhouette(c, r)
            edge = S & ~cv2.erode(S.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
            ey, ex = np.nonzero(edge)
            d = sd[ey, ex]
            g = np.stack([gx[ey, ex], gy[ey, ex]], 1)
            g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-6)
            mv = -d[:, None] * g                                           # each outline pixel to the picture's outline
            sig = max(2.0, 3.0 * f * (1 - it / max(iters, 1)) + f)
            acc = np.zeros((3, Hc, Wc))
            np.add.at(acc[0], (ey, ex), mv[:, 0])
            np.add.at(acc[1], (ey, ex), mv[:, 1])
            np.add.at(acc[2], (ey, ex), 1.0)
            acc = np.stack([gaussian_filter(a, sig) for a in acc])
            fx = acc[0] / np.maximum(acc[2], 1e-9)
            fy = acc[1] / np.maximum(acc[2], 1e-9)
            w = np.clip(acc[2] / (acc[2].max() * 0.02 + 1e-12), 0, 1)       # far from any outline: no move
            fx, fy = fx * w, fy * w
            dc = map_coordinates(fx, [r, c], order=1, mode='nearest')
            dr = map_coordinates(fy, [r, c], order=1, mode='nearest')
            nx, nh = pic.at((r + dr) / f, (c + dc) / f, X[:, 1])
            X = np.stack([nx, X[:, 1], nh], 1)
            iou = (S & target).sum() / max((S | target).sum(), 1)
            print(f'    figure pass {it + 1}: outline IoU {iou:.3f}', flush=True)
        ob = make(name, [tuple(p) for p in X], [tuple(t) for t in Fc[:, ::-1]], [self.m(mat)], smooth=True)
        # clean: one voxel skin, smoothed, then cut to [cut, top]
        bpy.context.view_layer.objects.active = ob
        rm = ob.modifiers.new('remesh', 'REMESH')
        rm.mode, rm.voxel_size, rm.adaptivity = 'VOXEL', voxel, 0.0
        sm = ob.modifiers.new('smooth', 'CORRECTIVE_SMOOTH') if False else ob.modifiers.new('smooth', 'SMOOTH')
        sm.factor, sm.iterations = 0.5, smooth
        for md in list(ob.modifiers):
            bpy.ops.object.modifier_apply(modifier=md.name)
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        for hcut, keep_above in ((cut, True), (top, False)):
            if (keep_above and hcut > -0.5) or (not keep_above and hcut < 1.5):
                res = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-6,
                                             plane_co=(0, 0, hcut), plane_no=(0, 0, 1),
                                             clear_inner=keep_above, clear_outer=not keep_above)
                edges = [e for e in res['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
                if edges:
                    bmesh.ops.holes_fill(bm, edges=edges)
        bm.to_mesh(ob.data)
        bm.free()
        for poly in ob.data.polygons:
            poly.use_smooth = True
        if gold is not None:
            # faces whose middle the picture shows gold (near side as seen, far side mirrored)
            gi = len(ob.data.materials)
            ob.data.materials.append(self.m('gold'))
            g8 = gold.astype(np.uint8)
            Hg, Wg = g8.shape
            for poly in ob.data.polygons:
                p_ = poly.center
                yy = -abs(p_.y)                                           # the far side as the near
                c_ = float(pic.col(p_.x, yy)) * pic.f
                r_ = float(pic.row(p_.z, yy)) * pic.f
                if 0 <= int(r_) < Hg and 0 <= int(c_) < Wg and g8[int(r_), int(c_)]:
                    poly.material_index = gi
        self.add(ob)
        self.objs[name] = ob
        return ob

    def tripo(self, path=None, turned=None, yaw=None, iters=4, name='tripo', cut=None, depth=1.0,
              rough=None, coat=None, soft=2.0):
        """Tripo's model of this piece (tripo.py's model.glb: its sculpt and PBR textures), or
        TRELLIS's (trellis_cpu.py: vertex colours, which vgild() reads), as a part, its UVs and
        textures kept: stood on its foot, scaled to height 1 on the axis, turned
        to face the picture's camera (the yaw whose outline best matches the cut-out, unless `yaw`
        in degrees is given) and warped gently until its outline is the cut-out's. path: default
        the module's TRIPO folder, <side>-<type>/model.glb (set by main()). turned (default: all
        but the knight): each height's ring is scaled evenly round the axis, so a round piece stays
        round; otherwise the warp moves the outline across the picture only, as figure() does.
        cut: keep only what stands above this height (a crisp lathed foot or body below; sink it
        1-2 mm into that part). rough, coat: the set's polish over Tripo's roughness map (a
        factor, e.g. 0.6 for polished marble) and a clearcoat weight. soft: how smoothly the warp
        changes with height (a blur, in 1/240ths of the height): the default follows every band;
        a horse's head wants 25 or more, else the band under the jaw ripples; iters=0 no warp."""
        from scipy.ndimage import gaussian_filter1d
        path = path or self.tripo_path
        if not path or not os.path.exists(path):
            raise FileNotFoundError(f'no Tripo model for {self.side}{self.t}: {path}')
        turned = (self.t != 'n') if turned is None else turned
        ob = import_glb(path, name)
        me = ob.data
        n = len(me.vertices)
        V = np.empty(n * 3)
        me.vertices.foreach_get('co', V)
        V = V.reshape(n, 3)
        V[:, 1] *= depth
        pic = self.pic
        target = pic.mask > 127
        Hm, Wm = target.shape
        # the outline is drawn from the triangles, each filled on its own. A big mesh (Tripo's run
        # to millions) is drawn from a thinned copy instead: every triangle of it, since a sample
        # of the full mesh's triangles leaves holes in the silhouette. Its corners are `sub`, moved
        # by every turn and warp below exactly as the full mesh is.
        me.calc_loop_triangles()
        nt = len(me.loop_triangles)
        pm = me
        if nt > 120000:
            tmp = ob.copy()
            tmp.data = me.copy()
            bpy.context.collection.objects.link(tmp)
            dm = tmp.modifiers.new('thin', 'DECIMATE')
            dm.ratio = 120000 / nt
            pm = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            m2 = tmp.data
            bpy.data.objects.remove(tmp)
            bpy.data.meshes.remove(m2)
            pm.calc_loop_triangles()
        sub = np.empty(len(pm.vertices) * 3)
        pm.vertices.foreach_get('co', sub)
        sub = sub.reshape(-1, 3)
        sub[:, 1] *= depth
        tri = np.empty(len(pm.loop_triangles) * 3, np.int64)
        pm.loop_triangles.foreach_get('vertices', tri)
        tri = tri.reshape(-1, 3)
        if pm is not me:
            bpy.data.meshes.remove(pm)
        S4 = 4                                                         # sub-pixel steps

        def outline(P_):
            c = pic.col(P_[:, 0], P_[:, 1]) * S4
            r = pic.row(P_[:, 2], P_[:, 1]) * S4
            pts = np.stack([c, r], 1)[tri].round().astype(np.int32)
            img = np.zeros((Hm * S4, Wm * S4), np.uint8)
            # one triangle at a time: OpenCV fills a batch of polygons even-odd, so where the front
            # and the back overlap on screen a batch would leave holes
            for p3 in pts:
                cv2.fillConvexPoly(img, p3, 1)
            img = cv2.resize(img, (Wm, Hm), interpolation=cv2.INTER_AREA)
            return img > 0

        def iou(S):
            return (S & target).sum() / max((S | target).sum(), 1)

        def turn(P_, deg):
            a = math.radians(deg)
            ca, sa = math.cos(a), math.sin(a)
            return np.stack([P_[:, 0] * ca - P_[:, 1] * sa, P_[:, 0] * sa + P_[:, 1] * ca, P_[:, 2]], 1)
        if yaw is None:
            # Tripo and trellis_cpu.py face a model the way the picture looks (glTF +Z, here -Y:
            # toward the picture's camera). A turned piece's outline is nearly the same from every side, so
            # of the yaws that fit about as well as the best, the one nearest that front is kept
            def off(d):
                return abs((d - TRIPO_FRONT + 180) % 360 - 180)
            sc = {d: iou(outline(turn(sub, d))) for d in range(0, 360, 6)}
            top = max(sc.values())
            best = min((d for d in sc if sc[d] >= top - 0.004), key=off)
            sc = {d: iou(outline(turn(sub, d))) for d in range(best - 5, best + 6)}
            top = max(sc.values())
            yaw = min((d for d in sc if sc[d] >= top - 0.002), key=off)
        V = turn(V, yaw)
        sub = turn(sub, yaw)
        dbg = os.environ.get('BL_TRIPO_DEBUG')            # a folder: outline over cut-out, before/after

        def dump(tag):
            if dbg:
                os.makedirs(dbg, exist_ok=True)
                S_ = outline(sub)
                im = np.zeros(target.shape + (3,), np.uint8)
                im[S_ & target] = (200, 200, 200)
                im[S_ & ~target] = (40, 40, 230)              # red: the model only
                im[~S_ & target] = (230, 120, 40)             # blue: the picture only
                cv2.imwrite(os.path.join(dbg, f'{self.side}{self.t}-{tag}.png'), im)
        dump('turned')
        print(f'    tripo {self.side}{self.t}: turned {yaw % 360} deg, outline IoU {iou(outline(sub)):.3f}', flush=True)
        V0, sub0, score0 = V.copy(), sub.copy(), iou(outline(sub))
        if turned:
            # each height's ring scaled evenly round the axis until the outline's width there is
            # the picture's. Widths are read off the two outlines, not from radii: a gem or an
            # emblem standing out at the front would pass for the width of the whole ring
            hs = np.linspace(0.0, 1.0, 241)
            rows = np.clip(np.round(np.asarray(pic.row(hs), float)).astype(int), 0, Hm - 1)
            for it in range(iters):
                S = outline(sub)
                s = np.ones(241)
                ok = np.zeros(241, bool)
                for i, rr in enumerate(rows):
                    a, b = np.nonzero(target[rr])[0], np.nonzero(S[rr])[0]
                    if len(a) > 2 and len(b) > 2:
                        s[i] = (a.max() - a.min()) / max(b.max() - b.min(), 1)
                        ok[i] = True
                if not ok.any():
                    break
                s = np.interp(hs, hs[ok], s[ok])
                s = gaussian_filter1d(np.clip(s, 0.8, 1.25), soft, mode='nearest')
                s = 1 + (s - 1) * 0.8
                for P_ in (V, sub):
                    f_ = np.interp(P_[:, 2], hs, s)
                    P_[:, 0] *= f_
                    P_[:, 1] *= f_
        else:
            # a figure (a knight seen side on): each height band's run across the picture is
            # stretched about its own middle and moved until it spans the cut-out's run
            hs = np.linspace(0.0, 1.0, 241)
            k_ = pic.px()
            rows = np.clip(np.round(np.asarray(pic.row(hs), float)).astype(int), 0, Hm - 1)
            for it in range(iters):
                S = outline(sub)
                scale, ca, cb = np.ones(241), np.zeros(241), np.zeros(241)
                ok = np.zeros(241, bool)
                for i, rr in enumerate(rows):
                    a, b = np.nonzero(target[rr])[0], np.nonzero(S[rr])[0]
                    if len(a) > 2 and len(b) > 2:
                        scale[i] = np.clip((a.max() - a.min()) / max(b.max() - b.min(), 1), 0.85, 1.18)
                        ca[i] = ((a.max() + a.min()) / 2 - pic.axis) / k_
                        cb[i] = ((b.max() + b.min()) / 2 - pic.axis) / k_
                        ok[i] = True
                if not ok.any():
                    break
                d = ca - cb
                scale = np.interp(hs, hs[ok], scale[ok])
                d = np.interp(hs, hs[ok], d[ok])
                cb = np.interp(hs, hs[ok], cb[ok])
                scale = 1 + (gaussian_filter1d(scale, soft, mode='nearest') - 1) * 0.8
                d = gaussian_filter1d(d, soft, mode='nearest') * 0.8
                cb = gaussian_filter1d(cb, soft, mode='nearest')
                for P_ in (V, sub):
                    z = P_[:, 2]
                    mid = np.interp(z, hs, cb)
                    P_[:, 0] = mid + (P_[:, 0] - mid) * np.interp(z, hs, scale) + np.interp(z, hs, d)
        score = iou(outline(sub))
        dump('warped')
        if score < score0:
            V, sub, score = V0, sub0, score0                              # the warp did not help: undone
        print(f'    tripo {self.side}{self.t}: warped, outline IoU {score:.3f}', flush=True)
        me.vertices.foreach_set('co', V.ravel())
        me.update()
        if me.has_custom_normals:
            bpy.context.view_layer.objects.active = ob
            bpy.ops.mesh.customdata_custom_splitnormals_clear()
        bm = bmesh.new()
        bm.from_mesh(me)
        if cut is not None:
            res = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-6,
                                         plane_co=(0, 0, cut), plane_no=(0, 0, 1), clear_inner=True)
            edges = [e for e in res['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
            if edges:
                bmesh.ops.holes_fill(bm, edges=edges)
        # and any other hole: a generated model can be open (TRELLIS's leave a few hundred edges
        # open), and the game skin (blpack.py) is a voxel remesh, whose inside leaks out through
        # a hole: a knight came out of the game export as scattered flakes
        found, fans = close_holes(bm)
        if found:
            print(f'    tripo {self.side}{self.t}: {found} open edges closed' + (f', {fans} by a fan' if fans else ''), flush=True)
        bm.to_mesh(me)
        bm.free()
        for slot in ob.material_slots:
            m_ = slot.material
            if m_ is None or m_.node_tree is None:
                continue
            bsdf = next((nd for nd in m_.node_tree.nodes if nd.type == 'BSDF_PRINCIPLED'), None)
            if bsdf is None:
                continue
            if rough is not None:
                src = bsdf.inputs['Roughness']
                if src.links:
                    mul = m_.node_tree.nodes.new('ShaderNodeMath')
                    mul.operation = 'MULTIPLY'
                    mul.inputs[1].default_value = rough
                    m_.node_tree.links.new(src.links[0].from_socket, mul.inputs[0])
                    m_.node_tree.links.new(mul.outputs[0], src)
                else:
                    src.default_value *= rough
            if coat is not None:
                bsdf.inputs['Coat Weight'].default_value = coat
        self.add(ob)
        self.objs[name] = ob
        return ob

    def gild(self, ob, gold=None, hue=(20, 64), sat=0.3, val=0.2, stone=0.12, coat=None, tone=0.6,
             size=4096):
        """A Tripo model's colour map read as two materials, so the piece shines as its picture
        does: its gold (texels of hue `hue` in degrees, saturation and value at least `sat` and
        `val`) becomes true metal at gold's roughness, toned by `tone` toward the set's gold
        (`gold`: a mat() spec or BGR, default GOLD) while keeping the map's light and dark; the
        rest is stone, metal 0, roughness `stone` (polished), under a clear coat `coat`. The new
        maps (at most `size` texels a side) replace the material's colour, metal and roughness
        inputs, so the check render and blpack's bake both see them. Returns the gold share of
        the painted texels (to judge the hue and saturation bounds by)."""
        spec = gold if isinstance(gold, dict) else mat(gold, 0.22, 1.0) if gold is not None else GOLD
        share = 0.0
        for slot in ob.material_slots:
            m_ = slot.material
            if m_ is None or m_.node_tree is None:
                continue
            nt = m_.node_tree
            bsdf = next((nd for nd in nt.nodes if nd.type == 'BSDF_PRINCIPLED'), None)
            if bsdf is None or not bsdf.inputs['Base Color'].links:
                continue
            src = bsdf.inputs['Base Color'].links[0].from_node
            while src.type != 'TEX_IMAGE':                  # through a mix (vertex colour) to the map
                ins = [i for i in src.inputs if i.links]
                if not ins:
                    break
                src = ins[0].links[0].from_node
            if src.type != 'TEX_IMAGE' or src.image is None:
                continue
            W, H = src.image.size
            a = np.empty(W * H * 4, np.float32)
            src.image.pixels.foreach_get(a)                 # an 8-bit map's values as stored (sRGB)
            rgb = (a.reshape(H, W, 4)[..., :3] * 255 + 0.5).astype(np.uint8)
            del a
            k = min(1.0, size / max(W, H))
            if k < 1:
                rgb = cv2.resize(rgb, (round(W * k), round(H * k)), interpolation=cv2.INTER_AREA)
            h_, w_ = rgb.shape[:2]
            hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV).astype(np.float32)
            hh, ss, vv = hsv[..., 0] * 2, hsv[..., 1] / 255, hsv[..., 2] / 255
            g = ((hh >= hue[0]) & (hh <= hue[1]) & (ss >= sat) & (vv >= val)).astype(np.float32)
            g = cv2.GaussianBlur(g, (0, 0), 1.0)
            painted = rgb.max(2) > 4                        # outside the UV islands the map is black
            share = float(g[painted].mean()) if painted.any() else 0.0
            f = rgb.astype(np.float32) / 255
            lum = f @ np.array([0.2126, 0.7152, 0.0722], np.float32)
            sel = g > 0.5
            med = float(np.median(lum[sel])) if sel.any() else 0.5
            target = np.array(spec['colour'][::-1], np.float32) / 255
            shade = np.clip((lum / max(med, 1e-3)) ** 0.6, 0.4, 1.4)[..., None]
            t_ = (g * tone)[..., None]
            col = f * (1 - t_) + np.clip(target * shade, 0, 1) * t_
            rough = stone + (spec['rough'] - stone) * g

            def image(tag, arr, colour):
                # the colour space first: setting it reloads the image, which drops written pixels
                im = bpy.data.images.new(f'{m_.name}-{tag}', w_, h_, alpha=False, is_data=not colour)
                im.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
                px = np.ones((h_, w_, 4), np.float32)
                px[..., :3] = arr if arr.ndim == 3 else arr[..., None]
                im.pixels.foreach_set(px.ravel())
                im.pack()                                   # kept with the scene as a PNG
                tx = nt.nodes.new('ShaderNodeTexImage')
                tx.image = im
                tx.interpolation = src.interpolation
                if src.inputs['Vector'].links:              # the same UV map as Tripo's own
                    nt.links.new(src.inputs['Vector'].links[0].from_socket, tx.inputs['Vector'])
                return tx.outputs['Color']
            nt.links.new(image('col', col, True), bsdf.inputs['Base Color'])
            nt.links.new(image('metal', g, False), bsdf.inputs['Metallic'])
            nt.links.new(image('rough', rough, False), bsdf.inputs['Roughness'])
            if coat is not None:
                bsdf.inputs['Coat Weight'].default_value = coat
                bsdf.inputs['Coat Roughness'].default_value = 0.04
        print(f'    gild {self.side}{self.t}: gold {share:.0%} of the map', flush=True)
        return share

    def vgild(self, ob, palette=None, hue=(22, 68), sat=0.2, val=0.25, rounds=2, body='body', gold='gold'):
        """A TRELLIS model (trellis_cpu.py: vertex colours, no textures) as two of the set's own
        materials, `body` and `gold`. Its colours are pale but their hue holds, on every side: a
        face is gold where its corners' mean colour has a gold hue (`hue`, degrees) and stands
        clear of the stone's own tint (saturation at least `sat` and 0.1 over the median face, so
        warm ivory stays stone; value at least `val`); a majority vote among neighbours (`rounds`)
        cleans the edges. palette (the module's PALETTE[side]): faces whose middle the picture shows
        gold are gold too (the far side as the near one), for a gold part the model painted pale,
        such as a king's cross. Returns the gold share of the faces."""
        me = ob.data
        ca = me.color_attributes.active_color or (me.color_attributes[0] if len(me.color_attributes) else None)
        nf = len(me.polygons)
        g = np.zeros(nf, np.float32)
        if ca is not None and nf:
            n = len(ca.data)
            col = np.empty(n * 4, np.float32)
            ca.data.foreach_get('color_srgb', col)
            col = col.reshape(n, 4)[:, :3]
            li = np.empty(len(me.loops), np.int64)
            me.loops.foreach_get('vertex_index', li)
            if ca.domain == 'POINT':
                col = col[li]                                  # per corner
            ls = np.empty(nf, np.int64)
            me.polygons.foreach_get('loop_start', ls)
            tot = np.empty(nf, np.int64)
            me.polygons.foreach_get('loop_total', tot)
            fc = (np.add.reduceat(col, ls, axis=0) / tot[:, None]).clip(0, 1)
            hsv = cv2.cvtColor((fc[None] * 255).astype(np.uint8), cv2.COLOR_RGB2HSV)[0].astype(np.float32)
            hh, ss, vv = hsv[:, 0] * 2, hsv[:, 1] / 255, hsv[:, 2] / 255
            s_min = max(sat, float(np.median(ss)) + 0.1)
            g = ((hh >= hue[0]) & (hh <= hue[1]) & (ss >= s_min) & (vv >= val)).astype(np.float32)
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
        if palette is not None and nf:
            names, cls = self.pic.classes(palette)
            pg = cv2.morphologyEx((cls == names.index('gold')).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
            C = np.empty(nf * 3)
            me.polygons.foreach_get('center', C)
            C = C.reshape(nf, 3)
            yy = -np.abs(C[:, 1])
            c = np.round(np.asarray(self.pic.col(C[:, 0], yy)) * self.pic.f).astype(np.int64)
            r = np.round(np.asarray(self.pic.row(C[:, 2], yy)) * self.pic.f).astype(np.int64)
            ok = (r >= 0) & (r < pg.shape[0]) & (c >= 0) & (c < pg.shape[1])
            g[ok] = np.maximum(g[ok], pg[r[ok], c[ok]])
        me.materials.clear()
        me.materials.append(self.m(body))
        me.materials.append(self.m(gold))
        idx = g.astype(np.int32)
        me.polygons.foreach_set('material_index', idx)
        me.update()
        share = float(idx.mean()) if nf else 0.0
        print(f'    vgild {self.side}{self.t}: gold on {share:.0%} of the faces', flush=True)
        return share

    def warp_outline(self, ob, iters=3, hmin=None, sigma=8.0, damp=0.7):
        """A generated model's outline moved onto the cut-out's in the picture's plane, for a
        figure whose parts stand apart (a staff held out, an arm, a raised hand), which tripo()'s
        warp, one stretch per height band, cannot place one by one. Group 2's (carve_bl.py,
        2026-12-18; +0.03 to 0.07 outline IoU on Pharaoh's figures). Each pass finds the model's
        outline as the picture's camera sees it, moves each outline pixel toward the cut-out's
        outline, spreads those moves smoothly over the picture (`sigma` pixels of the picture:
        wide, so the sculpt bends and never tears; `damp` of the move a pass) and moves every
        vertex by the move where it shows, across the picture and up, its depth kept. hmin:
        vertices below this height stay put, fading in over 0.08 above it (the seam on a lathed
        plinth). Undone if the outline fits worse after. It bends a thin part that sits off its
        place in the picture (Pharaoh's ankh crumpled): rebuild such a part as a rod or wire.
        Returns the outline IoU."""
        from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
        pic = self.pic
        me = ob.data
        n = len(me.vertices)
        co = np.empty(n * 3, np.float64)
        me.vertices.foreach_get('co', co)
        mw = np.array(ob.matrix_world)
        X = co.reshape(n, 3) @ mw[:3, :3].T + mw[:3, 3]
        X0 = X.copy()
        nf = len(me.polygons)
        ls = np.empty(nf, np.int64)
        me.polygons.foreach_get('loop_start', ls)
        tot = np.empty(nf, np.int64)
        me.polygons.foreach_get('loop_total', tot)
        vi = np.empty(len(me.loops), np.int64)
        me.loops.foreach_get('vertex_index', vi)
        ok3 = tot >= 3
        tris = np.stack([vi[ls[ok3]], vi[ls[ok3] + 1], vi[ls[ok3] + 2]], 1)
        f = pic.f
        Hc, Wc = pic.mask.shape[0] * f, pic.mask.shape[1] * f
        target = cv2.resize(pic.mask, (Wc, Hc), interpolation=cv2.INTER_LINEAR) > 127
        sd = distance_transform_edt(~target) - distance_transform_edt(target)
        gy, gx = np.gradient(gaussian_filter(sd, 1.0))
        free = np.clip((X[:, 2] - hmin) / 0.08, 0, 1) if hmin is not None else np.ones(n)

        def seen(X):
            """the model's silhouette on the picture's canvas, and every vertex's column and row"""
            c = np.asarray(pic.col(X[:, 0], X[:, 1])) * f
            r = np.asarray(pic.row(X[:, 2], X[:, 1])) * f
            T = np.stack([c, r], 1)[tris]
            img = np.zeros((Hc, Wc), np.uint8)
            pts = np.concatenate([T.reshape(-1, 2), T.mean(1)])
            ci = np.clip(np.round(pts[:, 0]).astype(np.int64), 0, Wc - 1)
            ri = np.clip(np.round(pts[:, 1]).astype(np.int64), 0, Hc - 1)
            img[ri, ci] = 1
            return cv2.morphologyEx(img, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) > 0, c, r

        def fit(S):
            return float((S & target).sum() / max((S | target).sum(), 1))
        S, c, r = seen(X)
        first = fit(S)
        for it in range(iters):
            edge = S & ~cv2.erode(S.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
            ey, ex = np.nonzero(edge)
            d = sd[ey, ex]
            g = np.stack([gx[ey, ex], gy[ey, ex]], 1)
            g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-6)
            mv = -d[:, None] * g
            acc = np.zeros((3, Hc, Wc))
            np.add.at(acc[0], (ey, ex), mv[:, 0])
            np.add.at(acc[1], (ey, ex), mv[:, 1])
            np.add.at(acc[2], (ey, ex), 1.0)
            acc = np.stack([gaussian_filter(a, sigma * f) for a in acc])
            fx = acc[0] / np.maximum(acc[2], 1e-9)
            fy = acc[1] / np.maximum(acc[2], 1e-9)
            w = np.clip(acc[2] / (acc[2].max() * 0.02 + 1e-12), 0, 1)
            fx, fy = fx * w * damp, fy * w * damp
            dc = map_coordinates(fx, [r, c], order=1, mode='nearest')
            dr = map_coordinates(fy, [r, c], order=1, mode='nearest')
            nx, nh = pic.at((r + dr) / f, (c + dc) / f, X[:, 1])
            X = np.stack([X[:, 0] + (nx - X[:, 0]) * free, X[:, 1], X[:, 2] + (nh - X[:, 2]) * free], 1)
            S, c, r = seen(X)
        last = fit(S)
        if last < first:
            X, last = X0, first                                      # it did not help: undone
        print(f'    outline warp {self.side}{self.t}: IoU {first:.3f} -> {last:.3f}', flush=True)
        M = np.linalg.inv(mw)
        me.vertices.foreach_set('co', (X @ M[:3, :3].T + M[:3, 3]).ravel())
        me.update()
        return last

    def paint(self, ob, palette, seen=0.25, clusters=32, lean=0.3, reg=24, rounds=2, island=0.0002, tol=0.015):
        """A generated model (TRELLIS) in the set's own materials as the picture shows them: the
        gold, enamel and stone of a figure that vgild leaves blotchy (Pharaoh, 2026-12-18).
        palette: the module's PALETTE[side], {material name: BGR samples as the picture shows it};
        every name must be one of the side's materials.
        TRELLIS's colours are pale but follow its own carving all round; the picture is sharp but
        shows only the front, and a figure TRELLIS set straighter than its picture (a turned head,
        a staff held out) never lines up with it face for face. So the model's colours are sorted
        into `clusters` groups and each group takes one material, chosen by (1) the picture's
        classes on the group's faces that the picture's camera sees (facing it by `seen`, nearest
        at their pixel) and (2) how near the group's colour, matched to the picture's colour range,
        comes to each material's samples, weighed by `lean`. A stripe the picture shows a pixel
        off still goes with its own colour, and a face or an arm TRELLIS made golden stays stone
        where the picture shows stone. For that reading the model is turned (up to `reg` degrees
        each way) to where the picture's classes and its colours agree best. Then `rounds` of a
        vote among neighbours, and islands of a class under `island` of the faces go to the class
        around them. Without vertex colours, a seen face takes the picture's class and a hidden
        one that of the seen face nearest it from the front. Returns {name: share of the faces}."""
        import scipy.sparse
        import scipy.sparse.csgraph
        from scipy.spatial import cKDTree
        me = ob.data
        nf = len(me.polygons)
        names, cls = self.pic.classes(palette)
        nc = len(names)
        votes = np.stack([cv2.blur((cls == i).astype(np.float32), (5, 5)) for i in range(nc)], -1)
        cls = np.where(cls >= 0, votes.argmax(-1), -1)               # the picture's speckle out
        C = np.empty(nf * 3)
        me.polygons.foreach_get('center', C)
        C = C.reshape(nf, 3)
        Nn = np.empty(nf * 3)
        me.polygons.foreach_get('normal', Nn)
        Nn = Nn.reshape(nf, 3)
        f = self.pic.f
        H, W = cls.shape

        def look(C, Nn):
            """the faces the picture's camera sees (facing it by `seen`, the nearest at their
            3-pixel cell, toward -y) and the picture's row and column of every face"""
            c = np.round(np.asarray(self.pic.col(C[:, 0], C[:, 1])) * f).astype(np.int64)
            r = np.round(np.asarray(self.pic.row(C[:, 2], C[:, 1])) * f).astype(np.int64)
            inside = (r >= 0) & (r < H) & (c >= 0) & (c < W)
            cell = 3
            zb = np.full(((H + cell - 1) // cell, (W + cell - 1) // cell), 1e9, np.float32)
            np.minimum.at(zb, (r[inside] // cell, c[inside] // cell), C[inside, 1].astype(np.float32))
            zb = cv2.erode(zb, np.ones((3, 3), np.uint8))      # the cells' gaps from their neighbours
            vis = np.zeros(nf, bool)
            vis[inside] = C[inside, 1] <= zb[r[inside] // cell, c[inside] // cell] + tol
            vis &= -Nn[:, 1] >= seen
            vis[vis] &= cls[r[vis], c[vis]] >= 0
            return vis, r, c

        def turned(d):
            a_ = math.radians(d)
            R = np.array([[math.cos(a_), -math.sin(a_), 0], [math.sin(a_), math.cos(a_), 0], [0, 0, 1]])
            return C @ R.T, Nn @ R.T

        ca = me.color_attributes.active_color or (me.color_attributes[0] if len(me.color_attributes) else None)
        best = 0
        if ca is not None:
            col = np.empty(len(ca.data) * 4, np.float32)
            ca.data.foreach_get('color_srgb', col)
            col = col.reshape(-1, 4)[:, :3]
            li = np.empty(len(me.loops), np.int64)
            me.loops.foreach_get('vertex_index', li)
            if ca.domain == 'POINT':
                col = col[li]
            ls = np.empty(nf, np.int64)
            me.polygons.foreach_get('loop_start', ls)
            tot = np.empty(nf, np.int64)
            me.polygons.foreach_get('loop_total', tot)
            fc = (np.add.reduceat(col, ls, axis=0) / tot[:, None]).clip(0, 1).astype(np.float32)
            L = cv2.cvtColor(fc[None], cv2.COLOR_RGB2LAB)[0]            # L 0..100, a, b
            X = np.c_[L[:, 0] * 0.5, L[:, 1], L[:, 2]].astype(np.float32)
            sub = X[np.random.default_rng(0).choice(nf, min(nf, 60000), replace=False)]
            kc = min(clusters, len(sub))
            _, _, cen = cv2.kmeans(sub, kc, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 50, 0.1), 3,
                                   cv2.KMEANS_PP_CENTERS)
            clu = cKDTree(cen).query(X)[1]

            def tally(d):
                """each colour group's picture classes as the camera sees it turned d degrees"""
                vis, r, c = look(*turned(d))
                q = np.zeros((kc, nc), np.float32)
                np.add.at(q, clu[vis], votes[r[vis], c[vis]])
                return vis, q

            def agree(q):
                pj = q / max(float(q.sum()), 1e-9)
                px_, py_ = pj.sum(1, keepdims=True), pj.sum(0, keepdims=True)
                nz = pj > 0
                return float((pj[nz] * np.log(pj[nz] / (px_ @ py_)[nz])).sum())
            if reg:
                mi = {d: agree(tally(d)[1]) for d in range(-reg, reg + 1, 6)}
                d0 = max(mi, key=mi.get)
                for d in range(d0 - 4, d0 + 5, 2):
                    if d not in mi:
                        mi[d] = agree(tally(d)[1])
                d1 = max(mi, key=mi.get)
                if mi[d1] > 1.03 * mi[0]:
                    best = d1
            vis, q = tally(best)
            q = (q + 2.0) / (q + 2.0).sum(1, keepdims=True)
            # (2) the colours matched to the picture's range (mean and spread of each Lab channel),
            # then Pic.classes' nearness to each material's samples
            lp = self.pic.lab()[cls >= 0]
            Lp = np.c_[lp[:, 0] * (100 / 255), lp[:, 1] - 128, lp[:, 2] - 128]
            ar = np.empty(nf, np.float32)
            me.polygons.foreach_get('area', ar)
            w = ar / max(float(ar.sum()), 1e-12)
            mt = (L * w[:, None]).sum(0)
            st = np.sqrt(((L - mt) ** 2 * w[:, None]).sum(0)).clip(1e-3, None)
            Lx = (L - mt) * (Lp.std(0) / st) + Lp.mean(0)
            D = []
            for n in names:
                smp = palette[n] if isinstance(palette[n][0], (tuple, list)) else [palette[n]]
                Pp = cv2.cvtColor(np.array([smp], np.uint8), cv2.COLOR_BGR2LAB)[0].astype(np.float32)
                Pp = np.c_[Pp[:, 0] * (100 / 255), Pp[:, 1] - 128, Pp[:, 2] - 128]
                D.append(np.min(np.stack([((Lx[:, 1:] - p_[1:]) ** 2).sum(-1) + 0.25 * (Lx[:, 0] - p_[0]) ** 2
                                          for p_ in Pp], -1), -1))
            D = np.stack(D, -1)
            pd = np.exp(-(D - D.min(1, keepdims=True)) / 300.0)
            pd /= pd.sum(1, keepdims=True)
            pc = np.full((kc, nc), 1e-3, np.float32)
            np.add.at(pc, clu, pd)
            pc /= pc.sum(1, keepdims=True)
            lab = (np.log(q) + lean * np.log(pc)).argmax(1)[clu]
            how = f'{kc} colour groups' + (f', read turned {best:+d} deg' if best else '')
        else:
            vis, r, c = look(C, Nn)
            if not vis.any():
                raise ValueError(f'paint {self.side}{self.t}: the picture sees none of the model')
            lab = np.zeros(nf, np.int64)
            lab[vis] = cls[r[vis], c[vis]]
            hid = ~vis
            if hid.any():
                idx = np.nonzero(vis)[0]
                if len(idx) > 60000:
                    idx = np.random.default_rng(0).choice(idx, 60000, replace=False)
                kk = min(9, len(idx))
                _, nb = cKDTree(C[idx][:, [0, 2]]).query(C[hid][:, [0, 2]], k=kk)
                got = lab[idx][np.asarray(nb).reshape(int(hid.sum()), -1)]
                lab[hid] = np.argmax(np.stack([(got == i).sum(1) for i in range(nc)], 1), 1)
            how = 'no colours: hidden faces from the front'
        # neighbours: faces sharing an edge (each corner's face, from loop_start and loop_total)
        nl = len(me.loops)
        ev = np.empty(nl, np.int64)
        me.loops.foreach_get('edge_index', ev)
        ls = np.empty(nf, np.int64)
        me.polygons.foreach_get('loop_start', ls)
        tot = np.empty(nf, np.int64)
        me.polygons.foreach_get('loop_total', tot)
        fl = np.empty(nl, np.int64)
        fl[np.repeat(ls, tot) + np.arange(nl) - np.repeat(np.cumsum(tot) - tot, tot)] = np.repeat(np.arange(nf), tot)
        o = np.argsort(ev, kind='stable')
        e_s, f_s = ev[o], fl[o]
        same = e_s[1:] == e_s[:-1]
        pairs = np.c_[f_s[:-1][same], f_s[1:][same]]
        for _ in range(rounds):
            acc = np.zeros((nf, nc), np.float32)
            acc[np.arange(nf), lab] += 1.5                             # its own class counts a little more
            np.add.at(acc, (pairs[:, 0], lab[pairs[:, 1]]), 1)
            np.add.at(acc, (pairs[:, 1], lab[pairs[:, 0]]), 1)
            lab = acc.argmax(1)
        # islands: faces of one class joined by edges; the small ones take the class around them
        keep = lab[pairs[:, 0]] == lab[pairs[:, 1]]
        g = scipy.sparse.coo_matrix((np.ones(int(keep.sum())), (pairs[keep, 0], pairs[keep, 1])), shape=(nf, nf))
        n_isl, comp = scipy.sparse.csgraph.connected_components(g, directed=False)
        size = np.bincount(comp, minlength=n_isl)
        small = size[comp] < max(8, island * nf)
        lab = np.where(small, -1, lab)
        for _ in range(200):
            todo = lab < 0
            if not todo.any():
                break
            acc = np.zeros((nf, nc), np.float32)
            a, b = pairs[:, 0], pairs[:, 1]
            m1, m2 = lab[b] >= 0, lab[a] >= 0
            np.add.at(acc, (a[m1], lab[b][m1]), 1)
            np.add.at(acc, (b[m2], lab[a][m2]), 1)
            fill = todo & (acc.sum(1) > 0)
            if not fill.any():
                break
            lab[fill] = acc[fill].argmax(1)
        lab[lab < 0] = 0
        me.materials.clear()
        for n in names:
            me.materials.append(self.m(n))
        me.polygons.foreach_set('material_index', lab.astype(np.int32))
        me.update()
        share = {n: float((lab == i).mean()) for i, n in enumerate(names)}
        print(f'    paint {self.side}{self.t}: ' + ', '.join(f'{n} {s:.0%}' for n, s in share.items())
              + f' ({how}; {vis.mean():.0%} of the faces seen, {int(small.sum())} in islands)', flush=True)
        return share

    def vshade(self, ob, k=1.6, name='body', slot=None):
        """A TRELLIS model in one of the set's materials (`name`), its light and dark taken from
        the model's own colours: weathering, a carving's grooves, lichen, grain. The colours are
        read against their median, so the material keeps the set's tint:
        base = material colour x (vertex colour / median) ^ k. Group 5's helper (Sarsen, Norse,
        Inca, 2026-12-18): k 2.2 to 2.5 for stone and carved wood. slot None puts the whole model
        in it; slot 0 only vgild's body faces. Over a veined material (mat(veins=...)) the veins
        drown it: give such a part a plain material."""
        me = ob.data
        ca = me.color_attributes.active_color or me.color_attributes[0]
        col = np.empty(len(ca.data) * 4, np.float32)
        ca.data.foreach_get('color', col)                       # linear
        med = np.median(col.reshape(-1, 4)[:, :3], axis=0).clip(0.02, 1)
        m = self.m(name).copy()
        m.name = f'{self.side}{self.t}-{name}-vc'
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
        if slot is None:                                         # the whole model in this material
            me.materials.clear()
            me.materials.append(m)
            me.polygons.foreach_set('material_index', np.zeros(len(me.polygons), np.int32))
        else:                                                    # only one slot (vgild's body, 0)
            me.materials[slot] = m
        me.update()

    # ------------------------------------------------------------ the finished piece
    # ------------------------------------------------------------ ornaments (from the royal and jewel sets)
    def blob(self, c, frame, radii, mat, n=16):
        """an ellipsoid (a carved lobe, a pearl, a drop) at c; frame (T, N, U); radii along them"""
        T, N, U = frame
        a, b, h = radii
        V, F = [], []
        us, vs = n, n // 2
        for j in range(vs + 1):
            th = math.pi * j / vs - math.pi / 2
            for i in range(us):
                ph = 2 * math.pi * i / us
                x, y, z = math.cos(th) * math.cos(ph), math.cos(th) * math.sin(ph), math.sin(th)
                V.append(tuple(c + T * (a * x) + N * (b * y) + U * (h * z)))
        for j in range(vs):
            for i in range(us):
                i2 = (i + 1) % us
                F.append((j * us + i, j * us + i2, (j + 1) * us + i2, (j + 1) * us + i))
        return self.add(make('blob', V, F, [self.m(mat)]))

    def surf(self, h, phi, out=0.0, body='body'):
        """the point on a turned part at height h, angle phi, pushed out by `out`"""
        Pn, N, _, _ = self.frame(h, phi, body)
        return Pn + N * out

    def lobes(self, h, n, a, b, c, mat='body', body='body', phase=0.0, out=0.0, sink=0.78):
        """n carved lobes round a band at height h: each an ellipsoid half sunk into the surface"""
        for k in range(n):
            phi = phase + k * 2 * math.pi / n
            Pn, N, T, U = self.frame(h, phi, body)
            self.blob(Pn + N * (b * (1 - 2 * sink) + out), (T, N, U), (a, b, c), mat)

    def fluted(self, prof, h0, h1, n, depth, mat='body', end=0.012, segs=256):
        """a fluted column between h0 and h1: n concave channels round it (true geometry), each
        rounding off at its ends over `end`; the turned parts above and below meet its rims"""
        hs = [h for h, _ in prof if h0 < h < h1]
        hs = [h0] + hs + [h1]
        V, F = [], []
        for h in hs:
            R = radius(prof, h)
            e = min(1.0, (h - h0) / end, (h1 - h) / end)
            e = e * e * (3 - 2 * e)
            for i in range(segs):
                phi = 2 * math.pi * i / segs
                u = (phi * n / (2 * math.pi)) % 1.0
                d = depth * e * max(0.0, math.sin(math.pi * min(1.0, max(0.0, (u - 0.08) / 0.84)))) ** 0.7
                r = R - d
                V.append((r * math.sin(phi), -r * math.cos(phi), h))
        for j in range(len(hs) - 1):
            for i in range(segs):
                i2 = (i + 1) % segs
                F.append((j * segs + i, j * segs + i2, (j + 1) * segs + i2, (j + 1) * segs + i))
        return self.add(make('flutes', V, F, [self.m(mat)], smooth=True, sharp=60))

    def fluted_body(self, prof, spans, cuts):
        """the turned body (lathe(prof, spans)) with fluted stretches cut into it: cuts
        [(h0, h1, n, depth)], each made by fluted() and spliced between turned parts"""
        edges = [prof[0][0]]
        for a, b, *_ in cuts:
            edges += [a, b]
        edges.append(prof[-1][0])
        parts = [(edges[i], edges[i + 1]) for i in range(0, len(edges), 2)]
        for i, (a, b) in enumerate(parts):
            seg = [(h, r) for h, r in prof if a <= h <= b]
            if seg[0][0] > a:
                seg.insert(0, (a, radius(prof, a)))
            if seg[-1][0] < b:
                seg.append((b, radius(prof, b)))
            self.lathe(seg, [(t, m) for t, m in spans if t > a] or [(1.0, spans[-1][1])], name='body' if i == 0 else f'body{i}',
                       close=(i == 0, i == len(parts) - 1))
        self.bodies['body'] = {'prof': prof, 'sides': 0, 'phase': 0.0}
        for a, b, n, d in cuts:
            self.fluted(prof, a, b, n, d)

    def leaf(self, h0, h1, phi, half_w, mat='gold', depth=0.006, body='body', lean=0.0, vein=True, shape=0.7, nv=24, nu=9):
        """an acanthus leaf raised on a turned part: from h0 up to its tip at h1 at angle phi,
        half_w its half width (heights, round the surface), a central vein; lean bends its tip
        sideways (radians)"""
        V, F = [], []
        R = max(self.r((h0 + h1) / 2, body), 0.02)
        for top in (0, 1):
            for i in range(nv):
                v = i / (nv - 1)
                w = half_w * math.sin(math.pi * min(v, 0.999)) ** shape * (1 - 0.3 * v)
                for j in range(nu):
                    u = -1 + 2 * j / (nu - 1)
                    h = h0 + v * (h1 - h0)
                    ph = phi + (u * w) / R + lean * v ** 2
                    bump = depth * (1 - u * u) ** 0.5 * math.sin(math.pi * min(v, 0.999)) ** 0.3
                    V.append(tuple(self.surf(h, ph, (bump if top else 0.0) - depth * 0.3, body=body)))
        off = nv * nu
        for i in range(nv - 1):
            for j in range(nu - 1):
                a = i * nu + j
                F.append((off + a, off + a + 1, off + a + nu + 1, off + a + nu))
                F.append((a, a + nu, a + nu + 1, a + 1))
        ob = self.add(make('leaf', V, F, [self.m(mat)]))
        if vein:
            self.tube([self.surf(h0 + v * (h1 - h0), phi + lean * v ** 2, depth * 0.9, body=body) for v in np.linspace(0.05, 0.9, 16)],
                   mat, depth * 0.35)
        return ob

    def scroll(self, h, phi, size, mat='gold', wire=0.0035, body='body', turns=1.4, flip=1):
        """a C-scroll of gold wire on a part: a spiral curling in, centred at height h, angle phi"""
        R = max(self.r(h, body), 0.02)
        pts = []
        for t in np.linspace(0, 1, 40):
            a = flip * (2 * math.pi * turns * t)
            rr = size * (1 - 0.75 * t)
            pts.append(self.surf(h + rr * math.sin(a), phi + rr * math.cos(a) / R, wire * 0.4, body=body))
        return self.tube(pts, mat, wire)

    def gold_rows(self, h0, h1, share=0.45, band=0.3, step=0.004, min_len=0.008, sat=90, hue=(8, 34), body='body'):
        """spans for self.lathe read from the picture: each height's middle strip (band x the outline's
        half width either side of the axis) is gold where more than `share` of it is saturated
        yellow-orange; runs shorter than min_len are merged into their neighbours"""
        pic = self.pic
        hsv = cv2.cvtColor(pic.crop, cv2.COLOR_BGR2HSV)
        hs = np.arange(h0, h1 + 1e-9, step)
        lab = []
        for h in hs:
            r = int(round(float(pic.row(h))))
            w = max(2, int(pic.width(h) * pic.px() * band))
            a = int(pic.axis)
            px = hsv[max(r - 1, 0):r + 2, max(a - w, 0):a + w + 1].reshape(-1, 3)
            mk = pic.mask[max(r - 1, 0):r + 2, max(a - w, 0):a + w + 1].reshape(-1) > 0
            px = px[mk]
            g = ((px[:, 0] >= hue[0]) & (px[:, 0] <= hue[1]) & (px[:, 1] >= sat) & (px[:, 2] > 50)).mean() if len(px) else 0
            lab.append('gold' if g > share else body)
        runs = []
        for h, l in zip(hs, lab):
            if runs and runs[-1][1] == l:
                runs[-1][0] = h
            else:
                runs.append([h, l])
        changed = True
        while changed and len(runs) > 1:
            changed = False
            prev = h0
            for i, (top, l) in enumerate(runs):
                if top - prev < min_len:
                    if i + 1 < len(runs):
                        runs.pop(i)
                    else:
                        runs[i - 1][0] = top
                        runs.pop(i)
                    changed = True
                    break
                prev = top
        runs[-1][0] = 1.0
        return [(t, l) for t, l in runs]

    def plate(self, h0, h1, thick, mat='body'):
        """a flat part (a cross, a finial's blade) cut from the picture's outline above height h0
        up to h1, `thick` deep, its edges rounded: built as the outline extruded through y"""
        pic = self.pic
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
        ob = make('plate', V, F, [self.m(mat)], smooth=False)
        bv = ob.modifiers.new('round', 'BEVEL')
        bv.width = min(thick * 0.3, 0.008)
        bv.segments = 3
        ob.modifiers.new('tri', 'TRIANGULATE')          # n-gon caps made safe for the bevel
        ob.modifiers.move(1, 0)
        return self.add(evaluated(ob))
    # ------------------------------------------------------------ more parts (Group 1 sets)
    def tiles(self, h0, h1, n, share, body='body', mat='gold', depth=0.005, phase=None):
        """n square plates standing proud round a band from h0 to h1, each `share` of its pitch wide,
        curved with the part (the enamel foot's gold tiles); the first between front and side"""
        pitch = 2 * math.pi / n
        ph = pitch / 2 if phase is None else phase
        for k in range(n):
            c = ph + k * pitch
            us, vs = 9, 5
            V, F = [], []
            for i in range(us + 1):
                for j in range(vs + 1):
                    phi = c + (i / us - 0.5) * share * pitch
                    h = h0 + (h1 - h0) * j / vs
                    p = self.frame(h, phi, body, out=0.0005)[0]
                    V.append(tuple(p))
            for i in range(us):
                for j in range(vs):
                    a = i * (vs + 1) + j
                    F.append((a, a + vs + 1, a + vs + 2, a + 1))
            ob = make('tile', V, F, [self.m(mat)], outward=False)
            so = ob.modifiers.new('s', 'SOLIDIFY'); so.thickness = depth; so.offset = 1.0
            bv = ob.modifiers.new('b', 'BEVEL'); bv.width = depth * 0.4; bv.segments = 2
            self.add(ob)

    def panel(self, poly, mat, depth=0.006, body='body', back=True, border='gold', wire=0.0045, n=40, phis=None):
        """a flat-faced plate on a part, its front-view outline poly [(x, h)], curved with the part
        (a banner, a shield), with a round wire border; front and back"""
        import numpy as np
        import cv2
        pa = np.array(poly, np.float32)
        xs = [p[0] for p in poly]; hs = [p[1] for p in poly]
        gx = np.linspace(min(xs), max(xs), n); gh = np.linspace(min(hs), max(hs), int(n * (max(hs) - min(hs)) / (max(xs) - min(xs))))
        for flip in (phis if phis is not None else ((0.0, math.pi) if back else (0.0,))):
            V, F, idx = [], [], {}
            def vid(i, j):
                if (i, j) not in idx:
                    phi = self.on_front(gx[i], gh[j], body) + flip
                    idx[(i, j)] = len(V)
                    V.append(tuple(self.frame(gh[j], phi, body, out=0.0005)[0]))
                return idx[(i, j)]
            for i in range(len(gx) - 1):
                for j in range(len(gh) - 1):
                    c = [(gx[i] + gx[i + 1]) / 2, (gh[j] + gh[j + 1]) / 2]
                    if cv2.pointPolygonTest(pa, (float(c[0]), float(c[1])), False) > 0:
                        F.append((vid(i, j), vid(i + 1, j), vid(i + 1, j + 1), vid(i, j + 1)))
            ob = make('panel', V, F, [self.m(mat)], outward=False)
            so = ob.modifiers.new('s', 'SOLIDIFY'); so.thickness = depth; so.offset = -1.0 if math.cos(flip) > 0 else 1.0
            self.add(ob)
            if border:
                pts = []
                for k in range(len(poly)):
                    (x0, h0), (x1, h1) = poly[k], poly[(k + 1) % len(poly)]
                    for u in np.linspace(0, 1, 12, endpoint=False):
                        x, h = x0 + (x1 - x0) * u, h0 + (h1 - h0) * u
                        pts.append(tuple(self.frame(h, self.on_front(x, h, body) + flip, body, out=depth)[0]))
                self.tube(pts, border, wire, closed=True)


    _FLEUR = [(0.0, 1.32), (0.09, 1.2), (0.17, 1.02), (0.19, 0.86), (0.15, 0.72), (0.1, 0.62), (0.22, 0.6),
              (0.36, 0.7), (0.56, 0.84), (0.78, 0.9), (0.95, 0.82), (1.0, 0.66), (0.93, 0.52), (0.8, 0.47), (0.72, 0.54),
              (0.78, 0.62), (0.7, 0.66), (0.55, 0.6), (0.42, 0.5), (0.42, 0.45), (0.46, 0.45), (0.46, 0.35), (0.14, 0.35),
              (0.24, 0.22), (0.38, 0.1), (0.3, 0.0), (0.14, 0.05), (0.05, 0.16), (0.0, 0.2)]

    def fleur(self, h0, h1, half_w, mat, body='body', depth=0.006, phis=None):
        """a fleur-de-lis drawn clean (the picture's is too few pixels to trace), from h0 to h1,
        half_w wide, front and back"""
        s = (h1 - h0) / 1.32
        right = [(x * half_w, h0 + y * s) for x, y in FLEUR]
        left = [(-x, h) for x, h in right[::-1]][1:-1]
        self.panel(right + left, mat, depth=depth, body=body, border=None, n=110, phis=phis)

    def pearl(self, loc, r, mat='gold'):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=20, ring_count=10)
        ob = bpy.context.active_object
        ob.data.materials.append(self.m(mat))
        ob.data.shade_smooth()
        return self.add(ob)

    def cross(self, h0, h1, depth=0.024, mat=None):
        """the king's cross pattee above h0: its front outline from the cut-out extruded `depth`
        thick and bevelled (mat: the set's 'cross' material if it has one, else 'body')"""
        import numpy as np
        import cv2
        pic = self.pic
        m = pic.mask
        r0 = int(pic.row(h0))
        sub = (m > 0).astype(np.uint8)
        sub[r0:, :] = 0
        cs, _ = cv2.findContours(sub * 255, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        c = cv2.approxPolyDP(max(cs, key=cv2.contourArea).astype(np.float32), 0.8, True)[:, 0, :]
        pts = [pic.at(float(py), float(px)) for px, py in c]
        n = len(pts)
        V = [(x, -depth / 2, h) for x, h in pts] + [(x, depth / 2, h) for x, h in pts]
        F = [list(range(n))[::-1], list(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        ob = make('cross', V, F, [self.m(mat or ('cross' if 'cross' in self.mats else 'body'))], smooth=False)
        bv = ob.modifiers.new('b', 'BEVEL'); bv.width = 0.006; bv.segments = 3
        self.add(ob)


    BRP = {
     'wb': dict(foot=(0.012, 0.085, 0.102), bell=(0.268, 0.292), col=0.535, collar=(0.53, 0.625), mitre=(0.62, 0.925), gem=0.765, fin=0.918),
     'bb': dict(foot=(0.012, 0.10, 0.125), bell=(0.262, 0.28), col=0.525, collar=(0.52, 0.625), mitre=(0.62, 0.93), gem=0.775, fin=0.93),
     'wr': dict(foot=(0.012, 0.098, 0.12), base=(0.278, 0.305), tower=(0.30, 0.765), banner=(0.322, 0.43, 0.742, 0.112),
                head=(0.76, 0.785), cup=0.9, notch=0.935),
     'br': dict(foot=(0.012, 0.12, 0.145), base=(0.28, 0.30), tower=(0.295, 0.75), banner=(0.30, 0.40, 0.73, 0.13),
                head=(0.745, 0.77), cup=0.9, notch=0.945),
     'wp': dict(foot=(0.03, 0.105, 0.125), ring=(0.188, 0.215), col=0.575, collar=(0.57, 0.64), ball=0.635, wide=0.29, wide_h=0.13),
     'bp': dict(foot=(0.02, 0.15, 0.178), ring=(0.178, 0.178), col=0.565, collar=(0.56, 0.645), ball=0.64, wide=0.0, wide_h=0.0),
    }

    def done(self):
        """every part joined into one object (materials kept per face)"""
        obs = []
        for o in self.parts:
            try:
                if o.name in bpy.data.objects:
                    obs.append(o)
            except ReferenceError:
                pass
        bpy.ops.object.select_all(action='DESELECT')
        for o in obs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = obs[0]
        if len(obs) > 1:
            bpy.ops.object.join()
        ob = bpy.context.view_layer.objects.active
        ob.name = f'{self.side}{self.t}'
        return ob


def walk(sk, min_px=6):
    """a one-pixel skeleton as polylines [(col, row)] walked from end to end (and round loops),
    longest first"""
    sk = sk.astype(bool)
    H, W = sk.shape
    nb = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]

    def around(r, c):
        return [(r + dr, c + dc) for dr, dc in nb if 0 <= r + dr < H and 0 <= c + dc < W and sk[r + dr, c + dc]]
    seen = set()
    lines = []
    pts = list(zip(*np.nonzero(sk)))
    deg = {p: len(around(*p)) for p in pts}
    starts = [p for p in pts if deg[p] == 1] + [p for p in pts if deg[p] >= 3] + pts
    for s0 in starts:
        for first in around(*s0):
            if (s0, first) in seen or (first, s0) in seen:
                continue
            line = [s0, first]
            seen.add((s0, first))
            cur, prev = first, s0
            while deg.get(cur, 0) == 2:
                nxt = [q for q in around(*cur) if q != prev and (cur, q) not in seen and (q, cur) not in seen]
                if not nxt:
                    break
                seen.add((cur, nxt[0]))
                prev, cur = cur, nxt[0]
                line.append(cur)
                if cur == s0:
                    break
            if len(line) >= min_px:
                lines.append([(float(c), float(r)) for r, c in line])
    lines.sort(key=len, reverse=True)
    return lines


def silhouette(prof, pic, segs=240, sub=3, lo=None, hi=None):
    """the half width (heights) of a turned profile seen from the picture's tilted camera, in
    quarter rows of the picture (index = 4 x row): each quarter row the widest the surface
    reaches within half a row of it, as a row of the cut-out counts its pixels. lo, hi: the
    profile is part of a piece and only stands for heights lo..hi (its closing faces left out)"""
    P = np.array(prof, float)
    t = np.linspace(0, 1, sub, endpoint=False)
    hh = (P[:-1, 0, None] * (1 - t) + P[1:, 0, None] * t).ravel()
    rr = (P[:-1, 1, None] * (1 - t) + P[1:, 1, None] * t).ravel()
    hh, rr = np.append(hh, P[-1, 0]), np.append(rr, P[-1, 1])
    ph = np.linspace(0, np.pi, segs)
    X = rr[:, None] * np.sin(ph)[None]
    Y = -rr[:, None] * np.cos(ph)[None]
    rows = pic.row(hh[:, None], Y) * 4.0
    n = pic.mask.shape[0] * 4 + 8
    out = np.zeros(n)
    ri = np.clip(np.round(rows).astype(int), 0, n - 1)
    np.maximum.at(out, ri.ravel(), np.abs(X * pic.scale(Y)).ravel())
    # a row of pixels covers +-2 quarter rows
    from scipy.ndimage import maximum_filter1d
    return maximum_filter1d(out, 5)


# ---------------------------------------------------------------------------- check renders
def studio(tilt, height=1.0, res=720, aspect=0.75, eye=None):
    """camera (orthographic, looking down `tilt` radians; or with eye = (distance, height) a near
    one looking level, its view shifted to the piece) and a soft studio light like a product
    picture's: a big warm key from the upper left, a fill from the right, two rims behind"""
    sc = bpy.context.scene
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cz = 0.5 * height
    if eye:
        D, e = eye
        cam.data.type = 'PERSP'
        cam.data.sensor_fit = 'VERTICAL'
        cam.data.sensor_height = 36.0
        view = 1.18 * height                          # the view's height on the axis's plane
        cam.data.lens = D * 36.0 / view
        cam.data.shift_y = (cz - e * height) / view / max(1.0, aspect)
        cam.location = (0.0, -D * height, e * height)
        cam.rotation_euler = (math.pi / 2, 0.0, 0.0)
    else:
        cam.data.type = 'ORTHO'
        cam.data.ortho_scale = 1.18 * height
        d = 20.0
        cam.location = (0.0, -d * math.cos(tilt), cz + d * math.sin(tilt))
        cam.rotation_euler = (math.pi / 2 - tilt, 0.0, 0.0)
    cam.data.clip_end = 100
    w = bpy.data.worlds.new('studio')
    sc.world = w
    nt = w.node_tree
    bg = nt.nodes['Background']
    # a vertical gradient: a lighter ceiling, a dark floor (gold and glaze reflect it)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.3
    ramp.color_ramp.elements[0].color = (0.09, 0.06, 0.035, 1)      # a warm polished table below
    ramp.color_ramp.elements[1].position = 0.52
    ramp.color_ramp.elements[1].color = (1.0, 0.75, 0.45, 1)         # a warm bright room above: polished gold shows it
    mapr = nt.nodes.new('ShaderNodeMapRange')
    mapr.inputs['From Min'].default_value = -1
    mapr.inputs['From Max'].default_value = 1
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], mapr.inputs['Value'])
    nt.links.new(mapr.outputs['Result'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 1.0

    def light(name, kind, energy, size, loc, colour=(1, 1, 1)):
        L = bpy.data.lights.new(name, kind)
        L.energy = energy
        L.color = colour
        if kind == 'AREA':
            L.size = size
        ob = bpy.data.objects.new(name, L)
        sc.collection.objects.link(ob)
        ob.location = loc
        # aim at the piece's middle
        dvec = Vector((0, 0, cz)) - Vector(loc)
        ob.rotation_euler = dvec.to_track_quat('-Z', 'Y').to_euler()
        ob.visible_camera = False
        return ob
    # set against the owner's Royal Navy lineup (2026-12-11, colour by colour where the model has
    # each material): a strong warm key, little fill, so marble keeps its shading as the pictures'
    light('key', 'AREA', 1000, 3.0, (-3.0, -3.5, 3.2), (1.0, 0.86, 0.7))
    light('fill', 'AREA', 60, 3.0, (3.5, -3.0, 1.2), (1.0, 0.9, 0.8))
    light('rimL', 'AREA', 400, 1.2, (-2.2, 2.6, 2.2), (1.0, 0.9, 0.78))
    light('rimR', 'AREA', 400, 1.2, (2.4, 2.4, 2.0), (1.0, 0.9, 0.78))
    light('top', 'AREA', 40, 2.0, (0.0, -0.5, 4.0))
    light('bounce', 'AREA', 40, 4.0, (0.0, -2.0, -1.5), (1.0, 0.8, 0.55))
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 48
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 8
    sc.cycles.transmission_bounces = 8
    sc.cycles.glossy_bounces = 6
    sc.render.resolution_x = int(res * aspect)
    sc.render.resolution_y = res
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = -0.7
    return cam


def render(path, tilt, res=720, aspect=0.75, view=None, eye=None):
    """the scene's piece rendered from the picture's camera to path (RGBA png); returns the
    camera's (ortho scale, centre height, resolution) for mapping. view: the colour management
    to use instead of AgX Medium High Contrast, {'view': 'Standard', 'look': 'None', 'exposure':
    -0.5} (a set module's VIEW): AgX turns bright saturated light (a glowing amber window) toward
    white and peach, Standard keeps its colour."""
    cam = studio(tilt, 1.0, res, aspect, eye)
    sc = bpy.context.scene
    if view:
        sc.view_settings.view_transform = view.get('view', sc.view_settings.view_transform)
        sc.view_settings.look = view.get('look', 'None')
        sc.view_settings.exposure = view.get('exposure', 0.0)
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return 1.18, 0.5, (sc.render.resolution_x, sc.render.resolution_y)


def check(pic, path, tilt, out_path=None, label='', view=1.18, centre=0.5):
    """the render at path (from render()) beside the picture's cut-out at the same scale, the two
    outlines over each other, and their IoU. The picture is laid on the render by the camera:
    its heights at the render's scale (view: the render's height in piece heights, centre: the
    height the camera centres on), its foot row on the foot's, its axis on the middle, so a part
    made too short (a finial, a cross) shows as a miss where it is and does not stretch the rest.
    The axis and the foot row are read to a pixel or so: the picture may slide a few of the
    render's pixels each way to where it fits best."""
    rgba = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    alpha = rgba[..., 3] > 127
    pm = pic.mask > 0
    W, H = rgba.shape[1], rgba.shape[0]
    ppu = H / view                                   # render pixels per height (on the axis's plane)
    k = ppu / pic.px()
    c0 = centre if pic.eye else centre * math.cos(pic.tilt)
    tx = W / 2 - pic.axis * k
    ty = H / 2 - (pic.bot / pic.px() + pic.ends()[0] - c0) * ppu
    best = None
    pm8 = pm.astype(np.uint8) * 255
    for dy in np.arange(-3.0, 3.5, 0.5):
        for dx in np.arange(-4.0, 4.5, 0.5):
            M_ = np.float32([[k, 0, tx + dx], [0, k, ty + dy]])
            pmask = cv2.warpAffine(pm8, M_, (W, H), flags=cv2.INTER_LINEAR) > 127
            iou = (alpha & pmask).sum() / max((alpha | pmask).sum(), 1)
            if best is None or iou > best[0]:
                best = (iou, M_, pmask)
    iou, M_, pmask = best
    pimg = cv2.warpAffine(pic.crop, M_, (W, H), flags=cv2.INTER_CUBIC, borderValue=(40, 40, 40))
    bgc = np.array([40, 40, 40], np.float32)
    a = rgba[..., 3:4].astype(np.float32) / 255
    rend = (rgba[..., :3].astype(np.float32) * a + bgc * (1 - a)).astype(np.uint8)
    pimg[~pmask] = (40, 40, 40)
    ov = np.full((H, W, 3), 40, np.uint8)
    ov[alpha & pmask] = (200, 200, 200)
    ov[alpha & ~pmask] = (60, 60, 230)
    ov[~alpha & pmask] = (230, 120, 40)
    tile = np.hstack([pimg, rend, ov])
    cv2.putText(tile, f'{label} IoU {iou:.3f}', (12, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2)
    if out_path:
        cv2.imwrite(out_path, tile)
    return iou, tile


def misses(tile, step=0.04, top_n=4):
    """where a check's outlines part (from check()'s tile): per band of height `step`, the share
    of the two outlines' union that only the model covers (red) and only the picture covers
    (blue), each split left/right of the axis; the `top_n` worst bands, worst first. A band
    that is all red or all blue on both sides is a width or height to fix; one side only, a lean
    or an axis; red and blue together, a shape (a point too high, a flare too late)."""
    W = tile.shape[1] // 3
    ov = tile[:, 2 * W:]
    red = (ov == (60, 60, 230)).all(-1)
    blue = (ov == (230, 120, 40)).all(-1)
    grey = (ov == (200, 200, 200)).all(-1)
    U = max(int(red.sum() + blue.sum() + grey.sum()), 1)
    rows = np.nonzero(red | blue | grey)[0]
    if not len(rows):
        return []
    top, bot = rows.min(), rows.max()
    cx = W // 2
    out = []
    for h0 in np.arange(0.0, 1.0, step):
        sl = slice(max(int(bot - (h0 + step) * (bot - top)), 0), int(bot - h0 * (bot - top)) + 1)
        r_, b_ = red[sl], blue[sl]
        out.append((round(float(h0), 3), round(float(h0 + step), 3),
                    100 * r_[:, :cx].sum() / U, 100 * r_[:, cx:].sum() / U,
                    100 * b_[:, :cx].sum() / U, 100 * b_[:, cx:].sum() / U))
    out.sort(key=lambda b: -sum(b[2:]))
    return [b for b in out[:top_n] if sum(b[2:]) > 0.05]


# ---------------------------------------------------------------------------- command line
def ruler(path, out, tilt=0.0, scale=3.0):
    """the cut-out at path enlarged with a height ruler (every 0.01, labelled every 0.05) drawn
    for the side contour, its axis, and x ticks every 0.05: read band heights and widths off it.
    Things on the front of a part show lower than the ruler by radius x sin(tilt): Piece.seen()
    turns such a reading into the true height."""
    pic = Pic(path, tilt)
    img = cv2.resize(pic.crop, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    W = img.shape[1]
    canvas = np.full((img.shape[0], W + 90, 3), 30, np.uint8)
    canvas[:, 90:] = img
    for i in range(0, 101):
        y = int(round(float(pic.row(i / 100)) * scale))
        if 0 <= y < canvas.shape[0]:
            big = i % 5 == 0
            cv2.line(canvas, (90 - (22 if big else 10), y), (90 + (W if big else 0), y), (90, 255, 90) if big else (60, 160, 60), 1)
            if big:
                cv2.putText(canvas, f'{i / 100:.2f}', (4, y + 5), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (120, 255, 120), 1)
    ax = int(round(pic.axis * scale)) + 90
    cv2.line(canvas, (ax, 0), (ax, canvas.shape[0]), (255, 120, 60), 1)
    for k in range(-8, 9):
        x = int(round(pic.col(k * 0.05) * scale)) + 90
        cv2.line(canvas, (x, canvas.shape[0] - (18 if k % 2 == 0 else 10)), (x, canvas.shape[0]), (255, 160, 90), 1)
    cv2.imwrite(out, canvas)


def cutmask(path, out=None, keep=None):
    """a -mask.png for a picture of one piece standing in the middle (a detail picture, a hero):
    Segment Anything (ViT-B, cached) prompted with points down the middle and the four corners as
    background, small holes filled. keep: holes of at least this many pixels stay open (a
    tulip's or a crown's real openings, which the background shows through). Check it by eye
    before use."""
    os.environ.setdefault('SAM_REPO', 'Xenova/sam-vit-base')
    import sam
    img = cv2.imread(path)
    H, W = img.shape[:2]
    m = sam.cut(img, pos=[(W // 2, int(H * 0.5)), (W // 2, int(H * 0.72))],
                neg=[(4, 4), (W - 5, 4), (4, H - 5), (W - 5, H - 5)])
    m = (m > 127).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(1 - m, connectivity=4)
    for i in range(1, n):
        x_, y_, w_, h_, a_ = st[i]
        if a_ < 0.002 * H * W and x_ > 0 and y_ > 0 and x_ + w_ < W and y_ + h_ < H and not (keep and a_ >= keep):
            m[lab == i] = 1
    out = out or os.path.splitext(path)[0] + '-mask.png'
    cv2.imwrite(out, m * 255)
    return out


def close_holes(bm):
    """close every hole of a generated model (a bmesh), so the game skin (blpack.py's voxel remesh)
    has an inside. holes_fill first; a hole it skips (it skipped a long slit where TRELLIS's grid
    had cut a toadstool's wide base flat, and that pawn reached the game as flakes, 2026-12-18) is
    fanned to its middle, which always closes. Returns (open edges found, holes fanned)."""
    rest = [e for e in bm.edges if e.is_boundary]
    if not rest:
        return 0, 0
    bmesh.ops.holes_fill(bm, edges=rest)
    left = {e for e in bm.edges if e.is_boundary}
    fans = 0
    while left:
        e0 = left.pop()
        grp, stack = [e0], [e0]
        while stack:
            for v in stack.pop().verts:
                for g in v.link_edges:
                    if g in left:
                        left.discard(g)
                        grp.append(g)
                        stack.append(g)
        vs = list({v for e in grp for v in e.verts})
        c = bm.verts.new(sum((v.co for v in vs), Vector()) / len(vs), vs[0])     # vs[0]'s colours
        for e in grp:
            la = e.link_loops[0]                  # the edge as its face runs it, a -> b
            lb = la.link_loop_next
            f = bm.faces.new((lb.vert, la.vert, c))
            f.material_index, f.smooth = la.face.material_index, la.face.smooth
            for nl, src in zip(f.loops, (lb, la, la)):
                nl.copy_from(src)                 # corner colours and UVs
        fans += 1
    return len(rest), fans


# the yaw (degrees) at which a Tripo model, as imported, faces the picture's camera: Tripo builds
# the model looking the way its input picture looks (glTF +Z), which the import turns to -Y, the
# side the picture camera stands on. Piece.tripo() keeps the fitting yaw nearest this one.
TRIPO_FRONT = 0


GLTF_TRANSFORM = '@gltf-transform/cli@4.1.1'     # npm, fetched by npx on first use


def plain_glb(path):
    """the GLB itself, or, when its geometry is Draco or meshopt compressed (this Blender has
    neither decoder and refuses such a file), a decoded copy made by glTF-Transform's `copy`
    (which decodes and writes plain buffers), kept beside it as <name>.plain.glb"""
    import json
    import struct
    import subprocess
    with open(path, 'rb') as f:
        head = f.read(20)
        if head[:4] != b'glTF':
            return path
        js = json.loads(f.read(struct.unpack('<I', head[12:16])[0]))
    if not {'KHR_draco_mesh_compression', 'EXT_meshopt_compression'} & set(js.get('extensionsUsed', [])):
        return path
    out = os.path.splitext(path)[0] + '.plain.glb'
    if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(path):
        subprocess.run(['npx', '--yes', GLTF_TRANSFORM, 'copy', path, out + '.part.glb'], check=True,
                       stdout=subprocess.DEVNULL)
        os.replace(out + '.part.glb', out)
    return out


def import_glb(path, name='tripo'):
    """a GLB (Tripo's model) as one mesh object with its materials, stood on its foot (z 0),
    1 tall, the foot's middle on the axis"""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=plain_glb(path))
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == 'MESH']
    for o in meshes:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
    for o in new:
        if o.type != 'MESH':
            bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    me = ob.data
    n = len(me.vertices)
    V = np.empty(n * 3)
    me.vertices.foreach_get('co', V)
    V = V.reshape(n, 3)
    z0, z1 = V[:, 2].min(), V[:, 2].max()
    H = z1 - z0
    low = V[:, 2] < z0 + 0.03 * H
    cx = (V[low, 0].min() + V[low, 0].max()) / 2
    cy = (V[low, 1].min() + V[low, 1].max()) / 2
    V = (V - [cx, cy, z0]) / H
    me.vertices.foreach_set('co', V.ravel())
    me.update()
    return ob


def turntable(path, out, views=(0, 90, 180, 270), res=640, tilt=8.0):
    """a Tripo model judged before finishing: rendered in the studio from the front, both sides
    and the back (yaw in degrees as it came from Tripo), side by side in one picture"""
    reset()
    ob = import_glb(path)
    ob.rotation_mode = 'XYZ'                      # glTF objects come in turning by quaternion
    tiles = []
    tmp = os.environ.get('BL_TMP', '/tmp/bl-check')
    os.makedirs(tmp, exist_ok=True)
    for i, yaw in enumerate(views):
        ob.rotation_euler = (0.0, 0.0, math.radians(yaw))
        if i == 0:
            studio(math.radians(tilt), 1.0, res, 0.75)
        sc = bpy.context.scene
        sc.render.filepath = os.path.join(tmp, f'turn-{i}.png')
        bpy.ops.render.render(write_still=True)
        im = cv2.imread(sc.render.filepath, cv2.IMREAD_UNCHANGED)
        a = im[:, :, 3:4].astype(np.float32) / 255
        bg = np.full_like(im[:, :, :3], 128)
        tile = (im[:, :, :3] * a + bg * (1 - a)).astype(np.uint8)
        cv2.putText(tile, f'{yaw}', (8, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2)
        tiles.append(tile)
    cv2.imwrite(out, np.hstack(tiles), [cv2.IMWRITE_JPEG_QUALITY, 90])
    print(out)


def tripo_path(mod, side, t):
    """where tripo.py left this piece's model: the module's TRIPO folder, <side>-<type>/model.glb"""
    d = getattr(mod, 'TRIPO', None)
    return os.path.join(d, f'{side}-{t}', 'model.glb') if d else None


def main():
    if sys.argv[1] == 'ruler':
        ruler(sys.argv[2], sys.argv[3], float(sys.argv[4]) if len(sys.argv) > 4 else 0.0)
        return
    if sys.argv[1] == 'turntable':           # bl.py turntable MODEL.glb OUT.jpg: front, sides, back
        turntable(sys.argv[2], sys.argv[3])
        return
    if sys.argv[1] == 'mask':
        args = sys.argv[2:]
        keep = None
        if '--keep' in args:                 # bl.py mask PIC... --keep 12: holes of 12 px or more stay open
            i = args.index('--keep')
            keep = int(args[i + 1])
            args = args[:i] + args[i + 2:]
        for p_ in args:
            print(cutmask(p_, keep=keep))
        return
    mod_name, out = sys.argv[1], sys.argv[2]
    os.chdir(os.path.dirname(os.path.dirname(M)))      # apps/web-prototype
    sys.path.insert(0, os.path.join(M, 'sets'))
    mod = importlib.import_module('sets.' + mod_name)
    types = sys.argv[3] if len(sys.argv) > 3 else ''.join(t for t in 'kqbnrp' if t in mod.MODELS or any(k[1:] == t for k in mod.MODELS))
    sides = sys.argv[4] if len(sys.argv) > 4 else 'wb'
    tilts = getattr(mod, 'TILT', 0.0)
    eye = getattr(mod, 'EYE', None)            # a near camera (distance, height) instead of TILT
    tiles, scores = [], []
    tmp = os.environ.get('BL_TMP', '/tmp/bl-check')
    os.makedirs(tmp, exist_ok=True)
    for side in sides:
        for t in types:
            fn = mod.MODELS.get(side + t) or mod.MODELS.get(t)
            if not fn:
                continue
            reset()
            dpath = [os.path.join(getattr(mod, 'DETAIL', '') or '/nonexistent', f'{side}-{t}{e}') for e in ('.png', '.jpg')]
            dpath = [d_ for d_ in dpath if os.path.exists(d_) and os.path.exists(os.path.splitext(d_)[0] + '-mask.png')]
            eye_ = eye.get(side + t, eye.get(side)) if isinstance(eye, dict) else eye     # per side, or side+type ('wp': None: TILT)
            tilt = (tilts.get(side + t, tilts.get(side, 0.0)) if isinstance(tilts, dict) else tilts)
            pic = Pic(os.path.join(mod.PICS, f'{side}-{t}.png'), tilt, detail=dpath[0] if dpath else None,
                      straighten=getattr(mod, 'STRAIGHTEN', False), turned=t != 'n' and getattr(mod, 'TURNED', True),
                      eye=eye_)
            P = Piece(pic, mod.MATS[side], side, t)
            P.tripo_path = tripo_path(mod, side, t)
            try:
                fn(P)
            except Exception as e:                 # a figure whose free-model shape is not made yet
                if type(e).__name__ != 'Missing':
                    raise
                print(f'{side}{t}: its figure shape is queued ({e}); make it with '
                      f'~/.cache/chackmate/pv/bin/python tools/model/tsg.py (about 4 to 13 minutes), then run again')
                continue
            P.done()
            path = os.path.join(tmp, f'{mod_name}-{side}{t}.png')
            render(path, math.radians(tilt), view=getattr(mod, 'VIEW', None), eye=eye_)
            iou, tile = check(pic, path, math.radians(tilt), label=f'{side}{t}')
            scores.append((side + t, iou))
            tiles.append(cv2.resize(tile, (int(tile.shape[1] * 560 / tile.shape[0]), 560)))
            print(side + t, f'IoU {iou:.3f}', flush=True)
            for h0, h1, rl, rr, bl_, br in misses(tile):
                print(f'    h {h0:.2f}-{h1:.2f}: model only {rl + rr:.2f}% (L {rl:.2f} R {rr:.2f}), '
                      f'picture only {bl_ + br:.2f}% (L {bl_:.2f} R {br:.2f})', flush=True)
    if tiles:
        W = max(t.shape[1] for t in tiles)
        tiles = [np.pad(t, ((0, 0), (0, W - t.shape[1]), (0, 0))) for t in tiles]
        cv2.imwrite(out, np.vstack(tiles), [cv2.IMWRITE_JPEG_QUALITY, 90])
    print(' '.join(f'{k} {v:.3f}' for k, v in scores))


if __name__ == '__main__':
    main()
