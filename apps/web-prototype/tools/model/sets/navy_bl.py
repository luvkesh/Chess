"""Royal Navy modelled in Blender (bl.py) to the owner's lineup picture (1d2e35ab): ivory marble and
navy lacquer, polished gold, rubies on the light army and sapphires on the dark. The cut-outs in
pics/navy-ref are cut from that picture itself (not redrawn).
  /opt/bv/bin/python tools/model/bl.py navy_bl OUT.jpg q w"""
import math

import cv2
import numpy as np

import bl
import g1paint

PICS = 'tools/model/pics/navy-ref'
TRIPO = '/mnt/project-files/set-remodel/trellis/navy'   # TRELLIS's knights (README section 8)
DETAIL = 'tools/model/pics/navy'       # the hero pictures drawn from the lineup: sharper, for details
TILT = {'w': 4.0, 'b': 4.0, 'wp': 0.0, 'bp': 0.0}     # the pawns: the lineup has none; their hero pictures are level
HEIGHTS = {'k': 1.580, 'q': 1.304, 'b': 1.232, 'n': 1.232, 'r': 1.088, 'p': 0.772}   # game units (sets/navy.py)
# the lineup was shot from close and low: a camera about 3.1 piece heights away with its eye at 0.29
# of a piece's height (a regular crown then shows its front point highest and its side points
# lowest, as the picture does, and the front of each foot dips below its sides)
EYE = {'w': (6.0, 0.15), 'b': (6.0, 0.15), 'wp': None, 'bp': None}

_IVORY = bl.mat((196, 214, 236), 0.12, coat=0.7,
                veins={'colour': (100, 140, 190), 'scale': 0.25, 'width': 0.012, 'amount': 0.5, 'warp': 0.35})
_NAVY = bl.mat((60, 32, 20), 0.15, coat=0.8,
               veins={'colour': (150, 100, 66), 'scale': 0.25, 'width': 0.009, 'amount': 0.3, 'warp': 0.35})
_GOLD = bl.mat((120, 195, 245), 0.18, 1.0)
_VOID = bl.mat((14, 11, 10), 0.7, wear=0.0)      # the dark seen through an open slit
MATS = {'w': {'body': _IVORY, 'gold': _GOLD, 'gem': bl.gem((30, 16, 185)), 'enamel': bl.mat((20, 14, 120), 0.2, coat=0.8),
              'void': _VOID, 'pearl': bl.mat((212, 226, 234), 0.22, coat=0.9)},
        'b': {'body': _NAVY, 'gold': _GOLD, 'gem': bl.gem((240, 125, 40)), 'enamel': bl.mat((120, 50, 20), 0.2, coat=0.8),
              'void': _VOID, 'pearl': bl.mat((72, 40, 22), 0.12, coat=0.9)}}
# how the picture's colours show (BGR samples per class), for tracing its lines
PALETTE = {'w': {'gold': [(40, 150, 225), (25, 105, 190), (90, 200, 245), (30, 80, 140), (0, 28, 108), (5, 60, 140), (18, 98, 183)],
                 'body': [(200, 212, 226), (170, 190, 215), (225, 232, 240)],
                 'gem': [(35, 30, 170), (60, 50, 200), (30, 20, 140)], 'dark': [(20, 25, 35)]},
           'b': {'gold': [(40, 150, 225), (25, 105, 190), (90, 200, 245), (30, 80, 140)],
                 'body': [(70, 45, 30), (110, 80, 60), (40, 28, 22)],
                 'gem': [(220, 120, 40), (255, 200, 120)], 'dark': [(15, 15, 18)]}}



# The dark army's pictures are drawn to their own proportions: the same bands at other heights.
# Per piece, (light, dark) heights of each band edge, read off the two cut-outs' rulers; the
# models are written to the light army's heights and pass them through this warp.
BANDS = {'k': [(0.05, 0.05), (0.175, 0.19), (0.205, 0.215), (0.60, 0.62), (0.645, 0.66), (0.70, 0.715), (0.845, 0.855),
               (0.875, 0.89)],
         'q': [(0.06, 0.05), (0.20, 0.21), (0.235, 0.24), (0.62, 0.66), (0.655, 0.69), (0.71, 0.73), (0.85, 0.872)],
         'r': [(0.06, 0.05), (0.235, 0.23), (0.285, 0.27), (0.69, 0.76), (0.75, 0.80), (0.86, 0.90)]}


