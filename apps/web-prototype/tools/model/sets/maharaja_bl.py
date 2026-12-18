"""Maharaja's Jade modelled in Blender (bl.py) to the design the owner chose (4 Dec 2026):
white jade and deep green jade, polished gold, rubies and emeralds. Cut-outs in pics/maharaja-ref
are cut from the approved design pictures (pics/maharaja).
  /opt/bv/bin/python tools/model/bl.py maharaja_bl OUT.jpg r w"""
import math

import numpy as np

import bl

PICS = 'tools/model/pics/maharaja-ref'
HEIGHTS = {'k': 1.75, 'q': 1.62, 'b': 1.5, 'n': 1.42, 'r': 1.36, 'p': 1.06}   # game units (hero.HEIGHT, as the TripoSG build had them)
DETAIL = 'tools/model/pics/maharaja'
TRIPO = '/mnt/project-files/set-remodel/trellis/maharaja'   # TRELLIS knights (trellis_cpu.py)
_KYAW = {'w': 0, 'b': 0}   # the knights' front (deg) where the outline search turns them wrong
import os
TILT = float(os.environ.get('TILT', '6.0'))

# polished marble as the design shows it: warm white (green), deep gloss, soft wandering veins
_WJADE = bl.mat((206, 220, 228), 0.08, coat=0.9,
                veins={'colour': (150, 192, 220), 'scale': 0.6, 'width': 0.006, 'amount': 0.3, 'warp': 0.9})
_GJADE = bl.mat((32, 76, 8), 0.08, coat=0.9,
                veins={'colour': (30, 66, 14), 'scale': 1.2, 'width': 0.004, 'amount': 0.12, 'warp': 0.6})
_GOLD = bl.mat((62, 152, 202), 0.18, 1.0)     # the design's yellow gold
_RUBY = bl.mat((10, 3, 105), 0.06, 0.35, coat=1.0)
_EMER = bl.mat((70, 120, 10), 0.06, 0.3, coat=1.0)
_AGATE = bl.mat((60, 75, 95), 0.2, coat=0.6)
_ENAMEL = bl.mat((8, 2, 72), 0.22, 0.6)
_CORAL = bl.mat((20, 25, 170), 0.06, 0.3, coat=1.0)
_SAPH = bl.mat((120, 40, 10), 0.06, 0.3, coat=1.0)
_AMETH = bl.mat((90, 20, 60), 0.06, 0.3, coat=1.0)
_DIAM = bl.gem((235, 235, 230), ior=2.4)
MATS = {'w': {'body': _WJADE, 'gold': _GOLD, 'gem': _RUBY, 'emerald': _EMER, 'agate': _AGATE, 'diamond': _DIAM, 'enamel': _ENAMEL, 'ruby': _CORAL, 'amethyst': _AMETH, 'sapphire': _SAPH, 'green': _GJADE},
        'b': {'body': _GJADE, 'gold': _GOLD, 'gem': _RUBY, 'emerald': _EMER, 'agate': _AGATE, 'diamond': _DIAM, 'enamel': _ENAMEL, 'ruby': _CORAL, 'amethyst': _AMETH, 'sapphire': _SAPH, 'green': _EMER}}
PALETTE = {'w': {'gold': [(40, 150, 220), (30, 110, 180), (90, 200, 240)], 'body': [(215, 225, 232), (180, 195, 205)],
                 'gem': [(35, 30, 160)], 'dark': [(30, 30, 30)]},
           'b': {'gold': [(40, 150, 220), (30, 110, 180), (90, 200, 240)], 'body': [(40, 90, 20), (70, 130, 40)],
                 'gem': [(35, 30, 160)], 'dark': [(10, 20, 10)]}}


PH, PW = -0.12, 0.85
BUD, RL, RF = (float(x) for x in os.environ.get('RC', '0.55,1.4,1.3').split(','))
SHRINK = 0.0045


