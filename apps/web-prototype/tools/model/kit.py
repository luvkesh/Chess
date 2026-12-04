"""Modelling kit for Chackmate's modelled piece sets. Runs inside Blender's Python (bpy).

Every piece is modelled to its reference picture:
  * a Ref holds one piece cut out of the picture (crop + mask) and maps picture pixels to game
    units, so profiles, crowns and crosses take the picture's real proportions;
  * lathe() turns the traced outline into a smooth body; shell() makes thin notched rings
    (crowns, coronets, battlements); slab() extrudes a flat outline (crosses, shields, plumes);
  * every part is painted by projecting the picture back onto it. The projection is folded
    round the axis (fold=N repeats the front ornament N times, mirrored), so gems, filigree and
    fleurs-de-lis come from the picture itself and the sides never stretch;
  * paint() builds the side's atlas cell (colour, roughness/metalness) from the picture.

Axes: Blender z is up and the piece's front looks down -y. export() turns that into the game's
y-up, front +z frame.
"""
import math

import bpy  # noqa: F401  (bmesh needs bpy loaded first)
import bmesh
import cv2
import os
import numpy as np
from mathutils import Vector

# ------------------------------------------------------------------ atlas frame
# Each piece type has a cell in the atlas. A cell spans CELL_W x CELL_H world units, centred on
# the piece's axis with the foot at the bottom. Both sides share the frame (the white and black
# pictures are each resampled into it), so one set of UVs serves both atlases.
TYPES = ['k', 'q', 'b', 'n', 'r', 'p']
PX_PER_UNIT = 360
CELL_W, CELL_H = 1.24, 2.12
CW, CH = int(CELL_W * PX_PER_UNIT), int(CELL_H * PX_PER_UNIT)
COLS, ROWS = 3, 2
ATLAS_W, ATLAS_H = CW * COLS, CH * ROWS


def set_views(n):
    """1: the classic atlas (each piece painted from its front picture only). 4: hero sets, where
    each piece also has a back, a left and a right cell painted from TripoSR's view of it, so
    the sides and back carry their own colours instead of the front stretched round."""
    global COLS, ROWS, ATLAS_W, ATLAS_H, VIEWS
    VIEWS = n
    COLS, ROWS = (3, 2) if n == 1 else (6, 4)
    ATLAS_W, ATLAS_H = CW * COLS, CH * ROWS


VIEWS = 1


