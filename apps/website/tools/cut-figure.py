"""Rooky and his friends, cut out of the owner's character sheets, hair and all, for the places where they sit at a table.

    python3 apps/website/tools/cut-figure.py [rooky,truffle,...]     # film/rooky.webp and film/friend-<id>.webp

The sheets are in the project's files (characters-ref/, read from $ICON_REFS, default /mnt/project-files). A sheet's ground is
one dark, slowly changing brown: whatever differs from it is the figure, and the brown that shines through the soft edge of
the hair is taken out of it again. The cut is then enlarged and sharpened a little. What a sheet needs beside that:

    box    where the figure stands on it                    scale  how much larger the page needs it
    keep   outlines that stay whole although they are as dark as the ground (a blazer, an eyelid)
    hole   outlines of ground that the figure closes in     seed   one spot of it each, where its own edge is soft
    glass  lenses one can see through (x, y, rx, ry)        light  for pale fur, whose tips keep a dark seam otherwise
    skip   boxes of the sheet's own lettering beside the figure

Needs Pillow and numpy; about ten seconds a figure. Rooky's face is moved by src/rooky.js, whose numbers are pixels of this
picture, and the page seats each friend by the size of theirs (SIT in src/index.html): cut them the same size again.
"""
import os, pathlib, sys
import numpy as np
from PIL import Image, ImageDraw

REFS = pathlib.Path(os.environ.get('ICON_REFS', '/mnt/project-files')) / 'characters-ref'
OUT = pathlib.Path(__file__).resolve().parents[1] / 'film'
FIGURES = {
    'rooky': dict(sheet='horse', box=(62, 20, 566, 716), scale=2, skip=[(348, 14, 600, 48), (40, 10, 80, 60)], glass=[(427, 152.7, 13.6, 14.4)],
                  keep='375.3,134.5 376.6,129.6 381.3,128 385.3,128.8 388.7,130 394.7,128.8 394,132 391.5,137 388.5,135 384.7,132.4 378,133.4 376.4,138'),
    'truffle': dict(sheet='bunny', box=(605, 158, 1065, 708), light=1),
    'zippy': dict(sheet='squirrel', box=(640, 238, 1035, 700), light=1, seed=[(768, 545), (745, 505)],
                  hole='733.7,469.4 744.9,493.9 759.6,510.5 775.3,523.3 790,536 801.2,555.6 794.9,564.5 779.2,581.1 757.6,590 755.3,583.1 762,569.4 763.1,543.9 758.6,529.2 742,523.9 733.7,523.9 736.7,500.7 734.1,485'),
    'ivy': dict(sheet='giraffe', box=(660, 218, 1020, 706), light=.9, seed=[(772, 535)]),
    'shelly': dict(sheet='tortoise', box=(640, 244, 1095, 694), light=.7,
                   keep='756.7,523 733.8,515 704.6,540 678,579.6 663,623 656.7,673 656.7,690 1083,690 1083,648 1070,606.7 1050,565 1021,529 1001,510 977.5,506 960,500 930,470 880,470 820,470 780,490'),
    'rocco': dict(sheet='raccoon', box=(640, 222, 1086, 700), light=1,
                  keep='783.8,530 806.7,503 852.5,505 860.8,561.7 927.5,568 969,578 985.8,599 1006.7,628 1023,661.7 1033.8,690.8 1031.7,697 681.7,697 652.5,690.8 652.5,674 665,645 683.8,611.7 702.5,574 723,553 752.5,540.8'),
    'bramble': dict(sheet='beaver', box=(640, 236, 1085, 702), light=.9,
                    keep='750,505 765,521.7 748,542.5 715,548.8 685.8,567.5 665,600.8 648,646.7 646,667.5 656.7,696.7 1062,696.7 1061,671.7 1044,642.5 1012,605 996,586 990,562 973,550.8 906.7,588 848,555 856.7,505 806.7,496.7 781.7,488'),
    'onyx': dict(sheet='raven', box=(622, 246, 1072, 690), glass=[(786, 287, 30, 29)],
                 keep='833.6,273 874.5,265 914,274 944,296 966,331 979,368 979,394 974,420 966,438 957,457 980,478 997,510 1024,542 1038,578 1051,610 1057,630 1050,651 1042,668 938,672 847,672 756,672 690,664 651,650 647,625.8 665,586 676,563 681,536 698,516 714,499.5 727.5,472 737,436 750,414 768,396 780,355 833.6,371 838,335'),
    'ember': dict(sheet='dragon', box=(622, 232, 1128, 704), light=.7),
}