def fit(P, h0, h1, sigma=3.0, **kw):
    """P.fit, a hair slimmer (the render's soft edge reads a pixel wide) and smoothed so a jpeg's
    row steps do not turn into rings"""
    from scipy.ndimage import gaussian_filter1d
    prof = P.fit(h0, h1, **kw)
    hs = [h for h, _ in prof]
    rs = gaussian_filter1d([r for _, r in prof], sigma, mode='nearest')
    return [(h, max(0.0, r - SHRINK)) for h, r in zip(hs, rs)]


def rope(P, h, thick, body='body', r=None, twists=None, mat='gold'):
    """a twisted gold rope round a part at height h: two strands wound round each other, as the
    design's foot rims and bands are"""
    R = (r if r is not None else P.r(h, body)) + thick * 0.25
    a = thick / 2
    n = twists or int(2 * math.pi * R / (thick * 1.1))
    for j in (0, 1):
        pts = []
        for i in range(n * 12 + 1):
            phi = i * 2 * math.pi / (n * 12)
            t = n * phi + j * math.pi
            pts.append((R + a * 0.55 * math.cos(t)) * bl.Vector((math.sin(phi), -math.cos(phi), 0.0))
                       + bl.Vector((0, 0, h + a * 0.55 * math.sin(t))))
        P.tube(pts, mat, a * 0.55, sides=8)


STONE_HUES = {'ruby': [(0, 12), (165, 180)], 'emerald': [(55, 95)], 'amethyst': [(125, 160)], 'sapphire': [(96, 124)]}


def stones(P, box, body='body', kinds=('ruby', 'emerald'), min_px=40, sat=90, back=True, bezel='gold', cut='round',
           skip=None, grow=1.0, rise=0.35):
    """the picture's own stones inside box (h0, h1, x0, x1 in heights): saturated blobs of each
    kind's hue, each set where the picture shows it (its centre carried onto the part), at the
    size it shows; back: the same stones on the far side too (the pattern goes round)"""
    import cv2
    pic = P.pic
    hsv = cv2.cvtColor(pic.crop, cv2.COLOR_BGR2HSV)
    H, S, V = hsv[..., 0].astype(int), hsv[..., 1], hsv[..., 2]
    h0, h1, x0, x1 = box
    r0, r1 = int(pic.row(h1)), int(math.ceil(pic.row(h0)))
    c0, c1 = int(pic.col(x0)), int(math.ceil(pic.col(x1)))
    inbox = np.zeros(H.shape, bool)
    inbox[max(r0, 0):r1 + 1, max(c0, 0):c1 + 1] = True
    inbox &= pic.mask > 0
    k = pic.px()
    made = []
    for kind in kinds:
        m = np.zeros(H.shape, bool)
        for a, b in STONE_HUES[kind]:
            m |= (H >= a) & (H <= b)
        m &= (S > sat) & (V > 40) & inbox
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        n, lab, st, cen = cv2.connectedComponentsWithStats(m)
        for i in range(1, n):
            if st[i, cv2.CC_STAT_AREA] < min_px:
                continue
            col, row = cen[i]
            w, hh = st[i, cv2.CC_STAT_WIDTH] / k, st[i, cv2.CC_STAT_HEIGHT] / k
            x, h, phi = P.place(col, row, body)
            if skip and skip(x, h):
                continue
            mat = {'ruby': 'gem', 'emerald': 'emerald', 'amethyst': 'amethyst', 'sapphire': 'sapphire'}[kind]
            # the far side of a curved part shows a stone narrower than it is
            hw = w / 2 / max(0.35, math.cos(phi)) * grow
            for ph in ([phi, math.pi - phi] if back else [phi]):
                P.gem(h, ph, hw, hh / 2 * grow, mat, cut=cut, body=body, bezel=bezel, rise=rise)
            made.append((kind, round(x, 3), round(h, 3), round(hw, 3), phi, hh / 2 * grow))
    return made


