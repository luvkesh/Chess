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


def fig_palette(P, names):
    """P.paint's palette for this piece, read off its own picture: each hue class the picture
    shows (labels) that names maps to a material gives up to five BGR samples (k-means of its
    pixels); class 'body' is the side's stone ('body' on white, 'black' on black)"""
    lab = labels(P.pic)
    img = P.pic.dcrop
    m = P.pic.dmask > 0
    pal = {}
    for k, c in enumerate(CLASSES):
        mat = ('body' if P.side == 'w' else 'black') if c == 'body' else names.get(c)
        if not mat:
            continue
        px = img[m & (lab == k)].astype(np.float32)
        if len(px) < 40:
            continue
        n = min(5, max(1, len(px) // 200))
        _, _, cen = cv2.kmeans(px, n, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0), 2, cv2.KMEANS_PP_CENTERS)
        pal.setdefault(mat, []).extend(tuple(int(v) for v in q) for q in cen)
    return pal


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


def carved(P, spans, names=None, cut=None, smooth=10, depth=1.0, iters=None, hi=0.36, rod=None, seed=None, palette=None, lineup=False, yaw=None):
    """the plinth (spans as fractions of its own height: [(share, material)]) and the figure on it"""
    top = cut or plinth_top(P, hi=hi)
    print(f'    plinth top {top:.3f}', flush=True)
    P.lathe(P.fit(0.0, top, iters=12, tol=0.8), [(top * f, m) for f, m in spans[:-1]] + [(1.0, spans[-1][1])], name='drum')
    # a socle the figure stands in: fills any seam where the free model's feet stop short
    soc = [(h, r * 0.97) for h, r in P.fit(top - 0.01, top + 0.06, iters=8, tol=1.5)]
    P.lathe([(top - 0.01, 0.0)] + soc + [(top + 0.06, 0.0)], [(1.0, spans[-1][1] if P.side == 'w' else 'body')], name='socle')
    import os
    if P.tripo_path and lineup:                       # this piece sculpts better from the lineup picture
        P.tripo_path = P.tripo_path.replace('-hero/', '/')
    if P.tripo_path and os.path.exists(P.tripo_path):
        # TRELLIS's sculpt of the owner's picture (free, on our CPU), gold read from its own colours,
        # then the picture's enamel, red and black parts on top
        ob = P.tripo(cut=top - 0.015, turned=False, yaw=(float(os.environ['TYAW']) if 'TYAW' in os.environ else yaw), iters=int(os.environ.get('TI', 4)), soft=float(os.environ.get('TS', 30)))
        mode = os.environ.get('TPAINT', 'kit')
        if int(os.environ.get('TW', 3)):
            if mode == 'kit':
                print('    warp IoU', round(P.warp_outline(ob, iters=int(os.environ.get('TW', 3)), hmin=top + 0.01), 3), flush=True)
            else:
                warp_outline(P, ob, iters=int(os.environ.get('TW', 3)), hmin=top + 0.01)
        if mode == 'kit':
            pal = fig_palette(P, names or {'gold': 'gold'})
            print('    paint', {k: round(v, 2) for k, v in P.paint(ob, pal).items()}, flush=True)
        elif mode == '3d':
            paint3d(P, ob, names or {}, radius=float(os.environ.get('TRAD', 0.018)))
        else:
            print('    gold share', round(P.vgild(ob, palette=palette, sat=0.45 if P.side == 'w' else 0.3), 3))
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


def warp_outline(P, ob, iters=5, hmin=None):
    """move a sculpt's outline onto the cut-out's, as Piece.figure() does for the free model's
    volume: each pass finds the model's outline as the picture's camera sees it, moves each
    outline pixel to the picture's outline, spreads those moves smoothly over the canvas and
    moves every vertex by the move where it is seen (across the picture and up, depth kept).
    hmin: vertices below this height stay (the plinth seam)."""
    import os
    from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
    pic = P.pic
    me = ob.data
    n = len(me.vertices)
    co = np.empty(n * 3, np.float64)
    me.vertices.foreach_get('co', co)
    X = co.reshape(n, 3) @ np.array(ob.matrix_world)[:3, :3].T + np.array(ob.matrix_world)[:3, 3]
    tris = np.array([p.vertices[:3] for p in me.polygons if len(p.vertices) >= 3], np.int64)
    f = pic.f
    Hc, Wc = pic.mask.shape[0] * f, pic.mask.shape[1] * f
    target = cv2.resize(pic.mask, (Wc, Hc), interpolation=cv2.INTER_LINEAR) > 127
    sd = distance_transform_edt(~target) - distance_transform_edt(target)
    gy, gx = np.gradient(gaussian_filter(sd, 1.0))
    # how freely each vertex follows: nothing at the plinth seam, fully 0.08 higher up
    free = np.clip((X[:, 2] - hmin) / 0.08, 0, 1) if hmin is not None else np.ones(n)
    for it in range(iters):
        c = pic.col(X[:, 0], X[:, 1]) * f
        r = pic.row(X[:, 2], X[:, 1]) * f
        T = np.stack([c, r], 1)[tris]
        img = np.zeros((Hc, Wc), np.uint8)
        pts = np.concatenate([T.reshape(-1, 2), T.mean(1)])
        ci = np.clip(np.round(pts[:, 0]).astype(np.int64), 0, Wc - 1)
        ri = np.clip(np.round(pts[:, 1]).astype(np.int64), 0, Hc - 1)
        img[ri, ci] = 1
        S = cv2.morphologyEx(img, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) > 0
        edge = S & ~cv2.erode(S.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
        ey, ex = np.nonzero(edge)
        d = sd[ey, ex]
        g = np.stack([gx[ey, ex], gy[ey, ex]], 1)
        g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-6)
        mv = -d[:, None] * g
        sig = float(os.environ.get('TSIG', 8)) * f            # wide: the sculpt bends, never tears
        acc = np.zeros((3, Hc, Wc))
        np.add.at(acc[0], (ey, ex), mv[:, 0])
        np.add.at(acc[1], (ey, ex), mv[:, 1])
        np.add.at(acc[2], (ey, ex), 1.0)
        acc = np.stack([gaussian_filter(a, sig) for a in acc])
        fx = acc[0] / np.maximum(acc[2], 1e-9)
        fy = acc[1] / np.maximum(acc[2], 1e-9)
        w = np.clip(acc[2] / (acc[2].max() * 0.02 + 1e-12), 0, 1)
        fx, fy = fx * w * 0.7, fy * w * 0.7
        dc = map_coordinates(fx, [r, c], order=1, mode='nearest')
        dr = map_coordinates(fy, [r, c], order=1, mode='nearest')
        nx, nh = pic.at((r + dr) / f, (c + dc) / f, X[:, 1])
        nx = X[:, 0] + (nx - X[:, 0]) * free
        nh = X[:, 2] + (nh - X[:, 2]) * free
        X = np.stack([nx, X[:, 1], nh], 1)
        iou = (S & target).sum() / max((S | target).sum(), 1)
        print(f'    outline warp {it + 1}: IoU {iou:.3f}', flush=True)
    M = np.linalg.inv(np.array(ob.matrix_world))
    L = X @ M[:3, :3].T + M[:3, 3]
    me.vertices.foreach_set('co', L.ravel())
    me.update()


def paint3d(P, ob, names, radius=0.012, gold_sat=0.35):
    """each face of a TRELLIS sculpt the set's material for the colour TRELLIS gave it (gold,
    enamel blue, red, black, else the body's stone), then every face takes the commonest class
    within `radius` of it, so parts read as clean areas instead of speckle"""
    import colorsys
    from scipy.spatial import cKDTree
    me = ob.data
    ca = me.color_attributes.active_color or (me.color_attributes[0] if len(me.color_attributes) else None)
    nf = len(me.polygons)
    if ca is None or not nf:
        return
    n = len(ca.data)
    col = np.empty(n * 4, np.float32)
    ca.data.foreach_get('color_srgb', col)
    col = col.reshape(n, 4)[:, :3]
    li = np.empty(len(me.loops), np.int64)
    me.loops.foreach_get('vertex_index', li)
    if ca.domain == 'POINT':
        col = col[li]
    ls = np.empty(nf, np.int64)
    me.polygons.foreach_get('loop_start', ls)
    lt = np.empty(nf, np.int64)
    me.polygons.foreach_get('loop_total', lt)
    fc = np.add.reduceat(col, ls) / lt[:, None]
    ctr = np.empty(nf * 3, np.float64)
    me.polygons.foreach_get('center', ctr)
    ctr = ctr.reshape(nf, 3)
    mx, mn = fc.max(1), fc.min(1)
    v = mx
    s = (mx - mn) / np.maximum(mx, 1e-6)
    hsv = np.array([colorsys.rgb_to_hsv(*c)[0] for c in fc]) * 360
    s_med = np.median(s)
    cls = np.zeros(nf, np.int32)                                   # body
    cls[(hsv > 22) & (hsv < 66) & (s > max(gold_sat, s_med + 0.1)) & (v > (0.3 if P.side == 'w' else 0.18))] = 1      # gold
    cls[(hsv > 190) & (hsv < 290) & (s > 0.12)] = 2                 # enamel blue
    cls[((hsv < 15) | (hsv > 335)) & (s > 0.3) & (v > 0.25)] = 3  # red
    cls[(v < 0.12)] = 4                                            # black
    # gold the picture shows where the sculpt's colour is too dark or pale to tell (the near
    # side as seen, the far side as its mirror)
    lab = labels(P.pic)
    H, W = lab.shape
    yy = -np.abs(ctr[:, 1])
    cc = (np.asarray(P.pic.col(ctr[:, 0], yy)) * P.pic.f).astype(np.int64)
    rr = (np.asarray(P.pic.row(ctr[:, 2], yy)) * P.pic.f).astype(np.int64)
    ok = (cc >= 0) & (cc < W) & (rr >= 0) & (rr < H)
    pg = np.zeros(nf, bool)
    pg[ok] = lab[rr[ok], cc[ok]] == 1
    cls[pg & (cls != 3)] = 1
    # each class's share smoothed over space (a coarse voxel grid, blurred by `radius`), the
    # largest share kept per face
    from scipy.ndimage import gaussian_filter
    vox = radius / 2.5
    lo = ctr.min(0) - 3 * radius
    ijk = ((ctr - lo) / vox).astype(np.int64)
    dims = ijk.max(0) + int(6 * radius / vox) + 2
    best = np.full(nf, -1.0)
    out = np.zeros(nf, np.int32)
    for c_ in range(len(CLASSES)):
        sel = cls == c_
        if not sel.any():
            continue
        g = np.zeros(dims, np.float32)
        np.add.at(g, tuple(ijk[sel].T), 1.0)
        g = gaussian_filter(g, 2.5)
        share = g[tuple(ijk.T)]
        upd = share > best
        best[upd] = share[upd]
        out[upd] = c_
    mats = {0: 'body' if P.side == 'w' else 'black', 1: 'gold', 2: names.get('blue'), 3: names.get('red'), 4: names.get('dark') if P.side == 'w' else 'black'}
    idx = {}
    mi = np.zeros(nf, np.int64)
    for c_, m in mats.items():
        if not m:
            continue
        if m not in idx:
            idx[m] = len(me.materials)
            me.materials.append(P.m(m))
        mi[out == c_] = idx[m]
    me.polygons.foreach_set('material_index', mi)
    print(f'    paint3d: gold {np.mean(out == 1):.2f} blue {np.mean(out == 2):.2f} red {np.mean(out == 3):.2f} black {np.mean(out == 4):.2f}', flush=True)
