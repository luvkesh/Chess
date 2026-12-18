"""Carved pieces (kings, queens, knights, figures) for the classic-2 sets (pharaoh, pagoda, ocean,
manhattan): the turned plinth lathed from the outline, the figure above it from Piece.figure()
(the free model's shape of the DETAIL picture warped onto the cut-out), each face then given
the material of the part the picture shows there (gold, enamel blue, red, black) by hue, not
by painting the picture's colours. Each set module calls carved(P, spans, paint) from MODELS."""
import cv2
import numpy as np

CLASSES = ('body', 'gold', 'blue', 'red', 'dark', 'green')


def plinth_top(P, lo=0.05, hi=0.36, win=0.02):
    """the height where the plinth ends: the sharpest narrowing of the outline between lo and
    hi (the plinth's top edge, where the figure standing on it begins)"""
    prof = P.trace(0.0, hi + win)
    hs = np.array([h for h, _ in prof])
    rs = np.array([r for _, r in prof])
    n = max(1, int(round(win / (hs[1] - hs[0]))))
    drop = rs[:-n] - rs[n:]                       # how much narrower win higher up
    ok = (hs[:-n] >= lo) & (hs[:-n] <= hi)
    i = int(np.argmax(np.where(ok, drop, -1)))
    j = i + int(np.argmax(-np.diff(rs[i:i + n + 1])))   # the steepest row inside that window
    return float(hs[j])


def labels(pic, blur=7.0):
    """the detail picture's parts by hue: an index into CLASSES per pixel, small specks merged
    into their neighbours (each class's share blurred, the biggest kept)"""
    L = pic.lab().astype(np.float32)
    l, a, b = L[..., 0] * 100 / 255, L[..., 1] - 128, L[..., 2] - 128
    c = np.hypot(a, b)
    hue = np.degrees(np.arctan2(b, a)) % 360
    cls = np.zeros(l.shape, np.int32)
    cls[(c > 40) & (hue > 45) & (hue < 95) & (l > 35)] = 1                  # gold
    cls[(c > 18) & (hue > 200) & (hue < 300)] = 2                           # enamel blue
    cls[(c > 40) & ((hue < 40) | (hue > 330))] = 3                         # red stones, red cloth
    cls[(l < 14) & (c < 20)] = 4                                            # black (hair, basalt)
    cls[(c > 18) & (hue > 120) & (hue < 200)] = 5                           # green (emerald, teal)
    share = np.stack([cv2.GaussianBlur((cls == k).astype(np.float32), (0, 0), blur) for k in range(len(CLASSES))])
    return np.argmax(share, 0)


def paint(P, ob, names):
    """each face of the figure the material of its picture part; names: class -> material
    (classes not named stay the figure's own)"""
    pic = P.pic
    lab = labels(pic)
    H, W = lab.shape
    idx = {}
    for poly in ob.data.polygons:
        p_ = poly.center
        yy = -abs(p_.y)                                          # the far side as the near
        cc = int(float(pic.col(p_.x, yy)) * pic.f)
        rr = int(float(pic.row(p_.z, yy)) * pic.f)
        if not (0 <= rr < H and 0 <= cc < W):
            continue
        m = names.get(CLASSES[lab[rr, cc]])
        if not m:
            continue
        if m not in idx:
            idx[m] = len(ob.data.materials)
            ob.data.materials.append(P.m(m))
        poly.material_index = idx[m]


def carved(P, spans, names=None, cut=None, smooth=10, depth=1.0, iters=None, hi=0.36, rod=None, seed=None, palette=None):
    """the plinth (spans as fractions of its own height: [(share, material)]) and the figure on it"""
    top = cut or plinth_top(P, hi=hi)
    print(f'    plinth top {top:.3f}', flush=True)
    P.lathe(P.fit(0.0, top, iters=12, tol=0.8), [(top * f, m) for f, m in spans[:-1]] + [(1.0, spans[-1][1])], name='drum')
    # a socle the figure stands in: fills any seam where the free model's feet stop short
    soc = [(h, r * 0.97) for h, r in P.fit(top - 0.01, top + 0.06, iters=8, tol=1.5)]
    P.lathe([(top - 0.01, 0.0)] + soc + [(top + 0.06, 0.0)], [(1.0, spans[-1][1] if P.side == 'w' else 'body')], name='socle')
    import os
    if P.tripo_path and os.path.exists(P.tripo_path):
        # TRELLIS's sculpt of the owner's picture (free, on our CPU), gold read from its own colours,
        # then the picture's enamel, red and black parts on top
        ob = P.tripo(cut=top - 0.015, turned=False, yaw=(float(os.environ['TYAW']) if 'TYAW' in os.environ else None), iters=int(os.environ.get('TI', 4)), soft=float(os.environ.get('TS', 30)))
        print('    gold share', round(P.vgild(ob, palette=palette, sat=float(os.environ.get('TSAT', 0.45 if P.side == 'w' else 0.3))), 3))
        paint(P, ob, {k: v for k, v in (names or {}).items() if k != 'gold'})
    else:
        ob = P.figure(cut=top - 0.015, smooth=smooth, depth=depth, iters=iters or 5, seed=seed)
        paint(P, ob, names or {'gold': 'gold'})
    if rod:
        rods(P, rod)
    return top



def rods(P, spans, mat='gold', side=1):
    """staffs, spears and sceptres the free model breaks up: for each (h0, h1) a straight round
    rod along the middle of the cut-out's outermost run on that side (+1 right, -1 left) of
    the rows between h0 and h1, as thick as that run (the heads, an ankh or a blade, stay
    the figure's)"""
    pic = P.pic
    m = pic.mask > 127
    px = pic.px()
    for sp in spans:
        h0, h1 = sp[:2]
        side = sp[2] if len(sp) > 2 else 1
        rows, mids, wids = [], [], []
        for h in np.linspace(h0, h1, 24):
            r = int(round(float(pic.row(h, 0.0))))
            if not 0 <= r < m.shape[0]:
                continue
            xs = np.nonzero(m[r])[0]
            if not len(xs):
                continue
            runs = np.split(xs, np.nonzero(np.diff(xs) > 1)[0] + 1)
            if len(runs) < 2:
                continue                                          # the rod in front of the body here
            run = runs[-1] if side > 0 else runs[0]
            rows.append(r)
            mids.append(run.mean())
            wids.append(len(run))
        rows, mids, wids = map(np.array, (rows, mids, wids))
        thin = wids <= np.percentile(wids, 50) * 1.3
        if thin.sum() < 3:
            print(f'    rod {h0:.2f}-{h1:.2f}: not seen apart from the body', flush=True)
            continue             # rows where the run is the rod alone
        a, b = np.polyfit(rows[thin], mids[thin], 1)
        rad = max(0.5 * np.percentile(wids[thin], 25) / px, 0.005)
        pts = []
        for h in (h0, h1):
            r = float(pic.row(h, 0.0))
            x, hh = pic.at(r, a * r + b, 0.0)
            pts.append((float(x), 0.0, float(hh)))
        P.tube(pts, mat, rad, sides=12)
        print(f'    rod {h0:.2f}-{h1:.2f} r {rad:.4f}', flush=True)
