"""Modelled shapes for sculpted sets: crisp turned pieces (rooks, pawns, queens' bodies, plinths)
made as volumes in the same frame and scale as tsg.py's, so sculpt.py fits, meshes and paints
them exactly as it does the shapes the free model makes from a picture.

Why: the owner's designs for the glass sets (Light and Void first) are machined pieces, true round
plinths, sharp battlements, clean flutes. The free model gives soft, melted versions of them. A
turned piece drawn from its own profile keeps every edge.

A set module uses it like this:

    from sets import _lathe
    MODELS = {'r': rook}            # (side+type or type) -> function returning a volume
    def refs():
        return _lathe.install(hero.refs(...), MODELS)

`install` makes tsg.volume hand back the modelled volume for those pieces' pictures; every other
piece still comes from the free model. A volume is float32, > 0 inside, axes (depth, up, across),
about half a unit a cell near the surface (as the free model's are)."""
import numpy as np

import tsg

N = 360          # cells from the foot of a piece to its top


class Shape:
    """a grid over a piece standing on its foot: h (0 at the foot, 1 at the top), rho (distance
    from the axis, in heights), phi (angle round the axis, 0 facing the viewer) for every cell"""

    def __init__(self, rmax, n=N):
        pad = 6
        a = int(np.ceil(rmax * n)) + pad
        d = np.arange(-a, a + 1, dtype=np.float32) / n
        u = (np.arange(-pad, n + pad + 1, dtype=np.float32)) / n
        self.D, self.U, self.A = np.meshgrid(d, u, d, indexing='ij')
        self.h = self.U
        self.rho = np.hypot(self.D, self.A)
        # the face the game turns toward the player is +depth (a test gem set at phi 0 with
        # -depth as the front came out on the piece's back); seen from there, across runs
        # right to left
        self.phi = np.arctan2(-self.A, self.D)
        self.n = n
        self.inside = np.zeros(self.h.shape, bool)
        self.label = np.zeros(self.h.shape, np.int8)     # 0 body, 1 gold, 2 glow (see PALETTE)
        self.heat = np.zeros(self.h.shape, np.float32)   # how bright the glow is: 0 its rim, 1 its heart

    def paint(self, where, label):
        """the material of the cells where: 0 body, 1 gold, 2 glow (a glow is brightest at its
        heart, deepest amber at its rim, as light through a slot is)"""
        self.label[where] = label
        if label == 2:
            from scipy.ndimage import distance_transform_edt, binary_erosion
            # how far into the glowing patch, across the surface: measured on the patch itself
            d = distance_transform_edt(where)
            self.heat[where] = np.maximum(self.heat[where], np.clip(d[where] / (0.02 * self.n), 0, 1) ** 1.4)
        return self

    def lathe(self, prof):
        """add the solid of revolution of prof: [(h, r), ...] radius r at height h, straight between"""
        hs, rs = np.array(prof, np.float32).T
        R = np.interp(self.h, hs, rs, left=-1, right=-1)
        self.inside |= (self.rho <= R) & (self.h >= hs[0]) & (self.h <= hs[-1])
        return self

    def cut(self, where):
        self.inside &= ~where
        return self

    def add(self, where):
        self.inside |= where
        return self

    def ring_gaps(self, n, width, offset=0.0):
        """True in n wedges round the axis, each width radians wide, the first centred at offset"""
        p = np.mod(self.phi - offset + np.pi / n, 2 * np.pi / n) - np.pi / n
        return np.abs(p) < width / 2

    def volume(self):
        """the signed distance (cells, halved: the free model's slope), > 0 inside"""
        from scipy.ndimage import distance_transform_edt, gaussian_filter
        occ = self.inside
        d_in = distance_transform_edt(occ)
        d_out = distance_transform_edt(~occ)
        v = np.where(occ, d_in - 0.5, -(d_out - 0.5))
        # near the surface the value is the smoothed solid (a cell-stepped distance leaves fine
        # ridges, like contour lines, on a turned surface); further out the distance itself
        sm = (gaussian_filter(occ.astype(np.float32), 1.1) - 0.5) * 4.0
        v = np.where(np.abs(v) < 2.5, sm, v) * 0.5
        return np.clip(v, -16, 16).astype(np.float32)


    def labels(self):
        """each cell's material, the inside's carried out to the cells round it (a surface point
        takes the material of the solid it lies on)"""
        from scipy.ndimage import distance_transform_edt
        i = distance_transform_edt(~self.inside, return_distances=False, return_indices=True)
        return self.label[i[0], i[1], i[2]], self.heat[i[0], i[1], i[2]]


