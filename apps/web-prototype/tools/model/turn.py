"""Modelled pieces for sculpted sets: crisp turned, squared and faceted shapes made as volumes in the
frame sculpt.py meshes and paints, so they stand in a set beside pieces the free model makes from
pictures (a knight's head, a figure) and go through the same build.

Why: the owner's designs are machined pieces, true round plinths, sharp battlements, crisp gold
bands. The free model gives soft, melted versions of them (Light and Void, 10 Dec: "only 10%
there"). A piece drawn from its own outline keeps every edge, and its paint is its materials
(glazed body, polished gold, gems, light), not a picture smeared over its shape.
The grid, its lathe and its labelled materials follow group 3's (Light and Void's _lathe.py);
this is the shared copy, with the outline traced from the hero picture and the build hooks
native in sculpt.py.

A set module that models some of its pieces:

    import turn
    SCULPT = True
    MODELS = {'r': rook, 'wq': queen, 'bq': dark_queen}     # type or side+type -> fn(ref) -> Shape
    MATERIALS = {'w': [turn.mat((222, 230, 238), 'porcelain'), turn.mat((60, 150, 214), 'gold')],
                 'b': [...]}                                 # per side: one entry a label, BGR

and every piece MODELS does not list comes from the free model as before. A model function gets
the piece's hero picture (kit.Ref, outline and height) and returns a Shape. A piece can also
stand the free model's part on a modelled base (Shape.free: a horse's head on a crisp plinth),
painted from its pictures:

    def rook(r):
        S = turn.Shape.like(r)                   # a grid as wide as the piece's outline needs
        S.lathe(turn.trace(r, 0.0, 0.23), sides=4)       # the outline, squared below 0.23
        S.lathe(turn.trace(r, 0.22, 0.78))               # turned above
        S.paint(S.band(0.0, 0.06) | S.band(0.35, 0.38), 1)   # gold
        return S

Heights are shares of the piece's height (0 foot, 1 top) and radii shares of it too, as the
grid's own units. Across (A) is the picture's x, to the right; depth (D) is toward the player;
phi 0 faces the player and grows toward the player's left.

See README.md, "Modelled pieces", for the method and its checks."""
import math

import numpy as np

N = 360          # cells from the foot of a piece to its top
PICTURE = 9      # a label: cells painted from the piece's pictures (sculpt.paint) like a piece the
                 # free model makes, not in a material: a horse's head, a figure (see Shape.free)


def mat(colour, finish='enamel', glow=0.0, rim=None, wear=None):
    """a material: its colour (BGR), its finish (a kit.MATERIALS name or (roughness,
    metalness)) and how much of its colour shines by itself (0 to 1). rim: a light's deeper
    colour at its edges (the light runs from rim to colour by the label's heat). wear: how
    much natural wear (polish cloud, fine scratches) its finish shows, 1 by default, none on
    gems and glass."""
    import kit
    r, m = kit._mat(finish)
    out = {'colour': tuple(float(c) for c in colour), 'rough': float(r), 'metal': float(m), 'glow': float(glow),
           'rim': None if rim is None else tuple(float(c) for c in rim)}
    if wear is not None:
        out['wear'] = float(wear)
    return out


def trace(r, h0=0.0, h1=1.0, step=1, smooth=1.2):
    """the outline of hero picture r between heights h0 and h1 (shares of its height):
    [(h, half width)], both in heights, as Shape.lathe takes it. A smooth curve through the
    picture's rows (a smoothing spline, within about a third of a pixel of them), sampled finer
    than the grid: a polyline would kink the turned surface every few rows, and a polished body
    shows each kink as a row of glints in its reflections."""
    H = r.height()
    pts = np.array(r.profile(h0 * H, h1 * H, step_px=step, smooth=smooth, tol=0), float) / H
    if step > 1 or len(pts) < 8:
        return [(float(z), float(w)) for z, w in pts]
    from scipy.interpolate import UnivariateSpline
    z, w = pts.T
    sp = UnivariateSpline(z, w, k=3, s=len(z) * (0.35 * r.unit / H) ** 2)
    zz = np.linspace(z[0], z[-1], max(8, int(np.ceil((z[-1] - z[0]) * N * 2)) + 1))
    return [(float(a), float(max(b, 0.0))) for a, b in zip(zz, sp(zz))]