def rook(P):
    # every band as the design turns it: the white foot under a broad twisted gold rope and a thin
    # gold line, the bell, the reeded collar, the jewelled torus, the tower, the roped rim
    # the foot's flare is one smooth sweep in the design: smooth it harder than the carved bands above
    foot = fit(P, 0.0, 0.16, sigma=3.0)
    body = foot + [p for p in fit(P, 0.0, 0.82, sigma=0.6) if p[0] > foot[-1][0]]
    P.lathe(body, [(0.006, 'body'), (0.038, 'gold'), (0.042, 'body'), (0.048, 'gold'), (0.785, 'body'),
                   (0.808, 'gold'), (1.0, 'body')])
    rope(P, 0.022, 0.03)
    rope(P, 0.797, 0.014)
    # the collar's carved reeds: five to a block, a block between each pair of emeralds
    for k in range(6):
        c = k * math.pi / 3 + math.pi / 6
        for d in np.linspace(-0.2, 0.2, 5):
            P.meridian(c + d, 0.163, 0.238, 'body', 0.0065, proud=0.55)
    # the stones where the design sets them: emeralds round the collar, rubies on the torus, the
    # ruby-over-emerald shields under the rim
    made = stones(P, (0.15, 0.25, -0.5, 0.5), kinds=('emerald',), rise=0.3, grow=1.2, cut='oval')
    made += stones(P, (0.26, 0.34, -0.5, 0.5), kinds=('ruby',), cut='round', bezel=None, rise=0.8)
    # the shields: a ruby over an emerald in one gold frame (the picture's emerald half is too dark
    # to find on its own, so it hangs under each ruby found)
    shield = stones(P, (0.64, 0.78, -0.5, 0.5), kinds=('ruby',), cut='oval', rise=0.3)
    for _, x, h, hw, phi, hh in shield:
        for ph in (phi, math.pi - phi):
            P.gem(h - 1.6 * hh, ph, hw * 0.85, hh * 0.8, 'emerald', cut='oval', rise=0.3)
    print('stones', [m[:4] for m in made + shield])
    top = P.r(0.80)

    def bud(v):
        # a petal: straight sides, then a shoulder to a point
        return min(1.0, max(0.0, (1 - v) / (1 - BUD)) ** 0.85)
    # six petal battlements leaning out a little, a ruby drop on each point
    P.crown(0.81, 0.99, top * 0.98, top * RL, 6, 'body', rim=None, shape=bud, width=2 * math.pi / 6 * PW,
            thick=0.05, phase=PH, flare=RF)
    for k in range(6):
        phi = PH + k * math.pi / 3
        R = top * (0.98 + (RL - 0.98) * 0.93 ** RF)
        P.gem_at(bl.Vector((R * math.sin(phi), -R * math.cos(phi), 0.965)), phi, 0.022, 0.03, 'gem', cut='oval')


def pawn(P):
    # gold foot, jade bell and stem, gold jewelled collar, agate ring, round head, gold cup, ruby
    foot = fit(P, 0.0, 0.12, sigma=3.0)
    body = foot + [p for p in fit(P, 0.0, 0.63, sigma=1.2) if p[0] > foot[-1][0]]
    P.lathe(body,
            [(0.05, 'gold'), (0.16, 'body'), (0.17, 'gold'), (0.205, 'body'), (0.225, 'agate'), (0.555, 'body'),
             (0.60, 'gold'), (1.0, 'agate')])
    rope(P, 0.02, 0.018)
    P.lathe(fit(P, 0.625, 0.875, sigma=1.2), [(1.0, 'body')], name='head')
    P.lathe(P.fit(0.865, 0.915, core=True), [(1.0, 'gold')], name='cup')
    P.lathe([(0.905, 0.0), (0.905, 0.01)] + P.fit(0.91, 1.0, core=True), [(1.0, 'gem')], name='ball')
    P.gem(P.seen(0.73, body='head'), 0.0, 0.026, 0.026, 'gem', cut='round', body='head', bezel=None)
    # small stones round the collar and gold beads round the stem's swell
    for k in range(16):
        P.gem(0.555, k * math.pi / 8, 0.009, 0.009, 'diamond', cut='round', bezel='gold', rim=0.4)
    for k in range(8):
        P.gem(P.seen(0.30), k * math.pi / 4 + math.pi / 8, 0.018, 0.018, 'gold', cut='round', bezel=None, rise=0.8)
    # gold and pearl drops hanging from the collar
    for k in range(8):
        phi = k * math.pi / 4 + math.pi / 8
        pts = []
        for h in (0.535, 0.51, 0.485, 0.46):
            R = P.r(h) + 0.006
            pts.append((R * math.sin(phi), -R * math.cos(phi), h))
        P.tube(pts, 'gold', 0.009)


