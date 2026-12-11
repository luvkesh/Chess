"""Maharaja's Jade modelled in Blender (bl.py) to the design the owner chose (4 Dec 2026):
white jade and deep green jade, polished gold, rubies and emeralds. Cut-outs in pics/maharaja-ref
are cut from the approved design pictures (pics/maharaja).
  /opt/bv/bin/python tools/model/bl.py maharaja_bl OUT.jpg r w"""
import math

import bl

PICS = 'tools/model/pics/maharaja-ref'
TILT = 6.0

_WJADE = bl.mat((205, 222, 232), 0.18, coat=0.6,
                veins={'colour': (170, 200, 215), 'scale': 0.3, 'width': 0.015, 'amount': 0.35, 'warp': 0.4})
_GJADE = bl.mat((40, 90, 20), 0.15, coat=0.7,
                veins={'colour': (70, 140, 50), 'scale': 0.3, 'width': 0.015, 'amount': 0.45, 'warp': 0.4})
_GOLD = bl.mat((50, 165, 230), 0.22, 1.0)
_RUBY = bl.gem((35, 25, 160))
_EMER = bl.gem((110, 140, 20))
_AGATE = bl.mat((60, 75, 95), 0.2, coat=0.6)
_ENAMEL = bl.mat((12, 6, 70), 0.4, coat=0.3)
_CORAL = bl.gem((30, 50, 200))
_AMETH = bl.gem((120, 40, 90))
_DIAM = bl.gem((235, 235, 230), ior=2.4)
MATS = {'w': {'body': _WJADE, 'gold': _GOLD, 'gem': _RUBY, 'emerald': _EMER, 'agate': _AGATE, 'diamond': _DIAM, 'enamel': _ENAMEL, 'ruby': _CORAL, 'amethyst': _AMETH},
        'b': {'body': _GJADE, 'gold': _GOLD, 'gem': _RUBY, 'emerald': _EMER, 'agate': _AGATE, 'diamond': _DIAM, 'enamel': _ENAMEL, 'ruby': _CORAL, 'amethyst': _AMETH}}
PALETTE = {'w': {'gold': [(40, 150, 220), (30, 110, 180), (90, 200, 240)], 'body': [(215, 225, 232), (180, 195, 205)],
                 'gem': [(35, 30, 160)], 'dark': [(30, 30, 30)]},
           'b': {'gold': [(40, 150, 220), (30, 110, 180), (90, 200, 240)], 'body': [(40, 90, 20), (70, 130, 40)],
                 'gem': [(35, 30, 160)], 'dark': [(10, 20, 10)]}}


PH, PW = -0.12, 0.85
SHRINK = 0.0045


def fit(P, h0, h1, sigma=3.0, **kw):
    """P.fit, a hair slimmer (the render's soft edge reads a pixel wide) and smoothed so a jpeg's
    row steps do not turn into rings"""
    from scipy.ndimage import gaussian_filter1d
    prof = P.fit(h0, h1, **kw)
    hs = [h for h, _ in prof]
    rs = gaussian_filter1d([r for _, r in prof], sigma, mode='nearest')
    return [(h, max(0.0, r - SHRINK)) for h, r in zip(hs, rs)]


def rook(P):
    # foot with its gold band, the fluted collar, the ruby ring, the tower, the gold rim
    body = fit(P, 0.0, 0.81)
    P.lathe(bl.groove(body, 0.03, 0.006, 0.004),
            [(0.035, 'gold'), (0.15, 'body'), (0.158, 'gold'), (0.232, 'body'), (0.24, 'gold'), (0.785, 'body'),
             (0.81, 'gold')])
    top = P.r(0.80)

    def bud(v):
        # a lotus bud: straight sides, then a round shoulder to a soft point
        return max(0.0, 1 - max(0.0, (v - 0.45) / 0.55) ** 1.6) ** 0.7
    # six lotus-bud battlements leaning out a little
    P.crown(0.80, 0.965, top * 0.98, top * 1.3, 6, 'body', rim=None, shape='arch', width=2 * math.pi / 6 * PW,
            thick=0.05, phase=PH, flare=2.0)
    for k in range(6):
        phi = PH + k * math.pi / 3
        R = top * 1.17
        P.gem_at(bl.Vector((R * math.sin(phi), -R * math.cos(phi), 0.958)), phi, 0.024, 0.024, 'gem', cut='round')
    # the stones: emeralds round the fluted collar, rubies on the ring, ruby-emerald drops under the rim
    for k in range(6):
        phi = k * math.pi / 3
        P.gem(P.seen(0.19), phi, 0.03, 0.035, 'emerald', bezel='gold')
        P.gem(P.seen(0.30), phi + math.pi / 6, 0.017, 0.017, 'gem', cut='round', bezel=None)
        P.gem(P.seen(0.72), phi, 0.03, 0.045, 'emerald', cut='kite', bezel='gold')