def width(r, h):
    """the outline's half width at height h, both in heights"""
    return r.width(h * r.height()) / r.height()


class Shape:
    """a grid over a piece standing on its foot: h (0 at the foot, 1 at the top), rho (distance
    from the axis, in heights), phi (angle round the axis, 0 facing the player) for every cell;
    the solid as a field (f: about the distance in cells to its surface, > 0 inside), each
    cell's material (a label: an index into the set's MATERIALS) and heat (how far into a
    light: 0 its rim, 1 its heart).

    Every solid is added as its own field, measured from its true surface, not as the cells it
    covers: the surface found between cells is then exact, turned faces come out smooth and
    their normals true. Cells counted in or out leave steps a fraction of a cell deep, which a
    polished surface shows as ripples in its reflections."""

    def __init__(self, rmax, n=N, top=1.0):
        pad = 6
        a = int(np.ceil(rmax * n)) + pad
        d = np.arange(-a, a + 1, dtype=np.float32) / n
        u = (np.arange(-pad, int(np.ceil(top * n)) + pad + 1, dtype=np.float32)) / n
        self.D, self.U, self.A = np.meshgrid(d, u, d, indexing='ij')
        self.h = self.U
        self.rho = np.hypot(self.D, self.A)
        self.phi = np.arctan2(-self.A, self.D)
        self.n = n
        self.f = np.full(self.h.shape, -16.0, np.float32)
        self.label = np.zeros(self.h.shape, np.int8)
        self.heat = np.zeros(self.h.shape, np.float32)

    @classmethod
    def like(cls, r, sides=4, n=N):
        """a grid wide enough for picture r's outline turned, or squared (a square's corners
        reach out by sqrt 2)"""
        w = max(x for _, x in trace(r, 0.0, 1.0, step=2))
        k = 1 / math.cos(math.pi / sides) if sides else 1.0
        return cls(w * k * 1.02 + 0.01, n)

    @property
    def inside(self):
        return self.f > 0

    # ------------------------------------------------------------ where
    def band(self, h0, h1):
        return (self.h >= h0) & (self.h < h1)

    def ring(self, n, width, offset=0.0):
        """True in n wedges round the axis, each width radians wide, the first centred at offset"""
        p = np.mod(self.phi - offset + np.pi / n, 2 * np.pi / n) - np.pi / n
        return np.abs(p) < width / 2

    def apothem(self, sides, phase=0.0):
        """each cell's distance from the axis measured square to the nearest face of a regular
        prism of that many sides, one face toward the player (turned by phase)"""
        w = 2 * np.pi / sides
        p = np.mod(self.phi - phase + w / 2, w) - w / 2
        return self.rho * np.cos(p)

    def lattice(self, h0, h1, n=8, rows=1, w=0.12):
        """the field (cells, > 0 on the bands) of a lattice of diagonal bands crossing round the
        piece between heights h0 and h1: n diamonds round, rows of them up, each band w of a
        diamond wide. Its gaps (-lattice > 0) can be sunk with cut(field=...) or painted."""
        u = (self.phi / (2 * np.pi)) * n
        v = (self.h - h0) / (h1 - h0) * rows
        d = np.minimum(np.abs(np.mod(u + v, 1.0) - 0.5), np.abs(np.mod(u - v, 1.0) - 0.5))
        size = np.minimum(2 * np.pi * np.maximum(self.rho, 1e-3) / n, (h1 - h0) / rows)   # a diamond, in heights
        return (w - d) * size * self.n / math.sqrt(2)

    def surface(self, depth=0.012):
        """cells inside and within depth (heights) of the outside: where paint shows"""
        return (self.f > 0) & (self.f <= depth * self.n)

    # ------------------------------------------------------------ fields
    def _span(self, h0, h1):
        """the field of the slab between heights h0 and h1 (cells; a cell on either height is in)"""
        return np.minimum(self.h - h0, h1 - self.h) * self.n + 0.01

    def union(self, g, label=None):
        """add the solid whose field (cells, > 0 inside) is g; its cells take label"""
        np.maximum(self.f, g, out=self.f)
        where = g > 0
        if label is not None:
            self.label[where] = label
        return where

    # ------------------------------------------------------------ solids
    def lathe(self, prof, sides=0, phase=0.0, label=None, scale=None):
        """add the solid of revolution of prof [(h, r), ...] (straight between). sides > 2: a
        prism of that many flat faces instead, r its half width as seen from the front (the
        picture's outline), one face toward the player unless phase turns it. scale: fn(phi, h)
        -> a factor on r round the axis (lobes, creases, wings: a shape not turned)"""
        hs, rs = np.array(prof, np.float32).T
        R = np.interp(self.h, hs, rs)
        if scale is not None:
            R = R * scale(self.phi, self.h)
        if sides and sides > 2:
            # the front picture shows the faces' width across: from the face nearest the side
            w = 2 * np.pi / sides
            near = abs((np.pi / 2 - phase + w / 2) % w - w / 2)      # from the side to the nearest face
            R = R * math.cos(w / 2) / math.cos(w / 2 - near)
            g = (R - self.apothem(sides, phase)) * self.n
        else:
            g = (R - self.rho) * self.n
        return self.union(np.minimum(g, self._span(hs[0], hs[-1])), label)

    def box(self, x0, x1, y0, y1, h0, h1, label=None):
        """add a block: x across, y depth (+ toward the player), h up, all in heights"""
        g = np.minimum(np.minimum(self.A - x0, x1 - self.A), np.minimum(self.D - y0, y1 - self.D)) * self.n
        return self.union(np.minimum(g, self._span(h0, h1)), label)

    def square(self, h0, h1, half, label=None, chamfer=0.0):
        """add a square block (a plinth's slab), half its width across, its top edges bevelled
        back by chamfer at 45 degrees"""
        e = half - (np.clip(self.h - (h1 - chamfer), 0, None) if chamfer else 0.0)
        g = (e - np.maximum(np.abs(self.A), np.abs(self.D))) * self.n
        return self.union(np.minimum(g, self._span(h0, h1)), label)

    def plate(self, prof, depth, label=None, side=False):
        """add a flat plaque facing the player: its outline prof [(h, half width across)] (a
        cross, a crest), depth its half thickness. side: facing the side instead (with a plaque
        facing the player, a star or cross that reads from every side)"""
        hs, ws = np.array(prof, np.float32).T
        W = np.interp(self.h, hs, ws)
        a, d = (self.D, self.A) if side else (self.A, self.D)
        g = np.minimum(W - np.abs(a), depth - np.abs(d)) * self.n
        return self.union(np.minimum(g, self._span(hs[0], hs[-1])), label)

    def beads(self, h, R, n, r, label=None, phase=0.0):
        """add a ring of n beads (balls of radius r) round the axis at height h, their centres R
        from it: a beaded band, pearls on a crown"""
        u = self.U[0, :, 0]
        k = np.nonzero((u >= h - r - 3.0 / self.n) & (u <= h + r + 3.0 / self.n))[0]
        sl = (slice(None), slice(int(k[0]), int(k[-1]) + 1), slice(None))
        D, U, A = self.D[sl], self.U[sl], self.A[sl]
        g = np.full(D.shape, -16.0, np.float32)
        for i in range(n):
            p = phase + 2 * np.pi * i / n
            np.maximum(g, (r - np.sqrt((D - R * np.cos(p)) ** 2 + (A + R * np.sin(p)) ** 2 + (U - h) ** 2)) * self.n, out=g)
        full = np.full(self.f.shape, -16.0, np.float32)
        full[sl] = g
        return self.union(full, label)

    def chain(self, pts, r, label=None):
        """add beads (balls) at points [(phi, h, R)]: phi round the axis (0 faces the player),
        h the height, R the distance from the axis; r one radius or one per bead. A necklace
        hung in swags, cabochons set round a tower, drops on a collar."""
        rs = np.broadcast_to(np.asarray(r, np.float32), (len(pts),))
        hs = np.array([p[1] for p in pts], np.float32)
        u = self.U[0, :, 0]
        k = np.nonzero((u >= hs.min() - rs.max() - 3.0 / self.n) & (u <= hs.max() + rs.max() + 3.0 / self.n))[0]
        sl = (slice(None), slice(int(k[0]), int(k[-1]) + 1), slice(None))
        D, U, A = self.D[sl], self.U[sl], self.A[sl]
        g = np.full(D.shape, -16.0, np.float32)
        for (p, h, R), rr in zip(pts, rs):
            np.maximum(g, (rr - np.sqrt((D - R * np.cos(p)) ** 2 + (A + R * np.sin(p)) ** 2 + (U - h) ** 2)) * self.n, out=g)
        full = np.full(self.f.shape, -16.0, np.float32)
        full[sl] = g
        return self.union(full, label)

    def ball(self, h, r, label=None):
        """add a ball of radius r on the axis at height h (a finial, a gem on top)"""
        return self.union((r - np.hypot(self.rho, self.h - h)) * self.n, label)

    def crown(self, h0, h1, prof, points, thick, base=0.25, tip=0.07, sharp=1.1, phase=0.0, label=None, fill=None):
        """an open crown: a shell (thick, in heights) inside the outline prof [(h, r)] from h0 up
        to h1, its rim cut into points: solid below h0 + base * (h1 - h0), then each point
        narrowing to tip (a share of its width) at h1. fill: the inside below that height stays
        solid (a crown sitting on a cap)"""
        hs, rs = np.array(prof, np.float32).T
        R = np.interp(self.h, hs, rs)
        zp = h0 + base * (h1 - h0)
        t = np.clip((self.h - zp) / max(h1 - zp, 1e-6), 0, 1)
        half = np.pi / points
        p = np.abs(np.mod(self.phi - phase + half, 2 * half) - half)
        # the points: within the angle that narrows up each point (measured along the rim), or below zp
        pts = np.maximum((half * (0.92 * (1 - t) ** sharp + tip) - p) * np.maximum(self.rho, 1e-3), zp - self.h) * self.n
        shell = np.minimum(np.minimum(R - self.rho, self.rho - (R - thick)) * self.n, self._span(h0, h1))
        g = np.minimum(shell, pts)
        if fill is not None:
            g = np.maximum(g, np.minimum((R - self.rho) * self.n, self._span(h0, fill)))
        return self.union(g, label)

    def free(self, r, h0, h1=1.02, seed=None, label=PICTURE):
        """add the free model's solid of picture r (tsg.py) between heights h0 and h1: the part a
        lathe cannot make (a horse's head, a figure) on a modelled plinth. Its outline is fitted
        to the picture's (its top on the picture's top, its size the best fit there, the foot's
        middle on the axis); its paint comes from the pictures unless label names a material.
        Raises tsg.Missing (the build queues it) when the shape is not made yet."""
        import tsg
        from scipy.ndimage import map_coordinates
        v, box, place = tsg.volume(r.crop, r.mask, tsg.SEED if seed is None else seed)
        occ = v > 0
        up = np.nonzero(occ.any(axis=(0, 2)))[0]
        u_lo, u_hi = float(up[0]), float(up[-1])
        # the foot's middle (its lowest slices), as sculpt.Solid finds the axis
        low = occ[:, int(u_lo):int(u_lo + 0.05 * (u_hi - u_lo)) + 1, :]
        dd = np.nonzero(low.any(axis=(1, 2)))[0]
        aa = np.nonzero(low.any(axis=(0, 1)))[0]
        dc, ac = (dd[0] + dd[-1]) / 2.0, (aa[0] + aa[-1]) / 2.0
        k = u_hi - u_lo                      # cells a height
        # the volume's across runs with the picture's x; the picture's axis is its foot's middle
        # too, so the two stand on one line. The free model's own plinth is seldom the
        # drawing's height, so its figure is fitted on the part taken: its top on the picture's
        # top, its size the one whose front outline best covers the picture's there
        u = self.U[0, :, 0]
        j = np.nonzero((u >= h0) & (u <= h1))[0]
        sl = (slice(None), slice(int(j[0]), int(j[-1]) + 1), slice(None))
        front = occ.any(axis=0)                                   # (up, across) cells
        m = r.mask > 127
        ys = np.nonzero(m.any(1))[0]
        H = float(ys[-1] - ys[0])
        U2, A2 = self.U[0, sl[1], :], self.A[0, sl[1], :]
        want = m[np.clip(np.rint(ys[-1] - U2 * H).astype(int), 0, m.shape[0] - 1),
                 np.clip(np.rint(r.axis + A2 * H).astype(int), 0, m.shape[1] - 1)]
        best = (-1.0, 1.0)
        for f in np.linspace(0.9, 1.06, 33):
            ui = np.rint(u_hi - (1.0 - U2) * k * f).astype(int)
            ai = np.rint(ac + A2 * k * f).astype(int)
            ok = (ui >= 0) & (ui < front.shape[0]) & (ai >= 0) & (ai < front.shape[1])
            got = np.zeros(ui.shape, bool)
            got[ok] = front[ui[ok], ai[ok]]
            iou = (got & want).sum() / max((got | want).sum(), 1)
            best = max(best, (iou, f))
        f = best[1]
        D, U, A = self.D[sl], self.U[sl], self.A[sl]
        val = map_coordinates(v, [dc + D * k * f, u_hi - (1.0 - U) * k * f, ac + A * k * f], order=1, cval=-17.0)
        # its field in cells: the model's own rises some units a cell at the surface
        gy = np.abs(np.gradient(val, axis=1))
        near = np.abs(val) < 4
        slope = float(np.median(gy[near])) if near.any() else 1.0
        g = np.full(self.f.shape, -16.0, np.float32)
        g[sl] = np.minimum(val / max(slope, 1e-3), (self.U[sl] - h0) * self.n)
        return self.union(g, label)

    def add(self, where, label=None):
        """add the cells where (a solid given as cells: its surface steps from cell to cell)"""
        return self.union(np.where(where, 0.5, -16.0).astype(np.float32), label)

    def cut(self, where, field=None):
        """cut away the cells where, or the solid whose field (cells, > 0 inside) is given"""
        g = field if field is not None else np.where(where, 0.5, -16.0).astype(np.float32)
        np.minimum(self.f, -g, out=self.f)
        return g > 0

    # ------------------------------------------------------------ paint
    def paint(self, where, label, glow=False):
        """the material of the cells where (an index into the set's MATERIALS). glow: a light,
        brightest at its heart, its rim colour at the edges"""
        self.label[where] = label
        if glow:
            from scipy.ndimage import distance_transform_edt
            d = distance_transform_edt(where)
            self.heat[where] = np.maximum(self.heat[where], np.clip(d[where] / (0.02 * self.n), 0, 1) ** 1.4)
        return self

    # ------------------------------------------------------------ out
    def volume(self):
        """the field for sculpt.py (cells, halved: the free model's slope), > 0 inside, its
        sharp meeting lines eased by a light blur (a turned edge is never a knife)"""
        from scipy.ndimage import gaussian_filter
        v = gaussian_filter(np.clip(self.f, -16, 16), 0.6) * 0.5
        return np.clip(v, -16, 16).astype(np.float32)

    def labels(self):
        """each cell's material, the inside's carried out to the cells round it (a surface point
        takes the material of the solid it lies on), and its heat"""
        from scipy.ndimage import distance_transform_edt
        i = distance_transform_edt(~self.inside, return_distances=False, return_indices=True)
        return self.label[i[0], i[1], i[2]], self.heat[i[0], i[1], i[2]]

    def done(self):
        """(volume, labels, heat) for sculpt.py; the grid's own arrays are let go"""
        v = self.volume()
        lab, heat = self.labels()
        return v, lab, heat