def _cell(t, view=0):
    i = TYPES.index(t)
    return (i % 3 + 3 * (view % 2)) * CW, (i // 3 + 2 * (view // 2)) * CH


def cell_uv(t, x, z, view=0):
    """world (x across the picture, z up) on piece type t -> atlas uv (v down, flipY false).
    view 0 front, 1 back (x as seen from the front), 2 left and 3 right (x = depth, y)."""
    cx, cy = _cell(t, view)
    px = cx + (x / CELL_W + 0.5) * CW
    py = cy + (1 - z / CELL_H) * CH
    return px / ATLAS_W, py / ATLAS_H


class Ref:
    """One piece cut from a reference picture. unit = game units per pixel."""

    def __init__(self, path, box, unit=None, height=None, pad=14, iters=8, flip=False, mask=None, foot=0.12, seg='grabcut', thresh=10, core=None, sym=False, pos=None, neg=None, add=None):
        self.sym = sym
        img = cv2.imread(path)
        x0, y0, x1, y1 = box
        X0, Y0 = max(0, x0 - pad), max(0, y0 - pad)
        X1, Y1 = min(img.shape[1], x1 + pad), min(img.shape[0], y1 + pad)
        crop = img[Y0:Y1, X0:X1].copy()
        if mask is None and seg == 'sam':
            import sam
            w, h = x1 - x0, y1 - y0
            cx = (x0 + x1) / 2
            # positives up the middle of the box, negatives just inside its corners (backdrop or
            # neighbours), plus any given in picture pixels
            # a vote over a few prompt sets: SAM-B on one set of points can swallow a neighbour
            sets_ = [pos] if pos is not None else [[(cx + w * dx, y0 + h * f) for f in fs]
                                                   for dx, fs in ((0, (0.12, 0.3, 0.55, 0.8)), (0, (0.2, 0.4, 0.6, 0.85)),
                                                                  (-0.06, (0.12, 0.35, 0.6, 0.85)), (0.06, (0.12, 0.35, 0.6, 0.85)))]
            N = [(x - X0, y - Y0) for x, y in (neg or [])]
            votes = sum((sam.cut(crop, [(x - X0, y - Y0) for x, y in P], N) > 0).astype(np.int32) for P in sets_)
            m = np.where(votes * 2 > len(sets_), 255, 0).astype(np.uint8)
            # held things SAM keeps apart from the figure (a staff, a trident): cut each on its
            # own points and add it
            for P in (add or []):
                m = np.maximum(m, sam.cut(crop, [(x - X0, y - Y0) for x, y in P], N, keep_all=True))
            m[:, :max(0, x0 - X0 - 2)] = 0
            m[:, x1 - X0 + 2:] = 0
        elif mask is None and seg == 'diff':
            m = diff_mask(crop, (x0 - X0, y0 - Y0, x1 - X0, y1 - Y0), thresh)
        elif mask is None:
            cv2.setRNGSeed(7)   # GrabCut seeds its colour models with k-means: keep cut-outs repeatable
            bg, fg = np.zeros((1, 65)), np.zeros((1, 65))
            if core:
                # dark pieces on a dark board: seed a sure core (a strip up the middle of the
                # box) so GrabCut knows the piece's own colours
                m = np.full(crop.shape[:2], cv2.GC_BGD, np.uint8)
                m[y0 - Y0:y1 - Y0, x0 - X0:x1 - X0] = cv2.GC_PR_FGD
                cx, w, h = (x0 + x1) / 2 - X0, x1 - x0, y1 - y0
                a, b = int(cx - w * core[0] / 2), int(cx + w * core[0] / 2)
                m[int(y0 - Y0 + h * core[1]):int(y0 - Y0 + h * core[2]), a:b] = cv2.GC_FGD
                cv2.grabCut(crop, m, None, bg, fg, iters, cv2.GC_INIT_WITH_MASK)
            else:
                m = np.zeros(crop.shape[:2], np.uint8)
                cv2.grabCut(crop, m, (x0 - X0, y0 - Y0, x1 - x0, y1 - y0), bg, fg, iters, cv2.GC_INIT_WITH_RECT)
            m = np.where((m == 1) | (m == 3), 255, 0).astype(np.uint8)
            m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
            n, lab, st, _ = cv2.connectedComponentsWithStats(m)
            if n > 1:
                m = np.where(lab == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]), 255, 0).astype(np.uint8)
            m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
        else:
            m = mask
        if flip:
            crop, m = crop[:, ::-1].copy(), m[:, ::-1].copy()
        if foot:
            m = fill_foot(m, foot, y1 - Y0 - 1)
        self.crop, self.mask = crop, m
        ys, xs = np.nonzero(m)
        self.top, self.bot = int(ys.min()), int(ys.max())
        # the axis: the middle of the foot (the widest rows near the bottom)
        foot = [r for r in range(self.bot - int((self.bot - self.top) * 0.18), self.bot + 1)]
        cs = []
        for r in foot:
            c = np.nonzero(m[r])[0]
            if len(c):
                cs.append((c.min() + c.max()) / 2)
        self.axis = float(np.median(cs))
        if sym:
            # a turned piece in a perspective picture: its axis can lean a little. Fit a line
            # through the row middles (rows a neighbour widens on one side fall out of the fit),
            # then shear the picture and cut-out so the axis stands upright.
            ys_, cs_ = [], []
            for r in range(int(self.top + (self.bot - self.top) * 0.04), self.bot - 2):
                c = np.nonzero(m[r])[0]
                if len(c):
                    ys_.append(r)
                    cs_.append((c.min() + c.max()) / 2)
            ys_, cs_ = np.array(ys_, float), np.array(cs_, float)
            keep_ = np.ones(len(ys_), bool)
            for _ in range(6):
                k_, a_ = np.polyfit(ys_[keep_], cs_[keep_], 1)
                res = np.abs(cs_ - (k_ * ys_ + a_))
                keep_ = res < max(1.5, 2.5 * np.median(res[keep_]))
            k_ = float(np.clip(k_, -0.2, 0.2))
            self.axis = k_ * self.bot + a_
            Mt = np.float32([[1, -k_, k_ * self.bot], [0, 1, 0]])
            crop = cv2.warpAffine(crop, Mt, (crop.shape[1], crop.shape[0]), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
            m = cv2.warpAffine(m, Mt, (m.shape[1], m.shape[0]), flags=cv2.INTER_NEAREST)
            self.crop, self.mask = crop, m
            self.lean = k_
        if unit is None:
            unit = height / (self.bot - self.top)
        self.unit = unit

    def width(self, z):
        """half width (units) of the outline at height z, from the mask row."""
        r = int(round(self.bot - z / self.unit))
        r = min(max(r, 0), self.mask.shape[0] - 1)
        c = np.nonzero(self.mask[r])[0]
        if not len(c):
            return 0.0
        return (c.max() - c.min()) / 2 * self.unit

    def height(self):
        return (self.bot - self.top) * self.unit

    def profile(self, z0=0.0, z1=None, step_px=1, smooth=1.2, shrink=0.0, tol=0.0012):
        """[(z, r)] up the outline between z0 and z1 (units), lightly smoothed."""
        from scipy.ndimage import gaussian_filter1d, median_filter
        z1 = self.height() if z1 is None else z1
        rows = np.arange(self.bot - z0 / self.unit, self.bot - z1 / self.unit, -1.0)
        rs = []
        for r in rows:
            c = np.nonzero(self.mask[int(round(min(max(r, 0), self.mask.shape[0] - 1)))])[0]
            if not len(c):
                rs.append(0)
            elif self.sym:
                # the nearer side from the axis: a neighbour's edge creeping into one side of the
                # cut-out cannot widen the turned outline
                a_, b_ = self.axis - c.min() + 0.5, c.max() - self.axis + 0.5
                rs.append((a_ + b_) / 2 if abs(a_ - b_) < 0.12 * max(a_, b_) else min(a_, b_))
            else:
                rs.append((c.max() - c.min()) / 2)
        rs = median_filter(np.array(rs, float), getattr(self, 'med', 5), mode='nearest')
        if smooth:
            rs = gaussian_filter1d(rs, smooth, mode='nearest')
        zs = (self.bot - rows) * self.unit
        rs = np.maximum(rs * self.unit - shrink, 0)
        k = max(1, int(round(step_px)))
        pts = list(zip(zs[::k], rs[::k]))
        if pts[-1][0] != zs[-1]:
            pts.append((zs[-1], rs[-1]))
        return simplify(pts, tol) if tol else pts

    def uv(self, x, z):
        """picture coordinates (px) of world x across, z up."""
        return self.axis + x / self.unit, self.bot - z / self.unit


def simplify(pts, tol):
    """Douglas-Peucker on an outline [(z, r)]: keeps the corners, drops rings on straight runs."""
    pts = np.asarray(pts, float)
    keep = np.zeros(len(pts), bool)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        if b <= a + 1:
            continue
        p, q = pts[a], pts[b]
        d = q - p
        L = np.hypot(*d) or 1e-9
        seg = pts[a + 1:b]
        dist = np.abs(d[0] * (seg[:, 1] - p[1]) - d[1] * (seg[:, 0] - p[0])) / L
        i = int(np.argmax(dist))
        if dist[i] > tol:
            keep[a + 1 + i] = True
            stack += [(a, a + 1 + i), (a + 1 + i, b)]
    return [tuple(x) for x in pts[keep]]


def mirror_axis(m, top, bot, guess):
    """the vertical line the cut-out is most mirror-symmetric about (a turned piece's axis),
    searched near the foot's middle; robust to a neighbour's edge in one corner."""
    rows = m[int(top + (bot - top) * 0.05):int(bot - (bot - top) * 0.05)] > 0
    W = rows.shape[1]
    best, bx = -1, guess
    for a in np.arange(guess - W * 0.25, guess + W * 0.25, 0.5):
        xs = np.arange(W)
        mx = np.round(2 * a - xs).astype(int)
        ok = (mx >= 0) & (mx < W)
        if ok.sum() < W * 0.4:
            continue
        a_ = rows[:, ok]
        b_ = rows[:, mx[ok]]
        s = (a_ & b_).sum() / max((a_ | b_).sum(), 1)
        if s > best:
            best, bx = s, a
    return float(bx)


def diff_mask(crop, box, thresh=10):
    """cut-out on a plain studio backdrop: the backdrop's gentle gradient is fitted from the
    crop's border (a plane in Lab per channel), and the piece is what stands out from it, with
    enclosed areas filled (ivory reads like the backdrop but is ringed by gold and shadow)."""
    from scipy.ndimage import binary_fill_holes
    lab = cv2.cvtColor(crop, cv2.COLOR_BGR2LAB).astype(np.float32)
    H, W = crop.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    b = np.zeros((H, W), bool)
    b[:3], b[-3:], b[:, :3], b[:, -3:] = True, True, True, True
    b[box[3]:] = False    # the table and reflections below the foot are not backdrop
    A = np.stack([xx[b], yy[b], np.ones(b.sum())], 1)
    bg = np.zeros_like(lab)
    for c in range(3):
        coef, *_ = np.linalg.lstsq(A, lab[..., c][b], rcond=None)
        bg[..., c] = coef[0] * xx + coef[1] * yy + coef[2]
    d = np.sqrt(((lab - bg) ** 2).sum(2))
    # GrabCut seeded by the difference: strong difference is the piece, the border is backdrop
    gc = np.full((H, W), cv2.GC_PR_BGD, np.uint8)
    gc[d > thresh] = cv2.GC_PR_FGD
    gc[d > thresh * 2.5] = cv2.GC_FGD
    gc[b] = cv2.GC_BGD
    gc[:, :box[0]] = cv2.GC_BGD
    gc[:, box[2]:] = cv2.GC_BGD
    cv2.setRNGSeed(7)
    cv2.grabCut(crop, gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    m = ((gc == cv2.GC_FGD) | (gc == cv2.GC_PR_FGD)).astype(np.uint8)
    m[:, :box[0]] = 0
    m[:, box[2]:] = 0
    m[:box[1]] = 0
    m[box[3]:] = 0
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    m = binary_fill_holes(m).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab_, st, _ = cv2.connectedComponentsWithStats(m)
    if n > 1:
        m = (lab_ == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
    return m * 255


def fill_foot(m, frac, box_bot=None):
    """dark plinth bands melt into a dark table and the cut-out loses them: every row of the
    foot (the bottom `frac` of the piece, down to the box's bottom edge) is widened to the
    widest row just above it, centred."""
    ys, xs = np.nonzero(m)
    top = ys.min()
    bot = box_bot if box_bot is not None else ys.max()
    h = bot - top
    lo = int(bot - h * frac)
    best = None
    for r in range(int(bot - h * frac * 2.2), lo):
        c = np.nonzero(m[r])[0]
        if len(c) and (best is None or c.max() - c.min() > best[1] - best[0]):
            best = (c.min(), c.max())
    out = m.copy()
    if best is None:
        return out
    for r in range(lo, bot + 1):
        c = np.nonzero(m[r])[0]
        if not len(c) or c.max() - c.min() < 0.94 * (best[1] - best[0]):
            out[r, best[0]:best[1] + 1] = 255
    return out


# ------------------------------------------------------------------ painting
def _hsv(img):
    h = cv2.cvtColor(img, cv2.COLOR_BGR2HSV_FULL).astype(np.float32)
    return h[..., 0] * 360 / 256, h[..., 1] / 255, h[..., 2] / 255


def classify(img, gold=(16, 62), gold_sat=0.5, gold_val=0.3, gem_sat=0.55, gem_val=0.42):
    """material ids per pixel: 0 body (stone, enamel), 1 gold, 2 gem (bright, saturated and
    not gold-coloured: rubies, sapphires, emeralds)."""
    h, s, v = _hsv(img)
    golden = (h >= gold[0]) & (h <= gold[1])
    g = golden & (s >= gold_sat) & (v >= gold_val)
    gem = (s >= gem_sat) & (v >= gem_val) & ~((h >= gold[0] - 4) & (h <= gold[1] + 10))
    ids = np.zeros(img.shape[:2], np.uint8)
    ids[g] = 1
    ids[gem] = 2
    return ids


def gold_weight(img, gold=(16, 62), gold_sat=0.5, gold_val=0.3, **_):
    """0..1 per pixel: how surely it is gold leaf (golden hue, saturated, bright), soft at the
    thresholds and lightly smoothed."""
    h, s, v = _hsv(img)
    def ramp(x, a, w):
        return np.clip((x - a) / w + 0.5, 0, 1)
    hue = ramp(h, gold[0], 6) * (1 - ramp(h, gold[1], 6))
    w = hue * ramp(s, gold_sat, 0.16) * ramp(v, gold_val, 0.14)
    w = cv2.GaussianBlur(w.astype(np.float32), (0, 0), 0.8)
    return w.astype(np.float32)


def dilate_fill(img, mask, n=40):
    """push colours outward past the mask so edge samples never pick up the background."""
    out = img.copy().astype(np.float32)
    m = (mask > 0).astype(np.float32)
    for _ in range(n):
        blur = cv2.blur(out * m[..., None], (3, 3))
        wb = cv2.blur(m, (3, 3))
        grow = (wb > 0) & (m == 0)
        out[grow] = blur[grow] / wb[grow][:, None]
        m = np.maximum(m, grow.astype(np.float32))
    return out.clip(0, 255).astype(np.uint8)


# what each kind of surface is: (roughness, metalness). LOOK['body'] / ['gold'] may name one.
MATERIALS = {
    'matte stone': (0.78, 0.0), 'shiny stone': (0.2, 0.0), 'marble': (0.16, 0.0), 'ceramic': (0.12, 0.0),
    'porcelain': (0.1, 0.0), 'plastic': (0.34, 0.0), 'wood': (0.55, 0.0), 'varnished wood': (0.32, 0.0),
    'lacquer': (0.1, 0.0), 'enamel': (0.14, 0.0), 'bone': (0.5, 0.0), 'glass': (0.04, 0.0), 'ice': (0.06, 0.0),
    'metal': (0.32, 1.0), 'iron': (0.45, 0.9), 'bronze': (0.3, 1.0), 'brass': (0.26, 1.0), 'silver': (0.18, 1.0),
    'chrome': (0.06, 1.0), 'gold': (0.22, 1.0), 'gem': (0.03, 0.0),
}


def _mat(v):
    return MATERIALS[v] if isinstance(v, str) else v


def wear(h, w, seed, amount=1.0):
    """0..1: natural wear over an atlas: a soft cloud (handling, polish) and fine scratches, many
    short and faint, a few long, criss-crossing the way a piece is slid and picked up."""
    rng = np.random.default_rng(seed)
    cloud = cv2.resize(rng.random((max(2, h // 64), max(2, w // 64))).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
    sc = np.zeros((h, w), np.float32)
    n = int(amount * h * w / 900)
    for i in range(n):
        x, y = rng.integers(0, w), rng.integers(0, h)
        ln = rng.gamma(1.6, 6) * (4 if rng.random() < 0.06 else 1)
        a = rng.normal(0.35, 0.5) + (np.pi / 2 if rng.random() < 0.3 else 0)
        x2, y2 = int(x + ln * np.cos(a)), int(y + ln * np.sin(a))
        cv2.line(sc, (int(x), int(y)), (x2, y2), float(rng.uniform(0.25, 1.0)), 1, cv2.LINE_AA)
    return np.clip(0.35 * (cloud - 0.5) + sc, -0.2, 1.0)


def paint_cell(ref, t, atlas, mr, look, half='right', glow=None, view=0):
    """resample a side's picture of piece type t into its atlas cell.
    look: {'body': (rough, metal), 'gold': (rough, metal), 'gem': (rough, metal), 'gold_tone': bgr or None}"""
    cx, cy = _cell(t, view)
    xs = (np.arange(CW) + 0.5) / CW * CELL_W - CELL_W / 2
    zs = (1 - (np.arange(CH) + 0.5) / CH) * CELL_H
    X, Z = np.meshgrid(xs, zs)
    if half == 'right':
        X = np.abs(X)
    elif half == 'left':
        X = -np.abs(X)
    mx = (ref.axis + X / ref.unit).astype(np.float32)
    my = (ref.bot - Z / ref.unit).astype(np.float32)
    src = dilate_fill(ref.crop, ref.mask, 60)
    col = cv2.remap(src, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    ids = classify(ref.crop, **look.get('classify', {}))
    idm = cv2.remap(ids, mx, my, cv2.INTER_NEAREST, borderMode=cv2.BORDER_REPLICATE)
    # gold as a soft weight (how surely a pixel is gold leaf), so the lift and the metal fade in
    # over the engraving's edges instead of switching per pixel (hard switching reads as
    # blotches of metal on the stone under the table's lights)
    gw = gold_weight(ref.crop, **look.get('classify', {}))
    gw = cv2.remap(gw, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    gw[idm == 2] = 0
    if look.get('gold_tone') is not None:
        tone = np.array(look['gold_tone'], np.float32)
        c = col.astype(np.float32)
        lum = c.mean(2, keepdims=True) / 255
        mix = look.get('gold_mix', 0.65) * gw[..., None]
        col = np.clip(c * (1 - mix) + tone * mix * (0.95 + 0.75 * lum), 0, 255).astype(np.uint8)
    # the pictures are lit warm; the table's own lights add their warmth again, so the stone is
    # cooled a little (look['body_cool'], 0 to 1) to land on the pictures' colour in the game
    if look.get('wb'):   # white balance (B, G, R gains) against the table's warm lights
        col = np.clip(col.astype(np.float32) * np.array(look['wb'], np.float32), 0, 255).astype(np.uint8)
    if look.get('body_gain'):
        b = idm == 0
        col[b] = np.clip(col[b].astype(np.float32) * look['body_gain'], 0, 255).astype(np.uint8)
    if look.get('body_cool'):
        b = idm == 0
        hsv = cv2.cvtColor(col, cv2.COLOR_BGR2HSV)
        hsv[..., 1] = np.where(b, hsv[..., 1] * (1 - look['body_cool']), hsv[..., 1]).astype(np.uint8)
        col = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)
    atlas[cy:cy + CH, cx:cx + CW] = col
    m = np.zeros((CH, CW, 3), np.float32)
    (br, bm), (gr, gm), (er, em) = _mat(look['body']), _mat(look['gold']), _mat(look['gem'])
    m[..., 1] = (br * (1 - gw) + gr * gw) * 255
    m[..., 0] = (bm * (1 - gw) + gm * gw) * 255
    gem = idm == 2
    m[gem, 1], m[gem, 0] = er * 255, em * 255   # BGR: G rough, B metal
    # metalness goes to blue, where three.js reads it, and stays in red too, where the build's
    # wear step and the glass sets' finishing step look for it (red alone drew no metal at all)
    m[..., 2] = m[..., 0]
    m = m.clip(0, 255).astype(np.uint8)
    mr[cy:cy + CH, cx:cx + CW] = m[..., ::-1]
    if glow is not None:
        # gems catch the light from inside: a little of their own colour glows, so they sparkle
        # even in a dim room; look['emit'] lets lava, ice and neon glow all over
        g = col.astype(np.float32) * look.get('emit', 0.1)
        g[gem] = col[gem].astype(np.float32) * max(look.get('gem_glow', 0.45), look.get('emit', 0.1))
        glow[cy:cy + CH, cx:cx + CW] = g.clip(0, 255).astype(np.uint8)


# ------------------------------------------------------------------ geometry
def _new(name):
    me = bpy.data.meshes.new(name)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob, me


def fold_angle(phi, n):
    """triangle wave: the angle from the front, folded into [0, pi/n] (mirror repeats)."""
    if n <= 0:
        return phi
    w = 2 * math.pi / n
    t = (phi % w)
    return t if t <= w / 2 else w - t


def pick(refs, cls, near, **kw):
    """world (x >= 0, z) of a spot of material class cls (0 body, 1 gold, 2 gem) nearest to
    `near`, where every given picture (both sides) shows that class: a clean place to paint
    hidden faces (crown linings, domes, battlement tops)."""
    refs = refs if isinstance(refs, (list, tuple)) else [refs]
    xs_ = (np.arange(CW) + 0.5) / CW * CELL_W / 2
    zs_ = (1 - (np.arange(CH) + 0.5) / CH) * CELL_H
    X, Z = np.meshgrid(xs_, zs_)
    ok = np.ones(X.shape, bool)
    for ref in refs:
        ids = classify(ref.crop, **kw)
        m = ((ids == cls) & (ref.mask > 0)).astype(np.uint8)
        m = cv2.erode(m, np.ones((5, 5), np.uint8))
        mx = (ref.axis + X / ref.unit).astype(np.float32)
        my = (ref.bot - Z / ref.unit).astype(np.float32)
        ok &= cv2.remap(m, mx, my, cv2.INTER_NEAREST, borderValue=0) > 0
    ys, xs = np.nonzero(ok)
    if not len(ys):
        return near
    i = int(np.argmin((X[ys, xs] - near[0]) ** 2 + (Z[ys, xs] - near[1]) ** 2))
    return float(X[ys[i], xs[i]]), float(Z[ys[i], xs[i]])


def set_uv(ob, t, fold=2, mode='fold', ox=0.0, at=(0.0, 0.5), inner=None, top=None):
    """paint coordinates for every corner. mode 'fold': folded round the axis (lathes, rings);
    'front': straight projection along y (crosses, shields); 'side': along x (the knight)."""
    me = ob.data
    if not me.uv_layers:
        me.uv_layers.new(name='uv')
    uvl = me.uv_layers[0].data
    bpy.context.view_layer.update()   # a just-placed part (a ball set at a height) has a stale matrix
    mw = ob.matrix_world
    nm = mw.to_3x3()
    for poly in me.polygons:
        n = nm @ poly.normal
        c = mw @ poly.center
        rad = Vector((c.x, c.y, 0))
        lining = inner is not None and rad.length > 1e-6 and n.dot(rad.normalized()) < -0.35
        lid = top is not None and n.z > 0.75
        for li in poly.loop_indices:
            if lining or lid:
                uvl[li].uv = cell_uv(t, *(inner if lining else top))
                continue
            co = mw @ me.vertices[me.loops[li].vertex_index].co
            x, y, z = co.x - ox, co.y, co.z
            if mode == 'fold':
                r = math.hypot(x, y)
                phi = math.atan2(x, -y)
                u = r * math.sin(fold_angle(phi, fold))
            elif mode == 'front':
                u = abs(x) if fold else x
            elif mode == 'point':
                u, z = at
            else:
                u = -y
            uvl[li].uv = cell_uv(t, u, z)


def lathe(name, prof, segs=80, close_top=True, close_bot=True):
    """solid of revolution from [(z, r)] bottom to top."""
    ob, me = _new(name)
    bm = bmesh.new()
    rings = []
    for z, r in prof:
        if r < 1e-4:
            rings.append([bm.verts.new((0, 0, z))])
            continue
        rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / segs), r * math.sin(2 * math.pi * i / segs), z)) for i in range(segs)])
    for a, b in zip(rings[:-1], rings[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        if len(a) == 1:
            for i in range(segs):
                bm.faces.new((a[0], b[i], b[(i + 1) % segs]))
        elif len(b) == 1:
            for i in range(segs):
                bm.faces.new((a[i], a[(i + 1) % segs], b[0]))
        else:
            for i in range(segs):
                bm.faces.new((a[i], a[(i + 1) % segs], b[(i + 1) % segs], b[i]))
    if close_bot and len(rings[0]) > 1:
        c = bm.verts.new((0, 0, prof[0][0]))
        for i in range(segs):
            bm.faces.new((rings[0][(i + 1) % segs], rings[0][i], c))
    if close_top and len(rings[-1]) > 1:
        c = bm.verts.new((0, 0, prof[-1][0]))
        for i in range(segs):
            bm.faces.new((rings[-1][i], rings[-1][(i + 1) % segs], c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return ob


def shell(name, prof, keep, segs=128, thick=0.022, inner=None):
    """a thin ring following the outline [(z, r)], with faces kept only where keep(phi, z) is
    true (phi from the front): crown points, coronet spikes, battlements."""
    ob, me = _new(name)
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.sin(2 * math.pi * i / segs), -r * math.cos(2 * math.pi * i / segs), z)) for i in range(segs)] for z, r in prof]
    for j, (a, b) in enumerate(zip(rings[:-1], rings[1:])):
        zc = (prof[j][0] + prof[j + 1][0]) / 2
        for i in range(segs):
            phi = 2 * math.pi * (i + 0.5) / segs
            if phi > math.pi:
                phi -= 2 * math.pi
            if keep(phi, zc):
                bm.faces.new((a[i], a[(i + 1) % segs], b[(i + 1) % segs], b[i]))
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    sol = ob.modifiers.new('solid', 'SOLIDIFY')
    sol.thickness = thick
    sol.offset = -1
    sol.use_even_offset = True
    apply_mods(ob)
    bev(ob, 0.004)
    return ob


def slab(name, ref, z0, z1=None, depth=0.06, simplify=1.2, bevel=0.012, x_lim=None):
    """a flat part (cross, shield, plume) extruded from the picture's outline above z0."""
    m = ref.mask.copy()
    r0 = int(round(ref.bot - z0 / ref.unit))
    m[r0:] = 0
    if z1 is not None:
        m[:int(round(ref.bot - z1 / ref.unit))] = 0
    if x_lim is not None:
        a = int(ref.axis - x_lim / ref.unit)
        b = int(ref.axis + x_lim / ref.unit)
        m[:, :max(a, 0)] = 0
        m[:, b:] = 0
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cs, key=cv2.contourArea)
    c = cv2.approxPolyDP(c, simplify, True)[:, 0, :]
    pts = [((x - ref.axis) * ref.unit, (ref.bot - y) * ref.unit) for x, y in c]
    ob, me = _new(name)
    bm = bmesh.new()
    front = [bm.verts.new((x, -depth / 2, z)) for x, z in pts]
    back = [bm.verts.new((x, depth / 2, z)) for x, z in pts]
    f1 = bm.faces.new(front)
    f2 = bm.faces.new(back[::-1])
    n = len(pts)
    for i in range(n):
        bm.faces.new((front[i], back[i], back[(i + 1) % n], front[(i + 1) % n]))
    bmesh.ops.triangulate(bm, faces=[f1, f2])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    if bevel:
        bev(ob, bevel, segments=3)
    return ob


def gem(name, size, depth=None, at=(0, 0, 0), facing=(0, -1, 0), kind='rhomb'):
    """a cut stone. 'rhomb' is the lozenge seen on the pictures' bands, 'round' a cabochon."""
    ob, me = _new(name)
    bm = bmesh.new()
    d = depth or size * 0.5
    if kind == 'rhomb':
        w, h = size * 0.62, size
        ring = [bm.verts.new(p) for p in [(0, 0, h / 2), (w / 2, 0, 0), (0, 0, -h / 2), (-w / 2, 0, 0)]]
        inner = [bm.verts.new((p.co.x * 0.45, -d * 0.7, p.co.z * 0.45)) for p in ring]
        tip = bm.verts.new((0, -d, 0))
        back = bm.verts.new((0, d * 0.3, 0))
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((ring[i], ring[j], inner[j], inner[i]))
            bm.faces.new((inner[i], inner[j], tip))
            bm.faces.new((ring[j], ring[i], back))
    else:
        bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=8, radius=size / 2)
        bmesh.ops.scale(bm, vec=(1, d / size * 2, 1), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    ob.rotation_mode = 'QUATERNION'
    ob.rotation_quaternion = Vector((0, -1, 0)).rotation_difference(Vector(facing))
    ob.location = at
    return ob


def ball(name, r, at, segs=24):
    ob, me = _new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=segs // 2, radius=r)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob.location = at
    return ob


def bev(ob, w, segments=2):
    b = ob.modifiers.new('bevel', 'BEVEL')
    b.width = w
    b.segments = segments
    b.limit_method = 'ANGLE'
    b.angle_limit = math.radians(40)
    b.harden_normals = False
    apply_mods(ob)
    return ob


def apply_mods(ob):
    bpy.context.view_layer.objects.active = ob
    for m in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def around(ob, n, phase=0.0):
    """n copies of ob spun round the axis (the original is the first)."""
    out = [ob]
    for i in range(1, n):
        c = ob.copy()
        c.data = ob.data
        bpy.context.collection.objects.link(c)
        c.rotation_mode = 'XYZ'
        c.matrix_world = _rotz(phase + 2 * math.pi * i / n) @ ob.matrix_world
        out.append(c)
    return out


def _rotz(a):
    from mathutils import Matrix
    return Matrix.Rotation(a, 4, 'Z')


def join(obs, name):
    obs = [o for o in obs if o]
    for o in obs:
        o.select_set(False)
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    # make linked copies single-user first so the join keeps every copy
    for o in obs:
        if o.data.users > 1:
            o.data = o.data.copy()
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return ob


# ------------------------------------------------------------------ export
def mesh_arrays(ob, ratio=1.0):
    """triangles of ob (after an optional decimate) as game arrays: y up, front +z."""
    src = ob
    if ratio < 1:
        src = ob.copy()
        src.data = ob.data.copy()
        bpy.context.collection.objects.link(src)
        d = src.modifiers.new('dec', 'DECIMATE')
        d.ratio = ratio
        d.use_collapse_triangulate = True
        apply_mods(src)
    me = src.data
    me.calc_loop_triangles()
    uvl = me.uv_layers[0].data
    n_l = len(me.loops)
    cn = np.zeros(n_l * 3)
    me.corner_normals.foreach_get('vector', cn) if hasattr(me, 'corner_normals') else None
    cn = cn.reshape(-1, 3)
    vco = np.zeros(len(me.vertices) * 3)
    me.vertices.foreach_get('co', vco)
    vco = vco.reshape(-1, 3)
    uvs = np.zeros(n_l * 2)
    uvl.foreach_get('uv', uvs)
    uvs = uvs.reshape(-1, 2)
    lv = np.zeros(n_l, np.int64)
    me.loops.foreach_get('vertex_index', lv)
    tri_loops = np.zeros(len(me.loop_triangles) * 3, np.int64)
    me.loop_triangles.foreach_get('loops', tri_loops)
    # one game vertex per distinct (position, normal, uv)
    key = np.concatenate([lv[:, None].astype(np.float64), np.round(cn * 64), np.round(uvs * 8192)], 1)
    uniq, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.ravel()
    first = np.zeros(len(uniq), np.int64)
    first[inv[::-1]] = np.arange(n_l)[::-1]
    P = vco[lv[first]]
    N = cn[first]
    U = uvs[first]
    idx = inv[tri_loops]
    # Blender (x, y, z) -> game (x, z, -y)
    P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1)
    N = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1)
    # a corner of a face with no area (decimation leaves a few) has no normal: lit, it is NaN in
    # the game, and the bloom spreads one NaN pixel into a black block across the screen. Such
    # corners take the normal of the faces around them, or point straight up
    bad = np.linalg.norm(N, axis=1) < 1e-6
    if bad.any():
        t = idx.reshape(-1, 3)
        fn = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]])
        acc = np.zeros_like(N)
        for k in range(3):
            np.add.at(acc, t[:, k], fn)
        al = np.linalg.norm(acc, axis=1)
        fix = bad & (al > 1e-12)
        N[fix] = acc[fix] / al[fix, None]
        N[bad & ~fix] = (0.0, 1.0, 0.0)
    if src is not ob:
        bpy.data.objects.remove(src, do_unlink=True)
    return P, N, U, idx


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