def queen(P):
    # gold foot, fluted jade bell and waist, jewelled collar, fluted cup, enamelled crown band
    foot = fit(P, 0.0, 0.12, sigma=3.0)
    body = foot + [p for p in fit(P, 0.0, 0.79, sigma=0.8) if p[0] > foot[-1][0]]
    P.lathe(body,
            [(0.03, 'gold'), (0.755, 'body'), (0.762, 'gold'), (0.782, 'enamel'), (1.0, 'gold')])
    rope(P, 0.015, 0.016)
    # soft drapery folds down the bell, finer flutes round the cup
    for k in range(12):
        P.meridian(lambda h, k=k: k * math.pi / 6 + 0.04 * math.sin(h * 14), 0.08, 0.47, 'body', 0.011, proud=0.12)
    for k in range(24):
        P.meridian(k * math.pi / 12, 0.63, 0.75, 'body', 0.006)
    # the crown: a white dome with gold ribs inside eight ruby-enamel points with gold rims
    top = P.r(0.785)
    dome = [(0.78, top * 0.75), (0.82, top * 0.68), (0.86, top * 0.45), (0.885, top * 0.15), (0.89, 0.0)]
    P.lathe(dome, [(1.0, 'body')], name='dome')
    for k in range(8):
        P.meridian(k * math.pi / 4 + math.pi / 8, 0.79, 0.885, 'gold', 0.004, body='dome')
    def leaf(v):
        # a petal: narrow at the band, widest below the middle, a long point
        return (0.55 + 0.45 * math.sin(math.pi * min(v * 1.4, 1.0))) * max(0.0, 1 - v ** 1.8)
    import os
    CR, FL, WD = (float(x) for x in os.environ.get('QC', '1.45,1.1,0.75').split(','))
    P.crown(0.782, 0.895, top * 0.96, top * CR, 8, 'enamel', rim='gold', shape='flame', width=2 * math.pi / 8 * WD,
            flare=FL, thick=0.012, gem='gem', gem_size=(0.4, 0.3))
    for k in range(8):
        phi = k * math.pi / 4
        R = top * CR
        P.gem_at(bl.Vector((R * math.sin(phi), -R * math.cos(phi), 0.895)), phi, 0.012, 0.012, 'gold', cut='round')
    fin = [(0.885, 0.0), (0.885, 0.015)] + P.fit(0.89, 1.0, core=True)
    P.lathe(fin, [(0.925, 'gold'), (0.965, 'gem'), (1.0, 'gold')], name='finial')
    # stones: the emerald medallion at the front, rubies round the swell, the collar's rubies and
    # emeralds, small stones round the crown band
    P.relief(PALETTE['w'], 'gold', (0.11, 0.205, -0.09, 0.09), 'gold', depth=0.006, min_px=10)
    P.gem(P.seen(0.155), 0.0, 0.028, 0.028, 'emerald', cut='round', bezel='gold', rim=0.4, upright=0.6)
    for phi in (-0.35, 0.35):
        P.gem(P.seen(0.155), phi, 0.018, 0.022, 'emerald', cut='oval', bezel='gold', upright=0.6)
    for k in range(6):
        P.gem(P.seen(0.235), k * math.pi / 3 + math.pi / 6, 0.016, 0.018, 'gem', cut='oval', bezel='gold', upright=0.5,
              rise=0.2)
        P.gem(P.seen(0.555), k * math.pi / 3, 0.02, 0.024, 'gem', cut='oval', bezel='gold')
    for k in range(8):
        P.gem(P.seen(0.50), k * math.pi / 4 + math.pi / 8, 0.015, 0.015, 'emerald', cut='round', bezel='gold', rise=0.2)
    for k in range(18):
        P.gem(0.772, k * math.pi / 9, 0.008, 0.008, 'gem' if k % 2 else 'diamond', cut='round', bezel='gold', rim=0.4)