def line(a, s, ax):
    """a Gaussian along one side, the edges held"""
    r = max(1, int(3 * s + .5))
    k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2)
    k = (k / k.sum()).astype(np.float32)
    a = np.moveaxis(a, ax, 0)
    n = a.shape[0]
    p = np.concatenate([np.repeat(a[:1], r, 0), a, np.repeat(a[-1:], r, 0)], 0)
    o = np.zeros_like(a)
    for q, g in enumerate(k):
        o += g * p[q:q + n]
    return np.moveaxis(o, 0, ax)


def blur(a, s):
    return line(line(a.astype(np.float32), s, 0), s, 1)


def grow(m, n=1):
    for _ in range(n):
        p = np.pad(m, 1)
        m = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    return m


def reach(seed, ok):
    """all of `ok` that hangs together with `seed`"""
    was, m = -1, seed & ok
    while m.sum() != was:
        was = m.sum()
        for _ in range(12):
            m = grow(m) & ok
    return m


def whole_ear(im):
    """the bunny's far ear runs out under the caption of his sheet: its tip comes from the same ear of his full figure beside it"""
    H, W = im.shape[:2]
    out = im.copy()
    ys, xs = np.mgrid[150:300, 690:840].astype(np.float32)
    u, v = 201 + (xs - 762) / .95, 195 + (ys - 280) / .95
    x0, y0 = np.floor(u).astype(int), np.floor(v).astype(int)
    fx, fy = (u - x0)[..., None], (v - y0)[..., None]
    at = lambda x, y: im[np.clip(y, 0, H - 1), np.clip(x, 0, W - 1)]
    tip = (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy
    ground, own = im[215:225, 600:690].reshape(-1, 3).mean(0), tip[:20, :20].reshape(-1, 3).mean(0)
    # the two drawings' fur is matched where both ears are whole
    a, b = im[282:300, 690:840], tip[132:150]
    m = (a.sum(2) > 330) & (b.sum(2) > 330)
    gain, fur = a[m].mean(0) / b[m].mean(0), np.clip((tip.sum(2) - own.sum() - 12) / 60, 0, 1)[..., None]
    tip = np.where(fur > 0, tip * (1 + (gain - 1) * fur), tip) + (ground - own) * (1 - fur)
    t = np.clip((298 - ys) / 26, 0, 1)[..., None]
    t = t * t * (3 - 2 * t)
    out[150:300, 690:840] = out[150:300, 690:840] * (1 - t) + tip * t
    # the rest of the caption's band becomes ground
    cap = np.zeros((H, W), bool)
    cap[150:232, 600:1075] = True
    cap[150:232, 690:840] = False
    out[cap] = ground + np.random.default_rng(3).normal(0, 1.2, (H, W, 3))[cap]
    return np.clip(out, 0, 255).astype(np.uint8)


def cut(sheet, box, scale=1.7, keep='', hole='', seed=(), glass=(), light=0, skip=()):
    x0, y0, x1, y1 = box
    im = np.asarray(Image.open(REFS / f'{sheet}.png').convert('RGB'))
    if sheet == 'bunny':
        im = whole_ear(im.astype(np.float32))
    im = im.astype(np.float32)[y0:y1, x0:x1] / 255
    H, W = im.shape[:2]

    def outlines(v):
        m = Image.new('L', (W * 4, H * 4))
        if v:
            ImageDraw.Draw(m).polygon([((float(a) - x0) * 4, (float(b) - y0) * 4) for a, b in (q.split(',') for q in v.split())], fill=255)
        return np.asarray(m.resize((W, H), Image.BOX)).astype(np.float32) / 255

    keep = outlines(keep)
    R, G, B = im[..., 0], im[..., 1], im[..., 2]
    lum = .3 * R + .59 * G + .11 * B
    edge = np.zeros((H, W), bool)
    edge[0] = edge[:, 0] = edge[:, -1] = True
    for qx, qy in seed:
        edge[qy - y0 - 1:qy - y0 + 2, qx - x0 - 1:qx - x0 + 2] = True
    dark = (lum < .17) & (R > B * 1.25) & (G < .72 * R + .02)
    boxes = [np.s_[max(0, b - y0):max(0, d - y0), max(0, a - x0):max(0, c - x0)] for a, b, c, d in skip]
    for b in boxes:
        dark[b] = True
    first = reach(edge, dark)
    far = ~grow(~first, 5)
    far = far if far.sum() > 500 else first
    ground = blur(im * far[..., None], 26) / (blur(far.astype(np.float32), 26) + 1e-5)[..., None]
    d = np.sqrt((((im - ground) * np.array([1, 1.25, 1.1], np.float32)) ** 2).sum(2))
    up = np.sqrt((np.maximum(im - ground, 0) ** 2).sum(2))
    full = np.clip((d - .035) / .13, 0, 1)
    soft = np.clip((up - .045) / .15, 0, 1)   # hair shines brighter than the ground; its shade on the ground is no hair
    soft = np.maximum(soft * soft * (3 - 2 * soft), np.clip((d - .09) / .1, 0, 1) * (B > R * .8))
    for b in boxes:
        soft[b] = 0
    outside = reach(edge, np.maximum(soft, (full > .75) * 1.0) < .5)
    inner = ~grow(outside, 2)
    alpha = np.where(inner, 1, soft)
    alpha = np.where(grow(outside, 1) | ~inner, np.minimum(alpha, soft), alpha)
    # specks on the ground are not hair: only what hangs together with the figure stays
    middle = np.hypot(np.arange(W)[None] - W * .5, np.arange(H)[:, None] - H * .6) < W * .12
    alpha = alpha * grow(reach(inner & middle, alpha > .06), 1)
    # what is darker than the ground out there is the sheet's own sharpening
    halo = np.clip((lum + .012 - (.3 * ground[..., 0] + .59 * ground[..., 1] + .11 * ground[..., 2])) / .03, 0, 1)
    alpha = np.where(grow(outside, 3) & (B < R * .8), alpha * halo, alpha)
    alpha = np.maximum(blur(alpha * (1 - blur(outlines(hole), .8)), .5), keep)
    alpha[alpha < .02] = 0
    for gx, gy, rx, ry in glass:
        yy, xx = np.mgrid[0:H, 0:W]
        alpha = np.where(np.hypot((xx + x0 - gx) / rx, (yy + y0 - gy) / ry) < 1, np.minimum(alpha, .34 + .66 * np.clip((lum - .2) / .2, 0, 1)), alpha)
    col = np.clip(ground + (im - ground) / np.clip(alpha, .05, 1)[..., None], 0, 1)
    col = np.where((alpha[..., None] > .97) | (keep[..., None] > .5), im, col)
    # larger, and a little sharper for it
    pre = np.concatenate([col * alpha[..., None], alpha[..., None]], 2)
    w, h = round(W * scale), round(H * scale)
    big = np.clip(np.stack([np.asarray(Image.fromarray(pre[..., c]).resize((w, h), Image.LANCZOS)) for c in range(4)], 2), 0, 1)
    fine = big + .9 * (big - blur(big, 1.1 * scale / 2)) + .35 * (big - blur(big, 3 * scale / 2))
    fine[..., 3] = big[..., 3]
    fine = np.clip(fine, 0, 1)
    A = np.clip((fine[..., 3:4] - .16) / .84, 0, 1)
    rgb = np.clip(fine[..., :3] / np.maximum(A, .02), 0, 1) * (A > 0)
    # the colours run on under the edge, so that no dark shows there when the picture is drawn smaller
    have = blur(A[..., 0], 2)[..., None]
    bled = np.where(A > .98, rgb, np.where(have > .004, blur(rgb * A, 2) / np.maximum(have, 1e-4), rgb) * (1 - A) + rgb * A)
    for s in (6, 18, 60):
        v = blur(A[..., 0], s)[..., None]
        bled = np.where((A < .02) & (have < .004), blur(rgb * A, s) / np.maximum(v, 1e-4), bled)
        have = np.maximum(have, v)
    if light:   # what is left of the ground in the outermost hairs takes the colour of the fur behind them
        solid = np.where(blur(1 - (A[..., 0] > .985) * 1.0, 2.2)[..., None] < .02, 1.0, 0.0)
        near = blur(solid[..., 0], 7)[..., None]
        fur = blur(bled * solid, 7) / np.maximum(near, 1e-4)
        bled = bled + (np.maximum(bled, fur * .97) - bled) * np.clip(1 - near * 1.9, 0, 1) * (near > .004) * light
    return Image.fromarray((np.concatenate([np.clip(bled, 0, 1), A], 2) * 255 + .5).astype(np.uint8), 'RGBA')


if __name__ == '__main__':
    for name in sys.argv[1].split(',') if len(sys.argv) > 1 else FIGURES:
        im = cut(**FIGURES[name])
        if name != 'rooky':   # the coach's picture keeps its frame: his face is moved by its pixels
            im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 5 else 0).getbbox())
        f = OUT / ('rooky.webp' if name == 'rooky' else f'friend-{name}.webp')
        im.save(f, quality=86, method=6, exact=True, alpha_quality=90)
        print(f.name, im.size, f.stat().st_size // 1024, 'KB')