TSR = os.environ.get('CHACK_TSR', '0') == '1'  # opt in while side colours are worked on


def _tsr_map(ref):
    """TripoSR's volume for the whole cut-out and how its axes land in the piece's world"""
    import tsr
    if getattr(ref, '_tsrm', None) is not None:
        return ref._tsrm
    if not tsr.available():
        return None
    v, box = tsr.volume(ref.crop, ref.mask)
    n = v.shape[0]
    ys, xs = np.nonzero(ref.mask > 127)
    xw0, xw1 = (xs.min() - ref.axis) * ref.unit, (xs.max() + 1 - ref.axis) * ref.unit
    zw0, zw1 = (ref.bot - ys.max() - 1) * ref.unit, (ref.bot - ys.min()) * ref.unit
    (d0, d1), (u0, u1), (a0, a1) = box
    sa, su = (xw1 - xw0) / (a1 - a0), (zw1 - zw0) / (u1 - u0)
    sd = (sa + su) / 2
    di = np.nonzero((v > 0).any((1, 2)))[0]
    dc = d0 + (di.min() + di.max()) / 2 / (n - 1) * (d1 - d0)
    ref._tsrm = dict(v=v, n=n, box=box, xw0=xw0, zw0=zw0, sa=sa, su=su, sd=sd, dc=dc)
    return ref._tsrm