def bishop(P):
    # gold foot, fluted jade stem, a jewelled gold collar, the fluted turban, its crown band
    foot = fit(P, 0.0, 0.1, sigma=3.0)
    body = foot + [p for p in fit(P, 0.0, 0.77, sigma=1.5) if p[0] > foot[-1][0]]
    P.lathe(body, [(0.032, 'gold'), (0.455, 'body'), (0.56, 'gold'), (0.748, 'body'), (1.0, 'gold')])
    rope(P, 0.015, 0.015)
    for k in range(18):
        P.meridian(k * math.pi / 9, 0.12, 0.45, 'body', 0.008)
    for k in range(22):
        P.meridian(k * 2 * math.pi / 22, 0.575, 0.735, 'body', 0.015, proud=0.2)
    # the spire above the band, carved with twisting flutes, and the gold finial
    spire = fit(P, 0.765, 0.935, sigma=1.0, core=True)
    P.lathe(spire, [(1.0, 'body')], name='spire')
    for k in range(12):
        P.meridian(lambda h, k=k: k * math.pi / 6 + (h - 0.765) * 3.0, 0.77, 0.925, 'body', 0.006, body='spire')
    P.ring(0.938, 0.012, mat='gold', body='spire', r=0.02)
    P.lathe([(0.93, 0.0), (0.93, 0.02)] + P.fit(0.945, 1.0, core=True), [(1.0, 'gold')], name='finial')
    # four gold leaf frames round the spire's foot, a big stone in each, gold beads between
    top = P.r(0.755)
    def leaf(v):
        # a pointed leaf: round below, its tip at the top
        return math.sin(math.pi * (0.25 + 0.75 * v)) ** 0.6 if v < 0.999 else 0.0
    P.crown(0.745, 0.865, top * 0.98, top * 1.0, 4, 'gold', rim='gold', shape=leaf, width=2 * math.pi / 4 * 0.55,
            phase=math.pi / 4, flare=1.0, thick=0.01, gem='gem', gem_size=(0.6, 0.62))
    for k in range(4):
        phi = k * math.pi / 2
        R = P.r(0.78, 'spire') + 0.006
        P.gem_at(bl.Vector((R * math.sin(phi), -R * math.cos(phi), 0.78)), phi, 0.008, 0.008, 'gold', cut='round')
    # the necklace of stones round the stem, dipping at the front
    def neck(phi):
        return 0.25 - 0.07 * max(0.0, math.cos(phi))
    chain = []
    for j in range(73):
        phi = j * 2 * math.pi / 72
        Pn, N, _, _ = P.frame(neck(phi), phi)
        chain.append(Pn + N * 0.004)
    P.tube(chain, 'gold', 0.004)
    for k in range(16):
        phi = k * math.pi / 8
        P.gem(neck(phi), phi, 0.022, 0.022, 'emerald' if k % 2 == 0 else 'ruby', cut='round', bezel='gold', rim=0.35)
    for k in range(10):
        P.gem(P.seen(0.505), k * math.pi / 5, 0.022, 0.022, 'emerald' if k % 2 == 0 else 'ruby', cut='round',
              bezel='gold', rim=0.3)
    # the turban's jewel: a ruby over an amethyst in a gold mount, gold beads hanging below
    for h, r in ((0.608, 0.008), (0.59, 0.007), (0.575, 0.009)):
        P.gem(P.seen(h), 0.0, r, r, 'gold', cut='round', bezel=None)
    P.gem(P.seen(0.705), 0.0, 0.03, 0.036, 'gem', cut='oval', bezel='gold', rim=0.3)
    P.gem(P.seen(0.645), 0.0, 0.025, 0.032, 'amethyst', cut='oval', bezel='gold', rim=0.3)