_BUILT = {}
_SHAPES = set()     # the grids of modelled pieces: their camera faces them squarely


def _shape(fn, r):
    k = tsg.key(tsg.square(r.crop, r.mask)[0])
    if k not in _BUILT:
        S = fn(r)
        _BUILT[k] = (S.volume(), S.labels())
        _SHAPES.add(_BUILT[k][0].shape)
    return _BUILT[k]


SNAP = 'snap'    # MODELS value: keep the free model's shape, but paint it in the set's clean materials


def snap(P, col, ok, pal):
    """the pictures' colours on a free-model shape, each point set to the nearest of the set's
    materials (body, gold, light) by its hue and brightness, and the choice evened out over its
    neighbours (a picture's gold, painted on a soft shape, smears; snapped, it is a clean inlay)"""
    import cv2
    from scipy.spatial import cKDTree
    pal = np.array(pal, np.float32)
    hsv = cv2.cvtColor(np.clip(col, 0, 255).astype(np.uint8)[None], cv2.COLOR_BGR2HSV)[0].astype(np.float32)
    h, sat, val = hsv[:, 0], hsv[:, 1] / 255, hsv[:, 2] / 255
    ph = cv2.cvtColor(pal.astype(np.uint8)[None], cv2.COLOR_BGR2HSV)[0].astype(np.float32)
    glow_h = ph[2, 0]

    def hd(a, b):
        d = np.abs(a - b)
        return np.minimum(d, 180 - d)
    # a warm light shares gold's hue: there only the brightest is light; a cool light is any blue
    warm = 6 < glow_h < 34
    v0 = 0.6 if warm else 0.38
    light = (hd(h, glow_h) < 16) & (sat > 0.4) & (val > v0)
    gold = ~light & (h > 8) & (h < 32) & (sat > 0.35) & (val > 0.3)
    lab = np.where(light, 2, np.where(gold, 1, 0))
    nb = cKDTree(P).query(P, k=25)[1]
    votes = np.stack([(lab[nb] == c).sum(1) for c in range(3)], 1)
    lab = votes.argmax(1)
    out = pal[lab].copy()
    g = lab == 2
    t = np.clip((val[g] - v0) / (1 - v0), 0, 1)[:, None]
    out[g] = pal[3] * (1 - t) + pal[2] * t
    return out, np.ones(len(P), bool)


_PAL = []        # every modelled set's palette: its colours mark the modelled surface in an atlas
# the finish of each material: (roughness, metalness, glow) for body, gold and light
FINISH = [(0.08, 0.0, 0.0), (0.16, 1.0, 0.0), (0.3, 0.0, 0.85)]