def _tsr_field(ref, X, Z, res):
    """TripoSR's occupancy for the whole cut-out, resampled onto relief()'s (x, z) grid.
    Returns (f(gy) -> field over (y, z, x), half depth) or None when TripoSR isn't set up.
    Blender y is depth with the viewer at -y."""
    from scipy.ndimage import map_coordinates
    M = _tsr_map(ref)
    if M is None:
        return None
    v, n = M['v'], M['n']
    (d0, d1), (u0, u1), (a0, a1) = M['box']
    ia = ((X - M['xw0']) / M['sa']) / (a1 - a0) * (n - 1)
    iu = ((Z - M['zw0']) / M['su']) / (u1 - u0) * (n - 1)
    half = max(M['dc'] - d0, d1 - M['dc']) * M['sd']

    def field(gy):
        idd = ((M['dc'] - gy / M['sd']) - d0) / (d1 - d0) * (n - 1)
        D = np.broadcast_to(idd[:, None, None], (len(gy),) + X.shape)
        U = np.broadcast_to(iu[None], D.shape)
        A = np.broadcast_to(ia[None], D.shape)
        return map_coordinates(v, [D.ravel(), U.ravel(), A.ravel()], order=1, cval=-5.0).reshape(D.shape)
    return field, half


class _View:
    """a TripoSR view of a piece, shaped like a Ref so paint_cell can paint from it"""
    def __init__(self, crop, mask, axis, bot, unit):
        self.crop, self.mask, self.axis, self.bot, self.unit = crop, mask, axis, bot, unit