def _bar(P, x0, x1, z0, z1, d, mat, bevel=0.006):
    """a bevelled gold bar in the picture plane (the cross's arms)"""
    V = [(x, y, z) for x in (x0, x1) for y in (-d, d) for z in (z0, z1)]
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    ob = P.add(bl.make('bar', V, F, [P.m(mat)], smooth=True))
    mod = ob.modifiers.new('bevel', 'BEVEL')
    mod.width, mod.segments, mod.harden_normals = bevel, 5, False
    return ob


def king(P):
    # gold rope foot, the carved drum, a cushion, the fluted column, the carved capital, a ring of
    # rubies, the jade bell, a gold ring, the ribbed onion dome and the gold cross
    foot = fit(P, 0.0, 0.1, sigma=3.0)
    body = foot + [p for p in fit(P, 0.0, 0.615, sigma=0.6) if p[0] > foot[-1][0]]
    P.lathe(body, [(0.012, 'gold'), (0.607, 'body'), (1.0, 'gold')])
    nf = 24 if P.side == 'w' else 12
    for k in range(nf):
        P.meridian(k * 2 * math.pi / nf, 0.31, 0.44, 'body', 0.008 if P.side == 'w' else 0.011, proud=0.35)
    if P.side == 'w':
        for k in range(28):
            P.meridian(k * math.pi / 14, 0.215, 0.255, 'gold', 0.003)
    # the gold rope round the foot's rim
    rope(P, 0.012, 0.012)
    # the onion dome above its gold ring: raised white lobes, each edged in a fine gold line
    dome = [(h, max(0.0, r - 0.018 * min(1.0, r / 0.06))) for h, r in fit(P, 0.62, 0.82, sigma=0.8)]
    P.lathe(dome, [(1.0, 'body')], name='dome')
    P.ring(0.618, 0.009, mat='gold', body='body')
    for k in range(16):
        P.meridian(k * math.pi / 8, 0.635, 0.81, 'body', 0.016, body='dome', proud=0.6)
        if P.side == 'w':
            P.meridian(k * math.pi / 8 + math.pi / 16, 0.64, 0.80, 'gold', 0.0025, body='dome')
    # the cross
    _bar(P, -0.0155, 0.0155, 0.80, 0.994, 0.015, 'gold', bevel=0.011)
    _bar(P, -0.067, 0.067, 0.899, 0.942, 0.0151, 'gold', bevel=0.011)
    # rubies round the ring under the bell, emeralds on the bell and the drum
    for k in range(14):
        P.gem(P.seen(0.507), k * math.pi / 7, 0.016, 0.016, 'gem', cut='round', bezel='gold', rim=0.3, rise=0.12)
    for k in range(6):
        P.gem(P.seen(0.575), k * math.pi / 3 + math.pi / 6, 0.016, 0.02, 'emerald', cut='oval', bezel='gold')
    if P.side == 'w':
        # the carving: green jade leaves and gold scrolls on the drum, scrolls on the band and capital
        pal = dict(PALETTE['w'], green=[(40, 110, 50), (30, 80, 40), (70, 150, 90)])
        P.relief(pal, 'green', (0.05, 0.205, -0.3, 0.3), 'green', depth=0.008, repeat=2, min_px=20)
        P.wire(P.lines(pal, ['gold', 'dark'], (0.05, 0.205, -0.3, 0.3), min_px=8), 'gold', radius=0.0028, repeat=2)
        P.wire(P.lines(pal, ['gold', 'dark'], (0.26, 0.305, -0.2, 0.2), min_px=6), 'gold', radius=0.0025, repeat=2)
        P.wire(P.lines(pal, ['gold', 'dark'], (0.445, 0.495, -0.25, 0.25), min_px=6), 'gold', radius=0.0025, repeat=2)
    else:
        # the green king: carved leaves with ruby berries on the drum, gold drops under the ring,
        # gold teeth under the jewel ring
        for k in range(6):
            phi = k * math.pi / 3
            for d in (-0.16, 0.16):
                P.gem(P.seen(0.155), phi + d, 0.026, 0.042, 'body', cut='oval', bezel=None, rise=0.5)
            P.gem(P.seen(0.118), phi - 0.045, 0.014, 0.014, 'ruby', cut='round', bezel=None)
            P.gem(P.seen(0.118), phi + 0.045, 0.014, 0.014, 'ruby', cut='round', bezel=None)
            P.gem(P.seen(0.565), phi + math.pi / 6, 0.016, 0.022, 'gold', cut='oval', bezel=None)
        for k in range(16):
            P.gem(P.seen(0.47), k * math.pi / 8, 0.009, 0.016, 'gold', cut='oval', bezel=None)
            pass


