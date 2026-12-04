#!/usr/bin/env python3
"""Cuts the website's icons out of the owner's mock-ups with soft edges.

    python3 apps/website/tools/cut-icons.py [names]      e.g. ... cut-icons.py tr-endgame,free

Each icon in tools/icon-cuts.json is taken from its place in a mock-up (the pictures are kept in
the project's files, /mnt/project-files/website-refs and characters-ref), enlarged four times with
Swin2SR and split from the card it sits on:

  * the card's own ground B under the icon is a smooth surface fitted through the card around it,
    hugging its darker side so that glows are not taken for ground;
  * every pixel P is then written as a colour F and an opacity a with a*F + (1-a)*B = P exactly.
    The object itself is opaque; its glow, shadow, sparkles and floor reflection are as
    see-through as they can be, so on the page they ride on the page's own card. There is no
    threshold edge anywhere, so no halo and no blotch;
  * a soft window takes the picture to nothing at the edge of the cut (a rectangle, or a ring
    around the round badges), and things that are not the icon (a ribbon, a frame) are painted
    out with the ground first.

The square pictures put the object's longer side at 1/frame of the side (the glow fills the rest);
the page scales those images by 0.96 * frame (the CSS `scale` on each .ic3d), so the object is the
size it was. Writes img/ic-<name>.webp and a contact sheet, tools/out/icons/cuts.png, of each
mock-up's own picture next to the cut on the page's card colour.

Needs numpy, scipy, Pillow, onnxruntime and the Swin2SR x4 model (Xenova/swin2SR-realworld-sr-x4-
64-bsrgan-psnr, onnx) at $SR_MODEL.
"""
import hashlib, json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
REFS = os.environ.get('ICON_REFS', '/mnt/project-files')
CACHE = os.environ.get('ICON_CACHE', os.path.join(HERE, 'out', 'cut-cache'))
LUM = np.array([.3, .59, .11])
_sr = None


def sr4(c):
    global _sr
    if _sr is None:
        import onnxruntime as ort
        _sr = ort.InferenceSession(os.environ['SR_MODEL'], providers=['CPUExecutionProvider'])
    c = c.astype(np.float32) / 255
    h, w = c.shape[:2]
    c = np.pad(c, ((0, (-h) % 8), (0, (-w) % 8), (0, 0)), mode='reflect')
    o = _sr.run(None, {_sr.get_inputs()[0].name: c.transpose(2, 0, 1)[None]})[0][0]
    return (o.transpose(1, 2, 0).clip(0, 1) * 255)[:h * 4, :w * 4]


def enlarged(src, box, sr=True):
    """The cut, four times larger through Swin2SR, or (when the page needs no more than 1.6 times the
    mock-up's pixels) twice larger with Lanczos."""
    im = Image.open(os.path.join(REFS, src)).convert('RGB').crop(tuple(box))
    if not sr:
        return np.asarray(im.resize((im.width * 2, im.height * 2), Image.LANCZOS)).astype(np.float32)
    raw = np.asarray(im)
    key = hashlib.md5((src + repr(list(box))).encode()).hexdigest()[:16]
    path = os.path.join(CACHE, key + '.npy')
    if os.path.exists(path):
        return np.load(path)
    c = sr4(raw).astype(np.float32)
    os.makedirs(CACHE, exist_ok=True)
    np.save(path, c)
    return c


def poly(xx, yy, deg):
    f = [np.ones_like(xx)]
    for d in range(1, deg + 1):
        f += [xx ** (d - i) * yy ** i for i in range(d + 1)]
    return np.stack(f, -1)