def tsr_views(ref):
    """back, left and right views of the piece from TripoSR, colour-matched to the front
    picture. Back: columns = x as seen from the front; sides: columns = Blender y."""
    import tsr
    M = _tsr_map(ref)
    v, n = M['v'], M['n']
    (d0, d1), (u0, u1), (a0, a1) = M['box']
    occ = v > 0
    ax = lambda lo, hi: lo + np.arange(n) / (n - 1) * (hi - lo)
    D, U, A = ax(d0, d1), ax(u0, u1), ax(a0, a1)

    def first(axis, rev):
        o = np.flip(occ, axis) if rev else occ
        hit = o.any(axis)
        idx = o.argmax(axis)
        return (n - 1 - idx if rev else idx), hit
    out = {}
    # front (to match colours), back: along depth; TripoSR depth grows towards the camera
    for name, axis, rev in (('front', 0, True), ('back', 0, False), ('left', 2, False), ('right', 2, True)):
        idx, hit = first(axis, rev)
        if axis == 0:     # grid (u, a)
            uu, aa = np.meshgrid(np.arange(n), np.arange(n), indexing='ij')
            pts = np.stack([D[idx], A[aa], U[uu]], -1)
        else:             # grid (d, u)
            dd, uu = np.meshgrid(np.arange(n), np.arange(n), indexing='ij')
            pts = np.stack([D[dd], A[idx], U[uu]], -1)
        rgb = np.zeros(pts.shape, np.float32)
        rgb[hit] = tsr.colour(ref.crop, ref.mask, pts[hit])
        out[name] = (rgb, hit)
    # colour match: TripoSR's front against the picture's own front, per channel
    rgb, hit = out['front']
    stepx, stepz = M['sa'] * (a1 - a0) / (n - 1), M['su'] * (u1 - u0) / (n - 1)
    X = M['xw0'] + np.arange(n) * stepx
    Z = M['zw0'] + np.arange(n) * stepz
    mx = (ref.axis + X[None, :] / ref.unit + 0 * Z[:, None]).astype(np.float32)
    my = (ref.bot - Z[:, None] / ref.unit + 0 * X[None, :]).astype(np.float32)
    pic = cv2.remap(ref.crop, mx, my, cv2.INTER_AREA)[..., ::-1].astype(np.float32) / 255
    pm = cv2.remap(ref.mask, mx, my, cv2.INTER_NEAREST) > 127
    ok = hit & pm
    gain, off = np.ones(3, np.float32), np.zeros(3, np.float32)
    if ok.sum() > 50:
        for c in range(3):
            a_, b_ = rgb[..., c][ok], pic[..., c][ok]
            gain[c] = b_.std() / max(a_.std(), 1e-3)
            off[c] = b_.mean() - gain[c] * a_.mean()
    views = {}
    for name, view in (('back', 1), ('left', 2), ('right', 3)):
        rgb, hit = out[name]
        rgb = np.clip(rgb * gain + off, 0, 1)
        if name == 'back':     # rows: u up -> image rows down; columns: a (x)
            img, m = rgb[::-1], hit[::-1]
            unit_x, z_step = stepx, stepz
            axis = -M['xw0'] / stepx
        else:                  # rows: u; columns: world y = -(d - dc) * sd, increasing
            img, m = rgb.transpose(1, 0, 2)[::-1, ::-1], hit.T[::-1, ::-1]
            stepy = M['sd'] * (d1 - d0) / (n - 1)
            unit_x, z_step = stepy, stepz
            # column c holds d index n-1-c; y = -(d - dc) * sd
            axis = (n - 1) - (M['dc'] - d0) / (d1 - d0) * (n - 1)
        # square pixels: resize rows so a row is unit_x tall
        h2 = max(2, int(round(n * z_step / unit_x)))
        img = cv2.resize((img[..., ::-1] * 255).astype(np.uint8), (n, h2), interpolation=cv2.INTER_CUBIC)
        m = cv2.resize(m.astype(np.uint8) * 255, (n, h2), interpolation=cv2.INTER_NEAREST)
        bot = (h2 - 1) + M['zw0'] / unit_x
        views[view] = _View(img, m, axis, bot, unit_x)
    return views


