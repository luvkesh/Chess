"""Royal Navy modelled in Blender (bl.py) to the owner's lineup picture (1d2e35ab): ivory marble and
navy lacquer, polished gold, rubies on the light army and sapphires on the dark. The cut-outs in
pics/navy-ref are cut from that picture itself (not redrawn).
  /opt/bv/bin/python tools/model/bl.py navy_bl OUT.jpg q w"""
import math

import cv2
import numpy as np

import bl

PICS = 'tools/model/pics/navy-ref'
DETAIL = 'tools/model/pics/navy'       # the hero pictures drawn from the lineup: sharper, for details
TILT = 4.0
HEIGHTS = {'k': 1.580, 'q': 1.304, 'b': 1.232, 'n': 1.232, 'r': 1.088, 'p': 0.772}   # game units (sets/navy.py)
# the lineup was shot from close and low: a camera about 3.1 piece heights away with its eye at 0.29
# of a piece's height (a regular crown then shows its front point highest and its side points
# lowest, as the picture does, and the front of each foot dips below its sides)
EYE = (6.0, 0.15)

_IVORY = bl.mat((196, 214, 236), 0.12, coat=0.7,
                veins={'colour': (100, 140, 190), 'scale': 0.25, 'width': 0.012, 'amount': 0.5, 'warp': 0.35})
_NAVY = bl.mat((62, 40, 30), 0.15, coat=0.8,
               veins={'colour': (120, 96, 80), 'scale': 0.25, 'width': 0.01, 'amount': 0.4, 'warp': 0.35})
_GOLD = bl.mat((120, 195, 245), 0.18, 1.0)
MATS = {'w': {'body': _IVORY, 'gold': _GOLD, 'gem': bl.gem((20, 10, 120)), 'enamel': bl.mat((20, 14, 120), 0.2, coat=0.8)},
        'b': {'body': _NAVY, 'gold': _GOLD, 'gem': bl.gem((210, 90, 30)), 'enamel': bl.mat((120, 50, 20), 0.2, coat=0.8)}}
# how the picture's colours show (BGR samples per class), for tracing its lines
PALETTE = {'w': {'gold': [(40, 150, 225), (25, 105, 190), (90, 200, 245), (30, 80, 140), (0, 28, 108), (5, 60, 140), (18, 98, 183)],
                 'body': [(200, 212, 226), (170, 190, 215), (225, 232, 240)],
                 'gem': [(35, 30, 170), (60, 50, 200), (30, 20, 140)], 'dark': [(20, 25, 35)]},
           'b': {'gold': [(40, 150, 225), (25, 105, 190), (90, 200, 245), (30, 80, 140)],
                 'body': [(70, 45, 30), (110, 80, 60), (40, 28, 22)],
                 'gem': [(220, 120, 40), (255, 200, 120)], 'dark': [(15, 15, 18)]}}