def install(refs, models, palette):
    """refs with tsg.volume taught to give the modelled volume for each piece in models
    ({'r': fn} or {'wr': fn}; fn(ref) -> Shape), and sculpt.paint taught to colour those pieces
    from their Shape's materials, {side: [body, gold, glow] BGR}, not from their pictures (a
    picture of a machined piece smears on its true shape; its design is clean porcelain, gold and
    light). Returns refs."""
    import sculpt
    for p in palette.values():
        if p not in _PAL:
            _PAL.append(p)
    mine = {}
    for s in refs:
        for t, r in refs[s].items():
            fn = models.get(s + t, models.get(t))
            if fn:
                mine[id(r.crop)] = (fn, r)
                _KEYS[tsg.key(tsg.square(r.crop, r.mask)[0])] = (fn, r, palette[s])
    if not getattr(tsg.volume, 'lathe', False):
        plain = tsg.volume

        def volume(crop, mask, seed=tsg.SEED):
            hit = volume.mine.get(id(crop))
            if hit and hit[0] is not SNAP:
                fn, r = hit
                return _shape(fn, r)[0], ((0, 1), (0, 1), (0, 1)), None
            return plain(crop, mask, seed)
        volume.lathe = True
        volume.mine = {}
        tsg.volume = volume
    tsg.volume.mine.update(mine)
    if not getattr(sculpt.paint, 'lathe', False):
        plain_pic, plain_paint = sculpt.Picture.__init__, sculpt.paint

        def pic_init(self, solid, *a, **k):
            plain_pic(self, solid, *a, **k)
            self.solid = solid

        def paint(P, N, pictures, *a, **k):
            hit = _KEYS.get(getattr(pictures[0], 'key', None))
            if not hit:
                return plain_paint(P, N, pictures, *a, **k)
            fn, r, pal = hit
            if fn is SNAP:
                return snap(P, *plain_paint(P, N, pictures, *a, **k), pal)
            lab, heat = _shape(fn, r)[1]
            idx = np.rint(pictures[0].solid.index(np.asarray(P, np.float64))).astype(int)
            for a_ in range(3):
                idx[a_] = np.clip(idx[a_], 0, lab.shape[a_] - 1)
            L = lab[idx[0], idx[1], idx[2]]
            hh = heat[idx[0], idx[1], idx[2]][:, None]
            pal = np.array(pal, np.float32)
            col = pal[np.minimum(L, 2)]
            # a glow runs from its rim colour (pal[3], deeper) to its heart (pal[2])
            g = L == 2
            col[g] = pal[3] * (1 - hh[g]) + pal[2] * hh[g]
            return col, np.ones(len(P), bool)
        plain_mat = sculpt.materials

        def materials(col, look):
            """the set's own look everywhere, then the modelled surface's own finish: glazed
            body, polished gold, and light that shines (its colour is its glow)"""
            c, mr, g = plain_mat(col, look)
            src = col.astype(np.float32)
            for p in _PAL:
                p = np.array(p, np.float32)
                for i in range(3):
                    if i < 2:
                        hit = np.abs(src - p[i]).max(2) < 1.5
                    else:
                        # a glow lies between its rim colour and its heart
                        a, b = p[3], p[2]
                        ab = b - a
                        t = np.clip(((src - a) * ab).sum(2) / max(float((ab * ab).sum()), 1e-6), 0, 1)
                        hit = np.abs(src - (a + t[..., None] * ab)).max(2) < 1.5
                    if not hit.any():
                        continue
                    r_, m_, e_ = FINISH[i]
                    c[hit] = col[hit]
                    mr[hit, 1] = int(r_ * 255)
                    mr[hit, 0] = int(m_ * 255)
                    if e_:
                        g[hit] = np.clip(src[hit] * e_, 0, 255).astype(np.uint8)
            return c, mr, g
        plain_cam = sculpt.find_camera

        def find_camera(solid, mask, span=35, el=(-6, 30), log=None):
            # a modelled piece stands as it was drawn: its front faces the picture, so the
            # camera is only raised, not turned (a turn would set a blade where a gem should be)
            if solid.v.shape in _SHAPES:
                span = 0
            return plain_cam(solid, mask, span, el, log)
        sculpt.find_camera = find_camera
        sculpt.Picture.__init__ = pic_init
        paint.lathe = True
        sculpt.paint = paint
        sculpt.materials = materials
    return refs


_KEYS = {}