def _warp(P):
    """heights of the light army's bands -> this side's (the identity on the light side)"""
    if P.side == 'w' or P.t not in BANDS:
        return lambda h: h
    a = [0.0] + [w for w, _ in BANDS[P.t]] + [1.0]
    b = [0.0] + [d for _, d in BANDS[P.t]] + [1.0]
    return lambda h: float(np.interp(h, a, b))


def queen(P):
    W = _warp(P)                                    # the dark army's own band heights
    fr = lambda h: P.pic.front(W(h))                # band edges read at the front of the ruler -> true heights
    # foot (two gold rings), marble bell, gold waist bead
    base = bl.groove(bl.groove(P.fit(0.0, fr(0.238)), fr(0.034), 0.006, 0.005), fr(0.058), 0.004, 0.004)
    P.lathe(base, [(fr(0.06), 'gold'), (fr(0.203), 'body'), (1.0, 'gold')])
    # the column: eight convex marble leaves, gold-edged seams every 45 degrees (one to the front)
    # running together up the waist and opening into a V at its foot and at the neck
    column = [(h, r - 0.003) for h, r in P.fit(fr(0.236), fr(0.624))]   # the seams stand out of it
    P.lathe(column, [(1.0, 'body')], name='column', scallop=(8, 0.05, 0.0))
    lo, hi = fr(0.45), fr(0.585)

    def gap(h):
        return 0.016 + 0.44 * max(0.0, (lo - h) / 0.2) + 0.3 * max(0.0, (h - hi) / 0.04)
    for k in range(8):
        for sgn in (-1, 1):
            P.meridian(lambda h, k=k, sgn=sgn: k * math.pi / 4 + sgn * gap(h), fr(0.238), fr(0.622), 'gold', 0.0048,
                       body='column', proud=0.5)
    # the neck's gold bead, the crown's band (gold rims, marble between, set with rubies)
    P.lathe(P.fit(fr(0.618), fr(0.66)), [(1.0, 'gold')], name='neck')
    P.lathe(P.fit(fr(0.655), fr(0.708)), [(fr(0.667), 'gold'), (fr(0.695), 'body'), (1.0, 'gold')], name='band')
    # the crown: a marble wall whose top is eight points, each a ruby rhombus in a gold frame,
    # leaning out and curling at the tips; a ruby dome inside; the finial (gold, a ruby ball, a gold drop)
    r0 = P.pic.width(W(0.705)) * 0.92

    bottom, valley, peak, rise = W(0.692), W(0.797), W(0.85), 0.15
    dep = rise * 0.072

    def wall(h):
        # the side points stand on the outline: the picture's width, less what their rubies stand out
        v = (h - valley) / ((peak - valley) * 0.82) if h > valley else (valley - h) / ((valley - bottom) * 0.82)
        return P.pic.width(h) - 0.002 - dep * min(max((1 - v) / 0.55, 0.0), 1.0)
    P.crown_wall(fr(0.703), valley, peak, r0, 0.255, 8, 'body', gem='gem', radius=wall, gem_rise=rise, bottom=bottom)
    dome = [(W(h), r) for h, r in [(0.70, r0 - 0.02), (0.76, r0 - 0.025), (0.82, 0.11), (0.855, 0.075), (0.875, 0.035), (0.882, 0.0)]]
    P.lathe(dome, [(1.0, 'enamel')], name='dome')
    fin = [(W(0.875), 0.0), (W(0.875), 0.025)] + P.fit(W(0.884), 1.0, core=True)
    P.lathe(fin, [(W(0.894), 'gold'), (W(0.94), 'gem'), (1.0, 'gold')], name='finial')
    # stones: the big rhombus on the bell, small ones in the column's V's, round ones round the band
    for phi in (0.0, math.pi):
        P.gem(P.seen(W(0.145)), phi, 0.031, 0.052, 'gem', bezel='gold', upright=0.85, rise=0.5, rim=0.42, out=0.008)
        P.gem(fr(0.262), phi, 0.012, 0.019, 'gem', bezel='gold', body='column', out=0.004)
        P.gem(fr(0.6), phi, 0.01, 0.017, 'gem', bezel='gold', body='column', out=0.004)
        P.gem(P.seen(W(0.68), body='band'), phi, 0.011, 0.016, 'gem', bezel='gold', body='band')
    for k in range(12):
        if k % 6:
            P.gem(P.seen(W(0.68), body='band'), k * math.pi / 6, 0.007, 0.007, 'gem', cut='round', body='band', bezel='gold',
                  rim=0.4)
    # the gold scrolls round the bell
    box = (W(0.06), W(0.12), -0.3, 0.3)
    scroll = P.pic.emblem(box, smooth=0.6)
    P.wire(P.lines(None, None, box, min_px=5, mask=scroll, exclude=[(W(0.07), W(0.21), -0.06, 0.06)]),
           'gold', 0.006)