def ground(c, keep, deg):
    """A smooth surface through the pixels in keep, hugging their darker side (glows stay out)."""
    h, w = keep.shape
    yy, xx = np.mgrid[0:h, 0:w]
    X = poly(xx / w - .5, yy / h - .5, deg)
    idx = np.flatnonzero(keep.ravel())
    if len(idx) > 60000:
        idx = idx[np.linspace(0, len(idx) - 1, 60000).astype(int)]
    A, Y = X.reshape(-1, X.shape[-1])[idx], c.reshape(-1, 3)[idx]
    L = Y @ LUM
    wt = np.ones(len(idx))
    for _ in range(8):
        sw = np.sqrt(wt)[:, None]
        co = np.linalg.lstsq(A * sw, Y * sw, rcond=None)[0]
        r = L - (A @ co) @ LUM
        s = 1.4826 * np.median(np.abs(r)) + .5
        wt = np.where(r > s, (s / np.maximum(r, 1e-6)) ** 2, 1.0)
        wt = np.where(r < -3 * s, (3 * s / np.maximum(-r, 1e-6)) ** 2, wt)
    return (X @ co).clip(0, 255)


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def band(R, keep, frac, k):
    """The glow under a card's top border, row by row (a smooth ground cannot follow it), in the
    top frac of the cut."""
    h = R.shape[0]
    rr = np.full((h, 3), np.nan)
    for y in range(h):
        s = keep[y]
        if s.sum() >= 16:
            rr[y] = np.median(R[y, s], axis=0)
    ys = np.arange(h)
    ok = ~np.isnan(rr[:, 0])
    if not ok.any():
        return np.zeros((h, 3))
    for ch in range(3):
        rr[:, ch] = np.interp(ys, ys[ok], rr[ok, ch])
    rr = ndi.gaussian_filter1d(rr, 1.5 * k, axis=0)
    rr = np.minimum.accumulate(np.maximum(rr, 0), axis=0)     # it only fades away from the border
    return rr * (1 - smooth((ys - frac * h) / (.1 * h)))[:, None]


def boxes(spec, key, scale):
    return [[int(round(v * scale)) for v in b] for b in spec.get(key, [])]


def mirrored(c, spec, k):
    """Something in the way (Premium's ribbon) replaced by the other half of a symmetric icon:
    'mirror': [axis x, [x0, y0, x1, y1]], in the mock-up's pixels, blended in over 'feather' px."""
    axis, (mx0, my0, mx1, my1) = spec['mirror']
    x0, y0 = spec['box'][:2]
    h, w = c.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    ax = (axis - x0) * k
    src = np.clip(np.round(2 * ax - xx).astype(int), 0, w - 1)
    flip = c[yy, src]
    f = spec.get('feather', 10) * k
    inside = (smooth((xx - (mx0 - x0) * k + f) / f) * smooth(((mx1 - x0) * k - xx + f) / f) *
              smooth((yy - (my0 - y0) * k + f) / f) * smooth(((my1 - y0) * k - yy + f) / f))
    return c * (1 - inside[..., None]) + flip * inside[..., None]