def queen(P):
    fr = P.pic.front                                # band edges read at the front of the ruler -> true heights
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
    r0 = P.pic.width(0.705) * 0.92

    bottom, valley, peak, rise = 0.692, 0.797, 0.85, 0.15
    dep = rise * 0.072

    def wall(h):
        # the side points stand on the outline: the picture's width, less what their rubies stand out
        v = (h - valley) / ((peak - valley) * 0.82) if h > valley else (valley - h) / ((valley - bottom) * 0.82)
        return P.pic.width(h) - 0.002 - dep * min(max((1 - v) / 0.55, 0.0), 1.0)
    P.crown_wall(fr(0.703), valley, peak, r0, 0.255, 8, 'body', gem='gem', radius=wall, gem_rise=rise, bottom=bottom)
    dome = [(0.70, r0 - 0.02), (0.76, r0 - 0.025), (0.82, 0.11), (0.855, 0.075), (0.875, 0.035), (0.882, 0.0)]
    P.lathe(dome, [(1.0, 'enamel')], name='dome')
    fin = [(0.875, 0.0), (0.875, 0.025)] + P.fit(0.884, 1.0, core=True)
    P.lathe(fin, [(0.894, 'gold'), (0.94, 'gem'), (1.0, 'gold')], name='finial')
    # stones: the big rhombus on the bell, small ones in the column's V's, round ones round the band
    for phi in (0.0, math.pi):
        P.gem(P.seen(0.145), phi, 0.031, 0.052, 'gem', bezel='gold', upright=0.85, rise=0.5, rim=0.42, out=0.008)
        P.gem(fr(0.262), phi, 0.012, 0.019, 'gem', bezel='gold', body='column', out=0.004)
        P.gem(fr(0.6), phi, 0.01, 0.017, 'gem', bezel='gold', body='column', out=0.004)
        P.gem(P.seen(0.68, body='band'), phi, 0.011, 0.016, 'gem', bezel='gold', body='band')
    for k in range(12):
        if k % 6:
            P.gem(P.seen(0.68, body='band'), k * math.pi / 6, 0.007, 0.007, 'gem', cut='round', body='band', bezel='gold',
                  rim=0.4)
    # the gold scrolls round the bell
    scroll = P.pic.emblem((0.06, 0.12, -0.3, 0.3), smooth=0.6)
    P.wire(P.lines(None, None, (0.06, 0.12, -0.3, 0.3), min_px=5, mask=scroll, exclude=[(0.07, 0.21, -0.06, 0.06)]),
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
    fr = P.pic.front                                # band edges read at the front of the ruler -> true heights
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
    P.lathe(P.fit(fr(0.70), 0.862), [(fr(0.716), 'gold'), (fr(0.732), 'body'), (fr(0.753), 'gold'), (fr(0.835), 'body'),
                                     (1.0, 'gold')], name='head')
    # battlements: eight flat-faced merlons, each stepped down at its sides before the notch, a cup
    # inside. (The picture turns them some 8 degrees, but its notches show the room behind, which
    # only straight ones do: kept straight.)
    w = max(P.pic.width(np.linspace(0.88, 0.99, 12)))
    Rc = w / math.cos(math.radians(22.5))
    crenel = [(0.858, Rc - 0.01), (0.866, Rc), (1.0, Rc), (1.0, Rc - 0.045), (0.955, Rc - 0.045), (0.955, 0.0)]
    P.lathe(crenel, [(1.0, 'body')], name='crenel', sides=8, phase=math.radians(-22.5))
    gaps = [math.radians(22.5 + 45 * k) for k in range(8)]
    P.notches('crenel', 0.967, gaps, 2 * Rc * math.sin(math.radians(8.2)), inner=Rc - 0.045)
    P.notches('crenel', 0.925, gaps, 2 * Rc * math.sin(math.radians(4.0)), inner=Rc - 0.045)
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
        hv, hp = P.seen(0.442, body='tower'), P.seen(0.352, body='tower')
        pts = []
        for u, h in [(-1, hv), (0, hp), (1, hv)]:
            a = face(h)
            phi = c + math.atan(u * (a * math.tan(math.pi / 6) - 0.016) / a)
            Pn, N, _, _ = P.frame(h, phi, 'tower')
            pts.append(Pn + N * 0.0015)
        P.tube([pts[0].lerp(pts[1], t) for t in np.linspace(0, 1, 12)] + [pts[1].lerp(pts[2], t) for t in np.linspace(0, 1, 12)][1:],
               'gold', 0.0042)
    seen = P.pic.emblem((0.43, 0.68, -0.075, 0.09), mirror=True)
    n, lab, st, _ = cv2.connectedComponentsWithStats(seen)
    ys, xs = np.nonzero(lab == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])))
    lily = _fleur(seen.shape, (xs.min(), ys.min(), xs.max(), ys.max()))
    P.relief(None, None, (0.43, 0.68, -0.075, 0.09), 'gold', depth=0.008, onto='tower', mask=lily, repeat=2, min_px=6,
             close=0, holes=0)
    side = P.pic.emblem((0.33, 0.695, 0.155, 0.215))
    P.relief(None, None, (0.33, 0.695, 0.155, 0.215), 'gold', depth=0.005, onto='tower', mask=side, mirror=True,
             repeat=2, min_px=6, close=0)
    # the side faces' own frames: gold up both edges of every other face too
    for k in (1, 2, 4, 5):
        c = turn + k * math.pi / 3
        for sgn in (-1, 1):
            P.meridian(lambda h, sgn=sgn, c=c: c + sgn * math.atan((face(h) * math.tan(math.pi / 6) - 0.016) / face(h)),
                       fr(0.300), fr(0.698), 'gold', 0.0038, body='tower')
    # stones: the big rhombus on the bell, a small one at the tower's foot, gold studs round the band
    for phi in (0.0, math.pi):
        P.gem(P.seen(0.172), phi, 0.033, 0.054, 'gem', bezel='gold', upright=0.85, rise=0.5, rim=0.42, out=0.008)
        P.gem(P.seen(0.305, body='tower'), phi + turn, 0.012, 0.02, 'gem', bezel='gold', body='tower', rise=0.5)
    for k in range(8):
        P.gem(P.seen(0.792, body='head'), k * math.pi / 4, 0.009, 0.015, 'gold', bezel=None, body='head')
    # the gold scrolls round the bell
    scroll = P.pic.emblem((0.072, 0.135, -0.33, 0.33), smooth=0.6)
    P.wire(P.lines(None, None, (0.072, 0.135, -0.33, 0.33), min_px=5, mask=scroll, exclude=[(0.08, 0.25, -0.06, 0.06)]),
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


def knight(P):
    fr = P.pic.front
    # the turned foot: gold plinth (two rings), marble bell, marble neck, the big gold ring
    base = bl.groove(P.fit(0.0, fr(0.272)), fr(0.026), 0.006, 0.004)
    P.lathe(base, [(fr(0.057), 'gold'), (fr(0.212), 'body'), (fr(0.262), 'gold'), (1.0, 'body')])
    # the horse: the free model's shape of the picture, warped onto the cut-out's outline; gold
    # where the picture's mane, collar and eye are gold
    P.figure(cut=0.25, gold=_gold(P.pic), smooth=12)
    # the bell's fleur-de-lis and scrolls
    box = (0.07, 0.19, -0.09, 0.09)
    P.relief(None, None, box, 'gold', depth=0.007, mask=P.pic.emblem(box, mirror=True), repeat=2, min_px=6, close=0)
    scroll = P.pic.emblem((0.07, 0.2, -0.33, 0.33), smooth=0.6)
    P.wire(P.lines(None, None, (0.07, 0.2, -0.33, 0.33), min_px=5, mask=scroll, exclude=[(0.07, 0.2, -0.09, 0.09)]),
           'gold', 0.006)


def king(P):
    fr = P.pic.front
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
            P.meridian(lambda h, k=k, sgn=sgn: k * math.pi / 4 + sgn * gap(h), fr(0.208), fr(0.602), 'gold', 0.0048,
                       body='column', proud=0.5)
    # the neck's broad gold ring, the crown's gold band
    P.lathe(P.fit(fr(0.598), fr(0.648)), [(1.0, 'gold')], name='neck')
    P.lathe(P.fit(fr(0.644), fr(0.703)), [(1.0, 'gold')], name='band')
    # the crown: eight ruby rhombi in gold frames standing on a marble dome
    bottom, valley, peak, rise = fr(0.712), fr(0.775), fr(0.845), 0.15   # read on the front point
    dep = rise * 0.072
    r0 = P.pic.width(0.71) * 0.9

    def wall(h):
        v = (h - valley) / ((peak - valley) * 0.82) if h > valley else (valley - h) / ((valley - bottom) * 0.82)
        return P.pic.width(h) - 0.002 - dep * min(max((1 - v) / 0.55, 0.0), 1.0)
    P.crown_wall(fr(0.70), valley, peak, r0, 0.26, 8, 'body', gem='gem', radius=wall, gem_rise=rise, bottom=bottom)
    dome = [(0.70, r0 - 0.02), (0.75, r0 - 0.03), (0.795, 0.10), (0.825, 0.06), (0.842, 0.03), (0.848, 0.0)]
    P.lathe(dome, [(1.0, 'body')], name='dome')
    # the cross: a gold collar, then the cross itself cut flat from the picture's outline
    P.lathe([(0.84, 0.0), (0.84, 0.02)] + P.fit(0.846, 0.878, core=True), [(1.0, 'gold')], name='collar')
    P.plate(0.875, 1.0, 0.045, 'gold')
    # stones: the big rhombus on the bell, one in the column's top V, one on the band; gold studs round the band
    for phi in (0.0, math.pi):
        P.gem(P.seen(0.107), phi, 0.033, 0.049, 'gem', bezel='gold', upright=0.85, rise=0.5, rim=0.42, out=0.008)
        P.gem(fr(0.565), phi, 0.011, 0.03, 'gem', bezel='gold', body='column', out=0.004)
        P.gem(P.seen(0.672, body='band'), phi, 0.011, 0.016, 'gem', bezel='gold', body='band')
    for k in range(12):
        if k % 6:
            P.gem(P.seen(0.672, body='band'), k * math.pi / 6, 0.006, 0.006, 'gold', cut='round', body='band', bezel=None)
    # the gold scrolls round the bell, the filigree on the column's foot
    scroll = P.pic.emblem((0.05, 0.11, -0.33, 0.33), smooth=0.6)
    P.wire(P.lines(None, None, (0.05, 0.11, -0.33, 0.33), min_px=5, mask=scroll, exclude=[(0.05, 0.165, -0.05, 0.05)]),
           'gold', 0.0055)
    fil = P.pic.emblem((0.29, 0.385, -0.05, 0.05), mirror=True)
    P.relief(None, None, (0.29, 0.385, -0.05, 0.05), 'gold', depth=0.005, body='column', mask=fil, repeat=2, min_px=6,
             close=0)


MODELS = {'k': king, 'q': queen, 'r': rook, 'n': knight}