def pawn(P):
    # gold foot, jade bell and stem, gold jewelled collar, agate ring, round head, gold cup, ruby
    body = fit(P, 0.0, 0.63, sigma=1.2)
    P.lathe(bl.groove(body, 0.035, 0.006, 0.004),
            [(0.05, 'gold'), (0.16, 'body'), (0.17, 'gold'), (0.205, 'body'), (0.225, 'agate'), (0.555, 'body'),
             (0.60, 'gold'), (1.0, 'agate')])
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
    body = fit(P, 0.0, 0.79, sigma=1.5)
    P.lathe(bl.groove(body, 0.02, 0.006, 0.004),
            [(0.035, 'gold'), (0.112, 'body'), (0.12, 'gold'), (0.49, 'body'), (0.512, 'gold'), (0.755, 'body'),
             (0.762, 'gold'), (0.782, 'enamel'), (1.0, 'gold')])
    # carved flutes up the waist and round the cup
    for k in range(16):
        P.meridian(k * math.pi / 8, 0.13, 0.48, 'body', 0.008)
    for k in range(24):
        P.meridian(k * math.pi / 12, 0.63, 0.75, 'body', 0.006)
    # the crown: a white dome with gold ribs inside eight ruby-enamel points with gold rims
    top = P.r(0.785)
    dome = [(0.78, top * 0.75), (0.82, top * 0.68), (0.86, top * 0.45), (0.885, top * 0.15), (0.89, 0.0)]
    P.lathe(dome, [(1.0, 'body')], name='dome')
    for k in range(8):
        P.meridian(k * math.pi / 4 + math.pi / 8, 0.79, 0.885, 'gold', 0.004, body='dome')
    P.crown(0.782, 0.895, top * 0.96, top * 1.6, 8, 'enamel', rim='gold', shape='flame', width=2 * math.pi / 8 * 0.8,
            flare=1.3, thick=0.012)
    for k in range(8):
        phi = k * math.pi / 4
        R = top * 1.6
        P.gem_at(bl.Vector((R * math.sin(phi), -R * math.cos(phi), 0.895)), phi, 0.012, 0.012, 'gold', cut='round')
    fin = [(0.885, 0.0), (0.885, 0.015)] + P.fit(0.89, 1.0, core=True)
    P.lathe(fin, [(0.925, 'gold'), (0.965, 'gem'), (1.0, 'gold')], name='finial')
    # stones: the emerald medallion at the front, rubies round the swell, the collar's rubies and
    # emeralds, small stones round the crown band
    P.gem(P.seen(0.155), 0.0, 0.03, 0.03, 'emerald', cut='round', bezel='gold', rim=0.5, upright=0.6)
    for phi in (-0.35, 0.35):
        P.gem(P.seen(0.155), phi, 0.018, 0.022, 'emerald', cut='oval', bezel='gold', upright=0.6)
    for k in range(6):
        P.gem(P.seen(0.235), k * math.pi / 3 + math.pi / 6, 0.018, 0.02, 'gem', cut='oval', bezel='gold', upright=0.5)
        P.gem(P.seen(0.555), k * math.pi / 3, 0.02, 0.024, 'gem', cut='oval', bezel='gold')
    for k in range(8):
        P.gem(P.seen(0.50), k * math.pi / 4 + math.pi / 8, 0.016, 0.016, 'emerald', cut='round', bezel='gold')
    for k in range(18):
        P.gem(0.772, k * math.pi / 9, 0.008, 0.008, 'gem' if k % 2 else 'diamond', cut='round', bezel='gold', rim=0.4)


def bishop(P):
    # gold foot, fluted jade stem, a jewelled gold collar, the fluted turban, its crown band
    body = fit(P, 0.0, 0.77, sigma=1.5)
    P.lathe(bl.groove(body, 0.015, 0.006, 0.004),
            [(0.032, 'gold'), (0.455, 'body'), (0.56, 'gold'), (0.748, 'body'), (1.0, 'gold')])
    for k in range(18):
        P.meridian(k * math.pi / 9, 0.12, 0.45, 'body', 0.008)
    for k in range(24):
        P.meridian(k * math.pi / 12, 0.57, 0.745, 'body', 0.007)
    # the spire above the band and the gold finial
    spire = fit(P, 0.765, 0.935, sigma=1.0, core=True)
    P.lathe(spire, [(1.0, 'body')], name='spire')
    P.lathe([(0.93, 0.0), (0.93, 0.02)] + P.fit(0.935, 1.0, core=True), [(1.0, 'gold')], name='finial')
    # four gold leaf frames round the spire's foot, a stone in each
    top = P.r(0.755)
    P.crown(0.75, 0.865, top * 0.86, top * 0.98, 4, 'gold', rim='gold', shape='arch', width=2 * math.pi / 4 * 0.42,
            phase=math.pi / 4, flare=1.0, thick=0.01, gem='gem', gem_size=(0.6, 0.6))
    # the necklace of stones round the stem, dipping at the front
    for k in range(14):
        phi = k * math.pi / 7
        h = 0.175 - 0.035 * math.cos(phi) * (1 if abs(math.sin(phi)) < 0.99 else 0)
        P.gem(P.seen(h), phi, 0.02, 0.02, 'emerald' if k % 2 == 0 else 'ruby', cut='round', bezel='gold', rim=0.35)
    for k in range(10):
        P.gem(P.seen(0.505), k * math.pi / 5, 0.022, 0.022, 'emerald' if k % 2 == 0 else 'ruby', cut='round',
              bezel='gold', rim=0.3)
    # the turban's jewel: a ruby over an amethyst, set in gold
    P.gem(P.seen(0.722), 0.0, 0.026, 0.03, 'ruby', cut='oval', bezel='gold', rim=0.35)
    P.gem(P.seen(0.655), 0.0, 0.024, 0.032, 'amethyst', cut='oval', bezel='gold', rim=0.35)


MODELS = {'q': queen, 'b': bishop, 'r': rook, 'p': pawn}