def cut(spec):
    x0, y0, x1, y1 = spec['box']
    c = enlarged(spec['src'], spec['box'], spec.get('sr', True))
    h, w = c.shape[:2]
    k = w / (x1 - x0)                       # 4: the enlargement
    if 'mirror' in spec:
        c = mirrored(c, spec, k)
    yy, xx = np.mgrid[0:h, 0:w]
    # where the icon is: far from a first, flat ground through the cut's rim
    rim = np.zeros((h, w), bool)
    b = max(6, int(.04 * min(h, w)))
    rim[:b] = rim[-b:] = True
    rim[:, :b] = rim[:, -b:] = True
    off = np.zeros((h, w), bool)            # not ground, not icon: painted out (in the mock-up's pixels)
    for a, bb, cc, dd in boxes(spec, 'erase', k):
        off[max(0, bb):dd, max(0, a):cc] = True
    if 'circle' in spec:                    # a round badge: its ring of ground is the rim
        cx, cy, r = [v * k for v in spec['circle']]
        dist = np.hypot(xx - (cx - x0 * k), yy - (cy - y0 * k))
        rim = (dist > r + 3 * k) & (dist < r + 9 * k)
    B = ground(c, rim & ~off, 1)
    thr = spec.get('thr', 40)
    for _ in range(3):
        d = np.abs(c - B).max(2)
        m = ndi.binary_closing(d > thr, iterations=3)
        m = ndi.binary_fill_holes(m)
        m = ndi.binary_opening(m, iterations=2) & ~off
        lab, n = ndi.label(m)
        if n:
            sz = ndi.sum(m, lab, range(1, n + 1))
            m = np.isin(lab, 1 + np.flatnonzero(sz > max(400, .03 * sz.max())))
        keep = ~ndi.binary_dilation(m, iterations=max(4, int(spec.get('grow', .1) * max(h, w)))) & ~off
        if 'circle' in spec:
            keep = rim & ~off
        if keep.sum() < 2000:
            keep = rim & ~off
        B = ground(c, keep, spec.get('deg', 2))
    obj = m
    if spec.get('rows'):
        B = B + band(c - B, keep, spec['rows'], k)[:, None, :]
    P = c.copy()
    e = np.clip(ndi.gaussian_filter(off.astype(np.float32), 2 * k) * 1.6, 0, 1)
    if off.any() and not spec.get('disc'):
        P = B + (P - B) * (1 - e)[..., None]
    D = P - B
    g = spec.get('gate', 1.5)               # the mock-up's grain is not part of the icon
    D = np.sign(D) * np.maximum(np.abs(D) - g, 0)
    if spec.get('rows'):                    # and no shadow under the border, where nothing casts one
        top = 1 - smooth((np.arange(h) - spec['rows'] * h) / (.1 * h))
        bare = 1 - ndi.gaussian_filter(ndi.binary_dilation(obj, iterations=int(2 * k)).astype(np.float32), k)
        D = np.where(D < 0, D * (1 - top[:, None] * bare)[..., None], D)
    disc = 0
    if spec.get('disc'):
        # a round badge: the disc itself is opaque, and its glow is made the same all the way round
        # from its clean side (spec 'side', degrees), so no neighbour or tab shows past its rim
        cx, cy, r = [v * k for v in spec['circle']]
        cxr, cyr = cx - x0 * k, cy - y0 * k
        dist = np.hypot(xx - cxr, yy - cyr)
        ang = np.degrees(np.arctan2(yy - cyr, xx - cxr)) % 360
        lo, hi = spec.get('side', [150, 210])
        side = (ang >= lo) & (ang <= hi) & ~off
        bins = np.round(dist).astype(int)
        prof = np.zeros((bins.max() + 1, 3), np.float32)
        for b_ in range(int(r), bins.max() + 1):
            s = side & (bins == b_)
            if s.any():
                prof[b_] = np.median(D[s], axis=0)
            else:
                prof[b_] = prof[b_ - 1]
        wgt = np.maximum(smooth((dist - r - k) / (3 * k)), e)
        if 'gem' in spec:                   # something on the rim that stands out past it (Frames' ruby)
            g0, g1, gr = spec['gem']
            wgt = np.where((ang >= g0) & (ang <= g1) & (dist < r + gr * k), 0, wgt)
        D = D * (1 - wgt[..., None]) + prof[bins] * wgt[..., None]
        disc = 1 - smooth((dist - (r - k)) / k)
    up = np.where(D > 0, D / np.maximum(255 - B, 1), 0)
    dn = np.where(D < 0, -D / np.maximum(B, 1), 0)
    amin = np.maximum(up, dn).max(2).clip(0, 1)
    solid = ndi.binary_opening(amin > spec.get('solid', .8), iterations=2)
    core = ndi.gaussian_filter(ndi.binary_erosion(solid, iterations=1).astype(np.float32), 2.5)
    a = np.maximum(np.maximum(amin, core.clip(0, 1)), disc)
    if spec.get('fill'):
        # a figure with no glow of its own (the friends): solid inside its outline, so its dark fur and
        # clothes keep their colour on any ground; gaps that show the backdrop stay open
        d = np.abs(c - B).max(2)
        m2 = ndi.binary_closing(d > spec['fill'], iterations=2)
        holes, nh = ndi.label(ndi.binary_fill_holes(m2) & ~m2)
        for i in range(1, nh + 1):
            hm = holes == i
            if np.median(d[hm]) > 12:
                m2 |= hm
        m2 = ndi.binary_opening(m2, iterations=2)
        lab, n = ndi.label(m2)
        if n:
            sz = ndi.sum(m2, lab, range(1, n + 1))
            m2 = np.isin(lab, 1 + np.flatnonzero(sz > .05 * sz.max()))
        inner = ndi.gaussian_filter(ndi.binary_erosion(m2, iterations=int(1.5 * k)).astype(np.float32), 1.2 * k)
        a = np.maximum(a, inner.clip(0, 1))
    F = (B + D / np.maximum(a, 1e-4)[..., None]).clip(0, 255)
    # the window: to nothing at the edges of the cut, or outside the badge's ring
    if 'circle' in spec:
        cx, cy, r = [v * k for v in spec['circle']]
        dist = np.hypot(xx - (cx - x0 * k), yy - (cy - y0 * k))
        win = 1 - smooth((dist - r - spec.get('ring', 2) * k) / (spec.get('glow', 8) * k))
    else:
        f = spec.get('fade', .1)
        sides = dict({'left': 1, 'right': 1, 'top': 1, 'bottom': 1}, **spec.get('sides', {}))
        win = (smooth(xx / max(1, sides['left'] * f * w)) * smooth((w - 1 - xx) / max(1, sides['right'] * f * w)) *
               smooth(yy / max(1, sides['top'] * f * h)) * smooth((h - 1 - yy) / max(1, sides['bottom'] * f * h)))
    return dict(c=c, B=B, F=F, A=a * win, obj=obj, k=k)