def _fleur(shape, box):
    """a fleur-de-lis drawn clean (0/1 mask of `shape`) in box (x0, y0, x1, y1, pixels): the tall
    middle petal, the side petals curling out and down into hooks, the band, the tail and its two
    small feet. The picture's own is too small and too polished to trace cleanly; its box places
    and sizes this one."""
    x0, y0, x1, y1 = box
    W, H = x1 - x0, y1 - y0
    k = 8                                                   # drawn finer, then shrunk (smooth edges)
    m = np.zeros((shape[0] * k // k, shape[1]), np.uint8)
    big = np.zeros((int((y1 - y0 + 4) * k), int((x1 - x0 + 4) * k)), np.uint8)

    def P_(x, y):                                          # design units (x -.5...5, y 0..1.2, up) -> big pixels
        return int(round(((x + 0.5) * W + 2) * k)), int(round(((1.2 - y) / 1.2 * H + 2) * k))

    def stroke(pts, r0, r1):
        pts = np.array(pts, float)
        t = np.linspace(0, 1, 60)
        n = len(pts) - 1
        from math import comb
        cur = sum(comb(n, i) * (1 - t)[:, None] ** (n - i) * t[:, None] ** i * pts[i] for i in range(n + 1))
        for (x, y), tt in zip(cur, t):
            cv2.circle(big, P_(x, y), max(1, int(round((r0 + (r1 - r0) * tt) * W * k))), 1, -1)
    # middle petal: a pointed teardrop
    ys = np.linspace(0.44, 1.2, 40)
    u = (ys - 0.44) / 0.76
    w = 0.175 * np.sin(np.pi * u ** 0.68) ** 0.8 + 0.06 * (1 - u) ** 2
    poly = [P_(x, y) for x, y in zip(w, ys)] + [P_(-x, y) for x, y in zip(w[::-1], ys[::-1])]
    cv2.fillPoly(big, [np.array(poly, np.int32)], 1)
    for sg in (-1, 1):
        stroke([(sg * 0.08, 0.5), (sg * 0.2, 0.84), (sg * 0.46, 0.86), (sg * 0.5, 0.63), (sg * 0.41, 0.54)], 0.1, 0.04)
        stroke([(sg * 0.06, 0.37), (sg * 0.14, 0.2), (sg * 0.3, 0.2), (sg * 0.3, 0.3)], 0.065, 0.03)
    cv2.rectangle(big, P_(-0.21, 0.465), P_(0.21, 0.37), 1, -1)
    cv2.fillPoly(big, [np.array([P_(-0.075, 0.4), P_(0.075, 0.4), P_(0.0, 0.06)], np.int32)], 1)
    small = cv2.resize(big.astype(np.float32), (big.shape[1] // k, big.shape[0] // k), interpolation=cv2.INTER_AREA) > 0.5
    out = np.zeros(shape, np.uint8)
    ox, oy = int(x0) - 2, int(y0) - 2
    hh, ww = small.shape
    a0, b0 = max(oy, 0), max(ox, 0)
    out[a0:oy + hh, b0:ox + ww] = small[a0 - oy:min(hh, shape[0] - oy), b0 - ox:min(ww, shape[1] - ox)]
    return out


def rook(P):
    W = _warp(P)                                    # the dark army's own band heights
    fr = lambda h: P.pic.front(W(h))                # band edges read at the front of the ruler -> true heights
    gold = P.pic.salient(margin=16)                 # the picture's raised gold, read against the marble round it
    # foot (two gold rings, a groove between), marble bell, gold waist bead and the tower's foot ring
    base = bl.groove(bl.groove(P.fit(0.0, fr(0.30)), fr(0.032), 0.006, 0.005), fr(0.063), 0.004, 0.004)
    P.lathe(base, [(fr(0.065), 'gold'), (fr(0.235), 'body'), (fr(0.276), 'gold'), (fr(0.285), 'body'), (1.0, 'gold')])
    # the tower: six flat faces, one to the front (turned 4 degrees as the picture's is), gold
    # pilasters up its corners
    turn = math.radians(4.0)
    P.lathe(P.fit(fr(0.298), fr(0.702)), [(1.0, 'body')], name='tower', sides=6, phase=math.pi / 6 + turn)
    for k in range(6):
        P.meridian(math.pi / 6 + turn + k * math.pi / 3, fr(0.296), fr(0.70), 'gold', 0.0075, body='tower')
    # the head: gold rings, a marble neck, the flared marble band, the gold ring under the battlements
    P.lathe(P.fit(fr(0.70), W(0.862)), [(fr(0.716), 'gold'), (fr(0.732), 'body'), (fr(0.753), 'gold'), (fr(0.835), 'body'),
                                     (1.0, 'gold')], name='head')
    # battlements: eight flat-faced merlons, each stepped down at its sides before the notch, a cup
    # inside. (The picture turns them some 8 degrees, but its notches show the room behind, which
    # only straight ones do: kept straight.)
    w = max(P.pic.width(np.linspace(W(0.88), 0.99, 12)))
    Rc = w / math.cos(math.radians(22.5))
    crenel = [(W(0.858), Rc - 0.01), (W(0.866), Rc), (1.0, Rc), (1.0, Rc - 0.045), (W(0.955), Rc - 0.045), (W(0.955), 0.0)]
    P.lathe(crenel, [(1.0, 'body')], name='crenel', sides=8, phase=math.radians(-22.5))
    gaps = [math.radians(22.5 + 45 * k) for k in range(8)]
    P.notches('crenel', W(0.967), gaps, 2 * Rc * math.sin(math.radians(8.2)), inner=Rc - 0.045)
    P.notches('crenel', W(0.925), gaps, 2 * Rc * math.sin(math.radians(4.0)), inner=Rc - 0.045)
    # the front face (and the back): a gold frame up both edges, the shield's chevron below the
    # fleur-de-lis (raised, its own outline from the picture), the side faces' small lilies
    def face(h):
        b = P.bodies['tower']
        return bl.radius(b['prof'], h) * math.cos(math.pi / 6)            # the faces' distance from the axis
    for back in (0.0, math.pi):
        c = turn + back
        for sgn in (-1, 1):
            P.meridian(lambda h, sgn=sgn, c=c: c + sgn * math.atan((face(h) * math.tan(math.pi / 6) - 0.016) / face(h)),
                       fr(0.300), fr(0.698), 'gold', 0.0042, body='tower')
        hv, hp = P.seen(W(0.442), body='tower'), P.seen(W(0.352), body='tower')
        pts = []
        for u, h in [(-1, hv), (0, hp), (1, hv)]:
            a = face(h)
            phi = c + math.atan(u * (a * math.tan(math.pi / 6) - 0.016) / a)
            Pn, N, _, _ = P.frame(h, phi, 'tower')
            pts.append(Pn + N * 0.0015)
        P.tube([pts[0].lerp(pts[1], t) for t in np.linspace(0, 1, 12)] + [pts[1].lerp(pts[2], t) for t in np.linspace(0, 1, 12)][1:],
               'gold', 0.0042)
    lbox = (W(0.43), W(0.68), -0.075, 0.09)
    seen = P.pic.emblem(lbox, mirror=True)
    n, lab, st, _ = cv2.connectedComponentsWithStats(seen)
    ys, xs = np.nonzero(lab == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])))
    lily = _fleur(seen.shape, (xs.min(), ys.min(), xs.max(), ys.max()))
    P.relief(None, None, lbox, 'gold', depth=0.008, onto='tower', mask=lily, repeat=2, min_px=6,
             close=0, holes=0)
    sbox = (W(0.33), W(0.695), 0.155, 0.215)
    side = P.pic.emblem(sbox)
    P.relief(None, None, sbox, 'gold', depth=0.005, onto='tower', mask=side, mirror=True,
             repeat=2, min_px=6, close=0)
    # the side faces' own frames: gold up both edges of every other face too
    for k in (1, 2, 4, 5):
        c = turn + k * math.pi / 3
        for sgn in (-1, 1):
            P.meridian(lambda h, sgn=sgn, c=c: c + sgn * math.atan((face(h) * math.tan(math.pi / 6) - 0.016) / face(h)),
                       fr(0.300), fr(0.698), 'gold', 0.0038, body='tower')
    # stones: the big rhombus on the bell, a small one at the tower's foot, gold studs round the band
    for phi in (0.0, math.pi):
        P.gem(P.seen(W(0.172)), phi, 0.033, 0.054, 'gem', bezel='gold', upright=0.85, rise=0.5, rim=0.42, out=0.008)
        P.gem(P.seen(W(0.305), body='tower'), phi + turn, 0.012, 0.02, 'gem', bezel='gold', body='tower', rise=0.5)
    for k in range(8):
        P.gem(P.seen(W(0.792), body='head'), k * math.pi / 4, 0.009, 0.015, 'gold', bezel=None, body='head')
    # the gold scrolls round the bell
    box = (W(0.072), W(0.135), -0.33, 0.33)
    scroll = P.pic.emblem(box, smooth=0.6)
    P.wire(P.lines(None, None, box, min_px=5, mask=scroll, exclude=[(W(0.08), W(0.25), -0.06, 0.06)]),
           'gold', 0.0062)


def _gold(pic, c_min=52.0, min_area=0.0004):
    """the picture's gold on a figure: strongly coloured gold-hued pixels (the mane's gilded
    strands, the collar) in pieces big enough to be a part (min_area of the picture), specks
    and the warm shading of the ivory left out"""
    L = pic.lab()
    a, b = L[..., 1] - 128.0, L[..., 2] - 128.0
    hue = np.degrees(np.arctan2(b, a))
    m = ((np.hypot(a, b) > c_min) & (hue > 40) & (hue < 85) & (pic.dmask > 0)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    keep = np.zeros(n, bool)
    keep[1:] = st[1:, cv2.CC_STAT_AREA] >= min_area * m.size
    return keep[lab].astype(np.uint8)


def _gold_dark(pic, l_min=38.0, c_min=22.0, min_area=0.0004):
    """the gold on the dark army's figures: on navy the gold is less saturated (its highlights
    pale, its shade brown), so it is told by being light and warm at all"""
    L = pic.lab()
    a, b = L[..., 1] - 128.0, L[..., 2] - 128.0
    hue = np.degrees(np.arctan2(b, a))
    m = ((L[..., 0] * 100 / 255 > l_min) & (np.hypot(a, b) > c_min) & (hue > 35) & (hue < 100) & (pic.dmask > 0)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    keep = np.zeros(n, bool)
    keep[1:] = st[1:, cv2.CC_STAT_AREA] >= min_area * m.size
    return keep[lab].astype(np.uint8)


def knight(P):
    fr = P.pic.front
    # the turned foot: gold plinth (two rings), marble bell, marble neck, the big gold ring
    base = bl.groove(P.fit(0.0, fr(0.272)), fr(0.026), 0.006, 0.004)
    P.lathe(base, [(fr(0.057), 'gold'), (fr(0.212), 'body'), (fr(0.262), 'gold'), (1.0, 'body')])
    # the horse: TRELLIS's model fitted to the cut-out, the hero picture painted on (gold as metal)
    ob = P.tripo(cut=0.25, turned=False, iters=2, soft=30)
    g1paint.paint(P, ob, g1paint.gold_mask(P.pic, 35.0) if P.side == 'w' else _gold_dark(P.pic), P.mats['body'], P.mats['gold'])
    # the bell's fleur-de-lis and scrolls
    box = (0.07, 0.19, -0.09, 0.09)
    P.relief(None, None, box, 'gold', depth=0.007, mask=P.pic.emblem(box, mirror=True), repeat=2, min_px=6, close=0)
    scroll = P.pic.emblem((0.07, 0.2, -0.33, 0.33), smooth=0.6)
    P.wire(P.lines(None, None, (0.07, 0.2, -0.33, 0.33), min_px=5, mask=scroll, exclude=[(0.07, 0.2, -0.09, 0.09)]),
           'gold', 0.006)


def king(P):
    W = _warp(P)                                    # the dark army's own band heights
    fr = lambda h: P.pic.front(W(h))
    # foot (two gold rings, a groove between), marble bell, the broad gold waist ring
    base = bl.groove(bl.groove(P.fit(0.0, fr(0.212)), fr(0.024), 0.006, 0.005), fr(0.046), 0.004, 0.004)
    P.lathe(base, [(fr(0.05), 'gold'), (fr(0.172), 'body'), (1.0, 'gold')])
    # the column: eight convex marble leaves with gold-edged seams, as the queen's
    column = [(h, r - 0.003) for h, r in P.fit(fr(0.206), fr(0.604))]
    P.lathe(column, [(1.0, 'body')], name='column', scallop=(8, 0.05, 0.0))
    lo, hi = fr(0.40), fr(0.53)

    def gap(h):
        # each seam opens into two below lo (curving out to meet its neighbours' at the foot: pointed
        # leaves) and into a V above hi
        return 0.016 + 0.37 * max(0.0, (lo - h) / (lo - fr(0.208))) ** 0.6 + 0.32 * max(0.0, (h - hi) / 0.07)
    for k in range(8):
        for sgn in (-1, 1):
            P.meridian(lambda h, k=k, sgn=sgn: k * math.pi / 4 + sgn * gap(h), fr(0.208), fr(0.602), 'gold', 0.0062,
                       body='column', proud=0.5)
    # the neck's broad gold ring, the crown's gold band
    P.lathe(P.fit(fr(0.598), fr(0.648)), [(1.0, 'gold')], name='neck')
    P.lathe(P.fit(fr(0.644), fr(0.703)), [(1.0, 'gold')], name='band')
    # the crown: eight ruby rhombi in gold frames standing on a marble dome
    bottom, valley, peak, rise = fr(0.712), fr(0.775), fr(0.845), 0.15   # read on the front point
    dep = rise * 0.072
    r0 = P.pic.width(W(0.71)) * 0.9

    def wall(h):
        v = (h - valley) / ((peak - valley) * 0.82) if h > valley else (valley - h) / ((valley - bottom) * 0.82)
        return P.pic.width(h) - 0.002 - dep * min(max((1 - v) / 0.55, 0.0), 1.0)
    P.crown_wall(fr(0.70), valley, peak, r0, 0.26, 8, 'body', gem='gem', radius=wall, gem_rise=rise, bottom=bottom,
                 frame_r=0.0065, rim_r=0.006, gem_share=0.76)
    dome = [(W(h), r) for h, r in [(0.70, r0 - 0.02), (0.75, r0 - 0.03), (0.795, 0.10), (0.825, 0.06), (0.842, 0.03), (0.848, 0.0)]]
    P.lathe(dome, [(1.0, 'body')], name='dome')
    # the cross: a gold collar, then the cross itself cut flat from the picture's outline
    P.lathe([(W(0.84), 0.0), (W(0.84), 0.02)] + P.fit(W(0.846), W(0.878), core=True), [(1.0, 'gold')], name='collar')
    P.plate(W(0.875), 1.0, 0.045, 'gold')
    # stones: the big rhombus on the bell, one in the column's top V, one on the band; gold studs round the band
    for phi in (0.0, math.pi):
        P.gem(P.seen(W(0.107)), phi, 0.033, 0.049, 'gem', bezel='gold', upright=0.85, rise=0.5, rim=0.42, out=0.008)
        P.gem(fr(0.565), phi, 0.011, 0.03, 'gem', bezel='gold', body='column', out=0.004)
        P.gem(P.seen(W(0.672), body='band'), phi, 0.011, 0.016, 'gem', bezel='gold', body='band')
    for k in range(12):
        if k % 6:
            P.gem(P.seen(W(0.672), body='band'), k * math.pi / 6, 0.006, 0.006, 'gold', cut='round', body='band', bezel=None)
    # the gold scrolls round the bell, the filigree on the column's foot
    box = (W(0.05), W(0.11), -0.33, 0.33)
    scroll = P.pic.emblem(box, smooth=0.6)
    P.wire(P.lines(None, None, box, min_px=5, mask=scroll, exclude=[(W(0.05), W(0.165), -0.05, 0.05)]),
           'gold', 0.0055)
    box = (W(0.29), W(0.385), -0.05, 0.05)
    fil = P.pic.emblem(box, mirror=True)
    P.relief(None, None, box, 'gold', depth=0.005, body='column', mask=fil, repeat=2, min_px=6,
             close=0)


def _slits(P, body, phis, h0, h1, half, keep=0.15, void='void'):
    """open slits between a bud's petals: at each angle in phis, from h0 up to h1, at most `half`
    wide each side (radians), cut in to `keep` x the part's radius; their walls take the `void`
    material (the dark seen through the picture's slits, so the game's baked colour shows them
    open too)"""
    import bmesh
    import bpy
    prof = P.bodies[body]['prof']
    V, F = [], []
    hs = np.linspace(h0, h1, 28)
    n = len(hs)
    for phi in phis:
        b = len(V)
        for h in hs:
            v = (h - h0) / (h1 - h0)
            w = half * math.sin(math.pi * v) ** 0.7 + 0.004
            R = bl.radius(prof, h)
            for a in (-w, w):
                for r in (R * keep, R + 0.05):
                    V.append((r * math.sin(phi + a), -r * math.cos(phi + a), h))

        def ix(i, sd, o, b=b):
            return b + i * 4 + sd * 2 + o
        for i in range(n - 1):
            F += [(ix(i, 0, 0), ix(i, 0, 1), ix(i + 1, 0, 1), ix(i + 1, 0, 0)),
                  (ix(i, 1, 0), ix(i + 1, 1, 0), ix(i + 1, 1, 1), ix(i, 1, 1)),
                  (ix(i, 0, 0), ix(i + 1, 0, 0), ix(i + 1, 1, 0), ix(i, 1, 0)),
                  (ix(i, 0, 1), ix(i, 1, 1), ix(i + 1, 1, 1), ix(i + 1, 0, 1))]
        F += [(ix(0, 0, 0), ix(0, 1, 0), ix(0, 1, 1), ix(0, 0, 1)),
              (ix(n - 1, 0, 0), ix(n - 1, 0, 1), ix(n - 1, 1, 1), ix(n - 1, 1, 0))]
    cut = bl.make('cut', V, F, [P.m(void)], smooth=False)
    bm = bmesh.new()
    bm.from_mesh(cut.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(cut.data)
    bm.free()
    ob = P.objs[body]
    mod = ob.modifiers.new('cut', 'BOOLEAN')
    mod.operation, mod.solver, mod.object = 'DIFFERENCE', 'EXACT', cut
    mod.material_mode = 'TRANSFER'
    i = P.parts.index(ob)
    new = bl.evaluated(ob)
    bpy.data.objects.remove(cut, do_unlink=True)
    P.parts[i] = new
    P.objs[body] = new


def bishop(P):
    fr = P.pic.front
    # foot (two gold rings, a groove between), marble bell, the broad gold waist ring
    base = bl.groove(bl.groove(P.fit(0.0, fr(0.25)), fr(0.028), 0.006, 0.005), fr(0.05), 0.004, 0.004)
    P.lathe(base, [(fr(0.055), 'gold'), (fr(0.212), 'body'), (1.0, 'gold')])
    # the column: four marble leaves, each seam opening below into two gold legs that sweep out
    # to meet the next seam's at the foot, and into a V at the top round a ruby
    column = [(h, r - 0.003) for h, r in P.fit(fr(0.243), fr(0.535))]
    P.lathe(column, [(1.0, 'body')], name='column', scallop=(4, 0.03, 0.0))
    lo, hi, h_b = fr(0.44), fr(0.47), fr(0.248)

    def gap(h):
        return 0.016 + 0.76 * max(0.0, (lo - h) / (lo - h_b)) ** 0.6 + 0.3 * max(0.0, (h - hi) / 0.06)
    for k in range(4):
        for sgn in (-1, 1):
            P.meridian(lambda h, k=k, sgn=sgn: k * math.pi / 2 + sgn * gap(h), fr(0.246), fr(0.533), 'gold', 0.0062,
                       body='column', proud=0.5)
    # the collar and neck rings, all gold
    P.lathe(P.fit(fr(0.528), fr(0.62)), [(1.0, 'gold')], name='neck')
    # the mitre: a marble bud of five petals with gold rims and open slits between them, a ruby
    # on the front petal, the gold ball on top
    bud = P.fit(fr(0.615), 0.95, core=True)
    P.lathe(bud, [(1.0, 'body')], name='mitre')
    slits = [math.pi / 5 + k * 2 * math.pi / 5 for k in range(5)]
    _slits(P, 'mitre', slits, fr(0.64), 0.935, 0.11)
    for phi in slits:
        for sgn in (-1, 1):
            P.meridian(lambda h, phi=phi, sgn=sgn: phi + sgn * (0.11 * math.sin(math.pi * min(max((h - fr(0.64)) / (0.935 - fr(0.64)), 0.0), 1.0)) ** 0.7 + 0.012),
                       fr(0.625), 0.94, 'gold', 0.0055, body='mitre', proud=0.4)
    P.lathe([(0.935, 0.0), (0.935, 0.02)] + P.fit(0.945, 1.0, core=True), [(1.0, 'gold')], name='ball')
    # stones: the big rhombus on the bell, one at the column's foot and one in its top V, the mitre's
    for phi in (0.0, math.pi):
        P.gem(P.seen(0.142), phi, 0.034, 0.053, 'gem', bezel='gold', upright=0.85, rise=0.5, rim=0.42, out=0.008)
        P.gem(fr(0.268), phi, 0.011, 0.016, 'gem', bezel='gold', body='column', out=0.004)
        P.gem(fr(0.5), phi, 0.011, 0.028, 'gem', bezel='gold', body='column', out=0.004)
    P.gem(P.seen(0.73, body='mitre'), 0.0, 0.03, 0.068, 'gem', bezel='gold', body='mitre', upright=0.5, rise=0.45, out=0.004)
    # the gold scrolls round the bell
    scroll = P.pic.emblem((0.065, 0.125, -0.34, 0.34), smooth=0.6)
    P.wire(P.lines(None, None, (0.065, 0.125, -0.34, 0.34), min_px=5, mask=scroll, exclude=[(0.07, 0.21, -0.05, 0.05)]),
           'gold', 0.0058)


def _smooth(prof, sigma=3.0):
    """a fitted profile with its radii smoothed along it (ornaments the cut-out's outline carries
    would otherwise turn into rings)"""
    from scipy.ndimage import gaussian_filter1d
    r = gaussian_filter1d(np.array([r for _, r in prof], float), sigma, mode='nearest')
    return [(h, float(x)) for (h, _), x in zip(prof, r)]


def pawn(P):
    fr = P.pic.front
    # the gold plinth (two rings and a groove), the marble bell, the gold shoulder ring, the marble
    # waist, the gold collar and the gold cup, the ball (a pearl; navy lacquer on the dark side)
    P.lathe(bl.groove(P.fit(0.0, fr(0.066)), fr(0.033), 0.006, 0.005), [(1.0, 'gold')], name='plinth')
    P.lathe(_smooth(P.fit(fr(0.062), fr(0.505))), [(fr(0.266), 'body'), (1.0, 'gold')])
    P.lathe(P.fit(fr(0.50), fr(0.565)), [(1.0, 'gold')], name='collar')
    cup = _smooth(P.fit(fr(0.56), fr(0.668)), 1.5)
    rim = cup[-1]
    cup += [(rim[0], rim[1] - 0.012), (rim[0] - 0.03, rim[1] - 0.05), (rim[0] - 0.045, 0.0)]
    P.lathe(cup, [(1.0, 'gold')], name='cup', scallop=(8, 0.03, 0.0))
    R = max(P.pic.width(h) for h in np.linspace(0.75, 0.9, 16))
    c = 1.0 - R
    ball = [(c + R * math.sin(a), R * math.cos(a)) for a in np.linspace(-math.pi / 2, math.pi / 2, 48)]
    P.lathe(ball, [(1.0, 'pearl')], name='ball')
    # the shoulder ring's gold knobs; the waist sheathed in gold leaves, marble showing between
    # them as narrow pointed leaves; the stone on the bell
    for k in range(8):
        P.blob(P.surf(fr(0.29), k * math.pi / 4, 0.012), P.frame(fr(0.29), k * math.pi / 4)[1:], (0.012, 0.012, 0.012), 'gold')
    for k in range(6):
        P.leaf(fr(0.33), fr(0.49), math.pi / 6 + k * math.pi / 3, 0.026, 'body', depth=0.004, vein=False)
    P.gem(fr(0.4), 0.0, 0.012, 0.026, 'gold', cut='kite', bezel=None, rise=0.6)
    P.gem(fr(0.4), math.pi, 0.012, 0.026, 'gold', cut='kite', bezel=None, rise=0.6)
    for phi in (0.0, math.pi):
        P.gem(P.seen(0.155), phi, 0.034, 0.044, 'gem', cut='oval', bezel='gold', upright=0.6, rise=0.45, rim=0.35, out=0.006)


MODELS = {'k': king, 'q': queen, 'b': bishop, 'r': rook, 'n': knight, 'p': pawn}