def set_uv_box(ob, t):
    """hero pieces: faces facing the viewer take the front picture, the rest the back, left or
    right TripoSR views"""
    me = ob.data
    if not me.uv_layers:
        me.uv_layers.new(name='uv')
    uvl = me.uv_layers[0].data
    bpy.context.view_layer.update()
    mw = ob.matrix_world
    nm = mw.to_3x3()
    for poly in me.polygons:
        nv = nm @ poly.normal
        # the back shows the front picture through, as the classic sets do: on the table each
        # army is seen from both sides, and the picture's own front reads far better than
        # TripoSR's guess at a back
        if abs(nv.y) > 0.35:
            view = 0
        else:
            view = 2 if nv.x < 0 else 3
        for li in poly.loop_indices:
            co = mw @ me.vertices[me.loops[li].vertex_index].co
            uvl[li].uv = cell_uv(t, co.y if view >= 2 else co.x, co.z, view)


def relief(name, ref, z0, z1=None, thick=0.36, power=0.55, res=0.006, smooth=6, x_view='side', taper=None, use_tsr=None):
    """a rounded solid from a flat outline (the knight's head seen side on): the outline is
    swollen into the depth axis by its distance to the edge, like a carved relief cut free, so
    the muzzle and ears stay thin and the neck full. Blender x/z = the picture, y = depth."""
    from scipy.ndimage import distance_transform_edt
    from skimage.measure import marching_cubes
    if use_tsr is None:
        use_tsr = TSR
    m = ref.mask.copy()
    m[int(round(ref.bot - z0 / ref.unit)):] = 0
    if z1 is not None:
        m[:int(round(ref.bot - z1 / ref.unit))] = 0
    ys, xs = np.nonzero(m)
    # resample the outline onto a res-sized grid
    xw0, xw1 = (xs.min() - ref.axis) * ref.unit - 0.02, (xs.max() - ref.axis) * ref.unit + 0.02
    zw0, zw1 = (ref.bot - ys.max()) * ref.unit - 0.02, (ref.bot - ys.min()) * ref.unit + 0.02
    gx = np.arange(xw0, xw1, res)
    gz = np.arange(zw0, zw1, res)
    X, Z = np.meshgrid(gx, gz)
    mx = (ref.axis + X / ref.unit).astype(np.float32)
    my = (ref.bot - Z / ref.unit).astype(np.float32)
    mm = cv2.remap(m, mx, my, cv2.INTER_LINEAR, borderValue=0) > 127
    dt = distance_transform_edt(mm) * res
    half = thick / 2 * (dt / max(dt.max(), 1e-6)) ** power
    # thin parts (a trident's prongs, a staff) keep a little round body instead of vanishing
    half = np.where(mm, np.maximum(half, np.minimum(dt * 1.0, 0.0) + 1.6 * res), half)
    if taper is not None:
        half = half * taper(X, Z)
    T = _tsr_field(ref, X, Z, res) if use_tsr else None
    yr = thick / 2 if T is None else max(thick / 2, T[1])
    gy = np.arange(-yr - 0.02, yr + 0.02, res)
    # signed field: inside when |y| < half(x, z)
    F = half[None, :, :] - np.abs(gy)[:, None, None]
    if T is not None:
        # the true depth from TripoSR, cut to the picture's own outline; columns it missed
        # (a staff or prong thinner than its grid) keep the swollen outline
        # only TripoSR's front and back depth per column, smoothed, is kept: its surface is
        # lumpy, while the picture's own outline and a smooth swell read far better from the front
        from scipy.ndimage import gaussian_filter
        Ft = T[0](gy) > 0
        hit = Ft.any(0) & mm
        idx = np.arange(len(gy))[:, None, None]
        yf = np.where(Ft, gy[idx], np.inf).min(0)
        yb = np.where(Ft, gy[idx], -np.inf).max(0)
        fill_f = np.where(hit, yf, -half)
        fill_b = np.where(hit, yb, half)
        sig = max(2.0, 0.035 / res)
        w = gaussian_filter(mm.astype(np.float32), sig) + 1e-6
        yf_s = gaussian_filter(np.where(mm, fill_f, 0), sig) / w
        yb_s = gaussian_filter(np.where(mm, fill_b, 0), sig) / w
        c = (yf_s + yb_s) / 2
        e = np.maximum((yb_s - yf_s) / 2, 1.6 * res)
        # the edge is rounded off over a short band inside the outline
        q = np.clip(dt / 0.05, 0, 1) ** 0.5
        F = (e * q)[None] - np.abs(gy[:, None, None] - c[None])
    F[:, ~mm] = -res
    verts, faces, _, _ = marching_cubes(np.pad(F, 1, constant_values=-1), 0)
    verts -= 1
    vy, vz, vx = verts[:, 0] * res + gy[0], verts[:, 1] * res + gz[0], verts[:, 2] * res + gx[0]
    ob, me = _new(name)
    me.from_pydata(np.stack([vx, vy, vz], 1).tolist(), [], faces[:, ::-1].tolist())
    me.update()
    for p in me.polygons:
        p.use_smooth = True
    if smooth:
        s = ob.modifiers.new('smooth', 'CORRECTIVE_SMOOTH')
        s.iterations = smooth
        s.smooth_type = 'LENGTH_WEIGHTED'
        s.use_only_smooth = True
        apply_mods(ob)
    d = ob.modifiers.new('dec', 'DECIMATE')
    d.ratio = 0.35
    apply_mods(ob)
    return ob