def _gold(pic, c_min=40.0, min_area=0.0004):
    """the picture's gold on the horse (bridle, browband, mane plume): strongly coloured gold-hued
    pixels in pieces big enough to be a part"""
    import cv2
    import numpy as np
    L = pic.lab()
    a, b = L[..., 1] - 128.0, L[..., 2] - 128.0
    hue = np.degrees(np.arctan2(b, a))
    m = ((np.hypot(a, b) > c_min) & (hue > 40) & (hue < 95) & (pic.dmask > 0)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    keep = np.zeros(n, bool)
    keep[1:] = st[1:, cv2.CC_STAT_AREA] >= min_area * m.size
    return keep[lab].astype(np.uint8)


# the knights' parts read off their ruler sheets: (axis px, foot row, px a height), collar height
# and radius, the bridle's straps and the browband's stones (picture pixels)
_KN = {'w': dict(ruler=(585, 1921, 1878.0), collar=(0.232, 0.178), plinth=0.03,
                 straps=[[(215, 578), (300, 590), (350, 606), (440, 548), (520, 528), (600, 482), (640, 440)],
                         [(560, 395), (612, 440), (625, 600), (590, 720), (570, 745)],
                         [(440, 410), (510, 365), (580, 330)]],
                 stones=[(515, 320), (490, 360)]),
       'b': dict(ruler=(558, 1925, 1885.0), collar=(0.212, 0.172), plinth=0.05,
                 straps=[[(225, 625), (330, 680), (470, 610), (590, 535), (640, 520)],
                         [(620, 520), (612, 650), (575, 770)],
                         [(410, 470), (480, 420), (560, 400)]],
                 stones=[(485, 410)])}


def knight(P):
    K = _KN[P.side]
    ax, foot, px = K['ruler']

    def hp(pts):
        return [((x - ax) / px, (foot - y) / px) for x, y in pts]
    hc, RC = K['collar']
    # the turned foot: gold plinth, jade bell with a gold line
    base = fit(P, 0.0, hc - 0.02, sigma=1.0)
    P.lathe(base, [(K['plinth'], 'gold'), (0.108, 'body'), (0.116, 'gold'), (1.0, 'body')])
    # the horse: TRELLIS's sculpt of the picture (free, on our CPU), stood in the jade collar
    ob = P.tripo(cut=hc - 0.015, turned=False, iters=2, soft=30, yaw=float(os.environ['YAW']) if os.environ.get('YAW') else _KYAW.get(P.side))
    P.vgild(ob, palette=PALETTE[P.side], sat=0.3 if P.side == 'w' else 0.2)
    # the jewelled jade collar round the horse's chest, a gold pendant under it
    P.ring(hc, 0.046, mat='body', shape='round', r=RC)
    for k in range(8):
        phi = k * math.pi / 4
        R = RC + 0.016
        P.gem_at(bl.Vector((R * math.sin(phi), -R * math.cos(phi), hc)), phi, 0.018, 0.018,
                 'emerald' if k == 0 else 'gem', cut='round', bezel='gold')
    P.gem(P.seen(0.15), 0.0, 0.035, 0.04, 'gold', cut='round', bezel=None)
    # the gold bridle, and the browband's stones
    P.wire([hp(l) for l in K['straps']], 'gold', 0.006, onto='tripo', repeat=1)
    for x, y in K['stones']:
        (hx, hh), = hp([(x, y)])
        P.gem_at(bl.Vector((hx, -0.075, hh)), 0.0, 0.018, 0.02, 'amethyst' if P.side == 'b' else 'gem', cut='oval',
                 bezel='gold')


MODELS = {'n': knight, 'k': king, 'q': queen, 'b': bishop, 'r': rook, 'p': pawn}