def resize(F, A, size):
    """Premultiplied resize, so no dark or bright rim appears where the opacity changes."""
    pm = np.dstack([F * A[..., None], A])
    out = np.dstack([np.asarray(Image.fromarray(pm[..., i].astype(np.float32)).resize(size, Image.LANCZOS)) for i in range(4)])
    al = out[..., 3].clip(0, 1)
    col = np.where(al[..., None] > 1e-3, out[..., :3] / np.maximum(al, 1e-3)[..., None], 0)
    return np.dstack([col.clip(0, 255), al * 255]).round().astype(np.uint8)


def frame(r, spec):
    """A square around the object (its longer side 1/frame of the square), or the cut trimmed to
    what shows ('tight', for the friends and the ladder's small pieces)."""
    F, A = r['F'], r['A']
    h, w = A.shape
    if spec.get('frame') == 'tight':
        ys, xs = np.where(A > .02)
        t, l, bt, rt = ys.min(), xs.min(), ys.max() + 1, xs.max() + 1
        F, A = F[t:bt, l:rt], A[t:bt, l:rt]
        H = spec.get('height', 460)
        return resize(F, A, (round(A.shape[1] * H / A.shape[0]), H))
    ys, xs = np.where(r['obj'])
    oy0, oy1, ox0, ox1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    S = max(oy1 - oy0, ox1 - ox0) * spec.get('frame', 1.5)
    cx = (ox0 + ox1) / 2 + spec.get('shift', [0, 0])[0] * S
    cy = (oy0 + oy1) / 2 + spec.get('shift', [0, 0])[1] * S
    X0, Y0, Si = int(round(cx - S / 2)), int(round(cy - S / 2)), int(round(S))
    FF, AA = np.zeros((Si, Si, 3), np.float32), np.zeros((Si, Si), np.float32)
    sx0, sy0, sx1, sy1 = max(0, X0), max(0, Y0), min(w, X0 + Si), min(h, Y0 + Si)
    FF[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = F[sy0:sy1, sx0:sx1]
    AA[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = A[sy0:sy1, sx0:sx1]
    yy, xx = np.mgrid[0:Si, 0:Si]
    m = .05 * Si                             # and soft where the square cuts the glow
    AA *= smooth(xx / m) * smooth((Si - 1 - xx) / m) * smooth(yy / m) * smooth((Si - 1 - yy) / m)
    Z = spec.get('size', 512)
    return resize(FF, AA, (Z, Z))


def main():
    table = json.load(open(os.path.join(HERE, 'icon-cuts.json')))
    only = sys.argv[1].split(',') if len(sys.argv) > 1 else None
    out_dir = os.path.join(HERE, 'out', 'icons')
    os.makedirs(out_dir, exist_ok=True)
    rows = []
    for name, spec in table.items():
        if name.startswith('_') or (only and name not in only):
            continue
        r = cut(spec)
        rgba = frame(r, spec)
        im = Image.fromarray(rgba, 'RGBA')
        im.save(os.path.join(SITE, 'img', 'ic-%s.webp' % name), 'WEBP', quality=spec.get('q', 88), method=6)
        im.save(os.path.join(out_dir, 'ic-%s.png' % name))
        # the contact sheet: the mock-up's own picture, and the cut on the page's card colour
        ref = Image.fromarray(r['c'].astype(np.uint8)).convert('RGB')
        ref.thumbnail((320, 220))
        card = Image.new('RGBA', im.size, (44, 30, 22, 255))
        card.alpha_composite(im)
        card = card.convert('RGB')
        card.thumbnail((220, 220))
        row = Image.new('RGB', (560, 230), (12, 8, 6))
        row.paste(ref, (5, 5))
        row.paste(card, (335, 5))
        ImageDraw.Draw(row).text((5, 216), name, fill=(240, 220, 160))
        rows.append(row)
        print(name, im.size, flush=True)
    if rows:
        cols = 3
        sheet = Image.new('RGB', (560 * cols, 230 * ((len(rows) + cols - 1) // cols)), (0, 0, 0))
        for i, row in enumerate(rows):
            sheet.paste(row, ((i % cols) * 560, (i // cols) * 230))
        sheet.save(os.path.join(out_dir, 'cuts.png'))


if __name__ == '__main__':
    main()