def recast(ref, body=None, gem=None, whole=False, light=False, **cls):
    """the same cut-out recoloured: body (BGR) recasts the stone keeping its veins and shading,
    gem (BGR) recolours the stones. Used when a picture shows only one side of a piece."""
    import copy
    out = copy.copy(ref)
    img = ref.crop.astype(np.float32)
    ids = classify(ref.crop, **cls)
    if whole:
        ids[:] = 0
    lum = img.mean(2, keepdims=True) / 255
    if body is not None and light:
        # dark stone recast as light (ivory): the stone's own shading, lifted and compressed
        b = np.array(body, np.float32)
        m = lum[ids == 0].mean() if (ids == 0).any() else 0.2
        rec = b * np.clip(0.86 + 0.9 * (lum - m), 0.55, 1.08)
        img[ids == 0] = rec[ids == 0]
    elif body is not None:
        b = np.array(body, np.float32)
        # dark stone: shadows stay deep, the polish keeps its highlights
        rec = b * (0.35 + 1.3 * lum) + 255 * np.clip(lum - 0.82, 0, 1) * 2.2
        img[ids == 0] = rec[ids == 0]
    if gem is not None:
        g = np.array(gem, np.float32)
        img[ids == 2] = (g * (0.25 + 1.1 * lum))[ids == 2]
    out.crop = img.clip(0, 255).astype(np.uint8)
    return out


def stack(parts, unit, name='stack'):
    """a new cut-out made of horizontal slices of others, bottom first: [(ref, z0, z1), ...].
    Each slice is rescaled to `unit` and centred on its own axis. Used to make a piece the
    pictures do not show straight on (a pawn from the set's own base, collar and pearl)."""
    import copy
    W = int(1.3 / unit)
    rows_img, rows_mask = [], []
    for ref, z0, z1 in parts:
        y0, y1 = int(round(ref.bot - z1 / ref.unit)), int(round(ref.bot - z0 / ref.unit))
        h_out = max(1, int(round((z1 - z0) / unit)))
        k = ref.unit / unit
        xs = (np.arange(W) - W / 2) / k + ref.axis
        ys = y0 + (np.arange(h_out) + 0.5) / h_out * (y1 - y0)
        X, Y = np.meshgrid(xs.astype(np.float32), ys.astype(np.float32))
        src = dilate_fill(ref.crop, ref.mask, 30)
        rows_img.append(cv2.remap(src, X, Y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE))
        rows_mask.append(cv2.remap(ref.mask, X, Y, cv2.INTER_LINEAR, borderValue=0))
    img = np.vstack(rows_img[::-1])
    m = np.vstack(rows_mask[::-1])
    m = np.where(m > 127, 255, 0).astype(np.uint8)
    pad = 12
    img = cv2.copyMakeBorder(img, pad, pad, 0, 0, cv2.BORDER_REPLICATE)
    m = cv2.copyMakeBorder(m, pad, pad, 0, 0, cv2.BORDER_CONSTANT, value=0)
    out = copy.copy(parts[0][0])
    out.crop, out.mask, out.unit = img, m, unit
    ys, xs = np.nonzero(m)
    out.top, out.bot, out.axis = int(ys.min()), int(ys.max()), W / 2
    return out


def ball_slice(ref):
    """(z0, z1) of the round head on top of a cut-out (pawns): from the top down to where the
    outline first narrows back after its widest row."""
    ws = [(z, w) for z, w in ref.profile(step_px=1, tol=0, smooth=1.5)][::-1]
    top = ws[0][0]
    widest = max(ws[:len(ws) // 2], key=lambda p: p[1])
    return top - 2 * widest[1], top


def compose(name, top, cut_y, base, base_w, recolour=None, top_kw=None, base_kw=None, pad=14, bg=(40, 40, 40)):
    """a piece whose foot is hidden in its picture (pieces standing behind pawns on a board):
    the visible figure down to row cut_y, set on a plinth cut from another piece's picture,
    scaled to base_w picture pixels wide and optionally recoloured ((mul_bgr, add_bgr)).
    top and base are (picture, box). Returns (path, box, mask) for Ref(path, box, mask=mask)."""
    import os
    (tp, tb), (bp, bb) = top, base
    T = Ref(tp, (tb[0], tb[1], tb[2], cut_y), unit=1.0, seg='sam', foot=0, **(top_kw or {}))
    B = Ref(bp, bb, unit=1.0, seg='sam', foot=0, **(base_kw or {}))

    def tight(r, y_hi=None):
        m = r.mask if y_hi is None else r.mask[:y_hi]
        ys, xs = np.nonzero(m)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        return r.crop[y0:y1, x0:x1], m[y0:y1, x0:x1]
    T.mask[max(0, cut_y - max(0, tb[1] - 14)):] = 0   # nothing below the cut (a pawn in front)
    ti, tm = tight(T)
    bi, bm = tight(B)
    s = base_w / bi.shape[1]
    bi = cv2.resize(bi, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    bm = cv2.resize(bm, (bi.shape[1], bi.shape[0]), interpolation=cv2.INTER_NEAREST)
    if recolour:
        mul, add = recolour
        bi = np.clip(bi.astype(np.float32) * np.array(mul, np.float32) + np.array(add, np.float32), 0, 255).astype(np.uint8)
    # the figure's axis: the middle of its lowest rows
    rows = tm[-max(3, tm.shape[0] // 12):]
    cols = [((np.nonzero(r)[0].min() + np.nonzero(r)[0].max()) / 2) for r in rows if np.any(r)]
    ax = float(np.median(cols))
    ov = max(2, bi.shape[0] // 6)   # the figure's hem sinks a little into the plinth
    W = int(max(ax, tm.shape[1] - ax, bi.shape[1] / 2) * 2) + 2 * pad
    H = tm.shape[0] + bi.shape[0] - ov + 2 * pad
    img = np.zeros((H, W, 3), np.uint8)
    img[:] = bg
    m = np.zeros((H, W), np.uint8)
    cx = W / 2
    tx, ty = int(round(cx - ax)), pad
    bx, by = int(round(cx - bi.shape[1] / 2)), pad + tm.shape[0] - ov
    sel = bm > 0
    img[by:by + bi.shape[0], bx:bx + bi.shape[1]][sel] = bi[sel]
    m[by:by + bi.shape[0], bx:bx + bi.shape[1]][sel] = 255
    sel = tm > 0
    img[ty:ty + tm.shape[0], tx:tx + tm.shape[1]][sel] = ti[sel]
    m[ty:ty + tm.shape[0], tx:tx + tm.shape[1]][sel] = 255
    out = os.path.join(os.environ.get('COMPOSE_DIR', '/tmp/claude-0/compose'), name + '.png')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    cv2.imwrite(out, img)
    return out, (pad, pad, W - pad, H - pad), m
