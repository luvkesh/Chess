"""Light and Void, sculpted (build as: build.py lumen1 lumen=lumen_sculpt): ivory and gold against midnight enamel with blue light. Each piece
is a true 3D shape made from its own hero picture (pics/lumen/<side>-<type>.jpg, from the user's
board picture of 2026-11-12, be5ce42b) and painted from it: see sculpt.py."""
import hero
from sets import lumen

SCULPT = True
SIDED = set('kqbnrp')
# every piece stands as its picture shows it: the set faces the viewer in the game (face: 'viewer'
# in src/pieces3d.js), so the knights show their flanks, as on the owner's board
TURN = {}
LOOK = {
    'w': {'wb': (1.05, 1.0, 0.96), 'body': (0.3, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.36,
          'classify': {'gold_sat': 0.5, 'gold_val': 0.45}},
    'b': {'body': (0.3, 0.0), 'gold': 'gold', 'gem': 'gem', 'gold_tone': None, 'emit': 0.3,
          'classify': {'gold_sat': 0.5, 'gold_val': 0.45}},
}


def refs():
    return hero.refs(hero.pics('lumen'), lumen.HEIGHTS)


# what each piece is, for the pictures of its back and sides (see sculpt.view)
WORDS = {
    'w': {'k': 'chess king, tall figure in a high-collared ivory cape with gold trim, helmet with a golden halo crown, glowing amber light',
          'q': 'chess queen, ivory hourglass body with gold trim, open crown of pointed petals round a glowing amber crystal',
          'b': 'chess bishop, ivory flame-shaped body with gold trim, glowing amber diamond in its heart',
          'n': 'chess knight, ivory horse head with a swept mane, gold trim, glowing amber eyes',
          'r': 'chess rook, ivory round tower with battlements, gold trim, glowing amber slots',
          'p': 'chess pawn, a pearl ball on an ivory and gold pedestal, glowing amber diamond'},
    'b': {'k': 'chess king, tall figure in a high-collared midnight blue cape with gold trim, dark helmet with a halo crown, glowing blue light',
          'q': 'chess queen, black enamel hourglass body with gold trim, open crown of pointed petals round a glowing blue crystal',
          'b': 'chess bishop, black enamel flame-shaped body with gold trim, glowing blue diamond in its heart',
          'n': 'chess knight, black enamel horse head with a swept mane, gold trim, glowing blue eyes',
          'r': 'chess rook, black enamel round tower with gold battlements, glowing blue slots',
          'p': 'chess pawn, a dark pearl ball on a black enamel pedestal, glowing blue light'},
}


# ------------------------------------------------------------------ modelled pieces (crisp, turned)
import numpy as np  # noqa: E402
import turn  # noqa: E402

# the design's materials, BGR: glazed ivory or midnight enamel, polished gold, and the light inside
# (amber for Light, blue for Void). The light's hue sits outside LOOK's gold band so the build
# makes it glow, not shine as metal.
PALETTE = {'w': [(226, 234, 240), (80, 178, 236), (40, 150, 255), (0, 70, 200)],
           'b': [(40, 24, 16), (70, 140, 205), (255, 190, 90), (210, 85, 10)]}
# glazed body, polished gold (metal), and light shining by its own colour from rim to heart
MATERIALS = {s: [turn.mat(p[0], (0.08, 0.0), wear=0.5), turn.mat(p[1], (0.3, 1.0), glow=0.18, wear=0.5),
                 turn.mat(p[2], (0.3, 0.0), glow=0.85, rim=p[3], wear=0)] for s, p in PALETTE.items()}
for _s in LOOK:
    LOOK[_s]['classify'] = {'gold': (21, 40), 'gold_sat': 0.5, 'gold_val': 0.45}
    LOOK[_s]['gem_glow'] = 0.95
    LOOK[_s]['gem'] = (0.3, 0.0)


def teardrop(S, phi0, h0, h1, w):
    """the design's drop window on the face at angle phi0, from h0 to h1: a round bulb at the
    foot drawn up into a thin stem with a small knob at its top; w the bulb's half-angle"""
    L = h1 - h0
    t = (S.h - h0) / L
    dp = np.abs(np.angle(np.exp(1j * (S.phi - phi0))))
    rr = S.rho.clip(0.05)
    x = dp * rr                                  # across the face, in heights
    bulb = (x / (w * 0.2)) ** 2 + ((t - 0.17) / 0.17) ** 2 < 1
    cone = (t > 0.17) & (t < 0.42) & (x < w * 0.2 * (1 - (t - 0.17) / 0.25 * 0.75))
    stem = (t >= 0.42) & (t < 0.86) & (x < w * 0.05)
    knob = (x / (w * 0.085)) ** 2 + ((t - 0.88) / 0.06) ** 2 < 1
    return bulb | cone | stem | knob


def rook(r, side='w'):
    """the design's rook: a round plinth with gold rims, a waisted tower ribbed with six square
    pilasters that step out at their feet, light leaking up beside them, a lit drop window in
    each panel and a lit sill under the front one, an overhanging crown band with small lit
    arches, and six merlons round a lit well (Void's crown and ribs are bronze)"""
    S = turn.Shape(0.31)
    # read off the design's outline (turn.trace): plinth 0.296 wide to its front face's top,
    # tower from 0.26 to 0.19 at the waist with the ribs standing out to it, crown 0.262
    BODY = [(0.17, 0.236), (0.26, 0.232), (0.32, 0.226), (0.4, 0.193), (0.5, 0.17), (0.6, 0.166), (0.66, 0.169), (0.69, 0.18)]
    S.lathe([(0.0, 0.272), (0.012, 0.29), (0.13, 0.296), (0.145, 0.288), (0.16, 0.262)] + BODY +
            [(0.71, 0.215), (0.735, 0.258), (0.75, 0.262), (0.97, 0.262)])
    body_r = np.interp(S.h, *zip(*BODY))
    tower = (S.h > 0.16) & (S.h < 0.7)
    gold = (S.h > 0.11) & (S.h < 0.122) | (S.h > 0.03) & (S.h < 0.04)
    S.paint(gold, 1)
    # six pilasters between the panels: square in section, stepping out at the foot
    rib_w = 0.034                                        # half-width across the face, heights
    step = np.interp(S.h, [0.16, 0.25, 0.27, 0.7], [0.058, 0.058, 0.026, 0.026])
    for k in range(6):
        p0 = np.radians(60 * k + 30)
        dp = np.abs(np.angle(np.exp(1j * (S.phi - p0))))
        x = dp * S.rho.clip(0.05)
        rib = (x < rib_w) & (S.rho < body_r + step) & tower
        S.add(rib)
        if side == 'b':
            S.paint(rib & (x > rib_w - 0.007) & (S.rho > body_r), 1)
        # light leaking up beside the pilaster: a lit slit on each side, longer at the foot
        top = 0.42 if k % 3 else 0.34
        slit = (x > rib_w) & (x < rib_w + 0.011) & (S.h > 0.19) & (S.h < top + 0.04)
        S.cut(slit & (S.rho > body_r - 0.014))
        S.paint(slit, 2, glow=True)
    # a lit drop window in every panel, a lit sill under each
    for k in range(6):
        d = teardrop(S, np.radians(60 * k), 0.26, 0.64, 0.24)
        S.cut(d & (S.rho > body_r - 0.012))
        S.paint(d, 2, glow=True)
        dp = np.abs(np.angle(np.exp(1j * (S.phi - np.radians(60 * k)))))
        sill = (dp * S.rho.clip(0.05) < 0.042) & (S.h > 0.18) & (S.h < 0.215)
        S.cut(sill & (S.rho > body_r - 0.01))
        S.paint(sill, 2, glow=True)
    # the crown: an overhanging band, small lit arches round it, a lit well inside
    band = S.h > 0.7
    if side == 'b':
        S.paint(band, 1)
    well = (S.rho < 0.205) & (S.h > 0.84)
    S.cut(well)
    S.paint((S.rho < 0.22) & (S.h > 0.82), 2, glow=True)
    for k in range(6):
        d = teardrop(S, np.radians(60 * k), 0.76, 0.86, 0.16)
        S.cut(d & (S.rho > 0.255))
        S.paint(d, 2, glow=True)
    # six merlons, one facing the player
    S.cut(S.ring(6, np.radians(24), np.radians(30)) & (S.h > 0.895))
    return S


def queen(r, side='w'):
    """the design's queen: a tall round plinth, a slim waist lit up its front, six curved blades
    sweeping up from the plinth and flaring into a crown of pointed petals, gold along their
    edges, a front petal holding a big lit gem over a lit chevron, and a tall crystal standing
    in the crown"""
    S = turn.Shape(0.28)
    front = lambda w: np.abs(np.angle(np.exp(1j * S.phi))) * S.rho.clip(0.03) < w   # noqa: E731
    # the plinth, gold rims top and foot, and the waisted core on it
    S.lathe([(0.0, 0.212), (0.008, 0.222), (0.158, 0.226), (0.17, 0.216), (0.176, 0.19), (0.18, 0.15),
             (0.23, 0.1), (0.3, 0.075), (0.4, 0.06), (0.5, 0.062), (0.6, 0.08), (0.68, 0.105),
             (0.74, 0.115), (0.78, 0.095), (0.8, 0.06)])
    S.paint((S.h > 0.148) & (S.h < 0.16), 1)
    S.paint((S.h > 0.03) & (S.h < 0.038), 1)
    # the core's front glows: a lit column up the waist
    col = front(0.016) & (S.h > 0.2) & (S.h < 0.52) & (S.rho > 0.04)
    S.paint(col, 2, glow=True)
    # six blades: curved shells, wide at the foot, narrow at the waist, flaring into petals
    H = [0.17, 0.24, 0.31, 0.4, 0.48, 0.56, 0.64, 0.72, 0.78, 0.83, 0.87]
    Ro = [0.215, 0.2, 0.16, 0.125, 0.11, 0.122, 0.15, 0.18, 0.215, 0.235, 0.235]
    Wd = [25, 25, 23, 19, 17, 17, 19, 21, 17, 8, 0.5]
    ro = np.interp(S.h, H, Ro)
    half = np.radians(np.interp(S.h, H, Wd))
    thick = 0.026
    for k in range(6):
        p0 = np.radians(60 * k + 30)
        dp = np.abs(np.angle(np.exp(1j * (S.phi - p0))))
        bow = 0.018 * (dp / np.maximum(half, 1e-3)) ** 2
        blade = (dp < half) & (S.rho < ro - bow) & (S.rho > ro - bow - thick) & (S.h > 0.17) & (S.h < 0.87)
        S.add(blade)
        S.paint(blade & (dp > half - np.radians(3.2)), 1)
        if side == 'b':
            S.paint(blade & (S.h > 0.7), 1)       # Void's crown petals are bronze
        S.add((dp < np.radians(3)) & (S.rho < ro - 0.01) & (S.h > 0.17) & (S.h < 0.74))
    # the inner crown: six shorter petals between the blades, the front one holding the gem
    H2 = [0.58, 0.66, 0.74, 0.82, 0.87]
    R2 = [0.1, 0.13, 0.16, 0.19, 0.2]
    W2 = [14, 16, 17, 10, 0.5]
    ri = np.interp(S.h, H2, R2)
    hi = np.radians(np.interp(S.h, H2, W2))
    for k in range(6):
        dp = np.abs(np.angle(np.exp(1j * (S.phi - np.radians(60 * k)))))
        pet = (dp < hi) & (S.rho < ri) & (S.rho > ri - 0.024) & (S.h > 0.58) & (S.h < 0.83)
        S.add(pet)
        S.paint(pet & (dp > hi - np.radians(3)), 1)
        if side == 'b':
            S.paint(pet & (S.h > 0.72), 1)
    # small leaf points flaring out between the blades' tips: the crown's outer ring
    H3 = [0.7, 0.76, 0.81, 0.85]
    R3 = [0.16, 0.2, 0.225, 0.235]
    W3 = [7, 8, 5, 0.5]
    r3 = np.interp(S.h, H3, R3)
    w3 = np.radians(np.interp(S.h, H3, W3))
    for k in range(6):
        for off in (-14, 14):
            dp = np.abs(np.angle(np.exp(1j * (S.phi - np.radians(60 * k + off)))))
            leaf = (dp < w3) & (S.rho < r3) & (S.rho > r3 - 0.02) & (S.h > 0.7) & (S.h < 0.85)
            S.add(leaf)
            S.paint(leaf, 1 if side == 'b' else 0)
            S.paint(leaf & (dp > w3 - np.radians(2.5)), 1)
    # the big gem on the front petal, a lit chevron under it, and small gems down the waist
    x = np.abs(np.angle(np.exp(1j * S.phi))) * S.rho.clip(0.03)
    gem = (x / 0.045 + np.abs(S.h - 0.69) / 0.075 < 1) & (S.rho < 0.2) & (S.rho > 0.05)
    S.add(gem & (S.rho < np.interp(S.h, H2, R2) + 0.02))
    S.paint(gem, 2, glow=True)
    chev = (x < 0.03 * (1 - np.abs(S.h - 0.57) / 0.05).clip(0)) & (S.h > 0.53) & (S.h < 0.61) & (S.rho < 0.12)
    S.add(chev)
    S.paint(chev, 2, glow=True)
    for hc, sz in ((0.235, 0.035), (0.17, 0.022)):
        g = (x / (sz * 0.6) + np.abs(S.h - hc) / sz < 1) & (S.rho < np.interp(S.h, [0.15, 0.2, 0.3], [0.17, 0.125, 0.1]))
        S.add(g)
        S.paint(g, 2, glow=True)
    # the crystal: a tall six-sided double point standing in the crown
    up = np.interp(S.h, [0.68, 0.85, 1.0], [0.0, 0.1, 0.0])
    hexr = S.rho * np.cos(np.mod(S.phi, np.pi / 3) - np.pi / 6) / np.cos(np.pi / 6)
    crystal = (hexr < up) & (S.h > 0.7) & (S.h < 1.0)
    S.add(crystal)
    S.paint(crystal, 2, glow=True)
    return S


def pawn(r, side='w'):
    """the design's pawn: a broad plinth (polished gold for Light, enamel with gold rims for Void),
    a bell with a lit diamond on its front, and a glossy orb with a lit visor and gold studs
    (Light), or a disc collar, a neck and an orb with a lit eye (Void). Widths read off the
    design's outline (turn.trace)."""
    S = turn.Shape(0.42)
    if side == 'w':
        prof = [(0.0, 0.37), (0.012, 0.385), (0.18, 0.388), (0.19, 0.378), (0.205, 0.378), (0.25, 0.381),
                (0.28, 0.37), (0.31, 0.345), (0.36, 0.305), (0.41, 0.255), (0.46, 0.212), (0.51, 0.19),
                (0.545, 0.19), (0.56, 0.18), (0.58, 0.14), (0.62, 0.14)]
        c, R = 0.765, 0.235
        S.paint(S.h < 0.19, 1)
    else:
        prof = [(0.0, 0.3), (0.012, 0.312), (0.2, 0.315), (0.215, 0.31), (0.3, 0.306), (0.32, 0.29),
                (0.34, 0.262), (0.4, 0.25), (0.42, 0.215), (0.46, 0.165), (0.5, 0.14), (0.55, 0.118),
                (0.58, 0.14), (0.6, 0.182), (0.63, 0.184), (0.65, 0.17), (0.67, 0.12), (0.72, 0.12)]
        c, R = 0.837, 0.163
    S.lathe(prof)
    bell = np.interp(S.h, *zip(*prof))
    if side == 'w':
        S.paint(S.h < 0.19, 1)
        S.paint((S.h > 0.2) & (S.h < 0.25), 0)
    else:
        S.paint((S.h > 0.19) & (S.h < 0.2) | (S.h > 0.03) & (S.h < 0.04) | (S.h > 0.6) & (S.h < 0.64) & (S.rho > 0.16), 1)
    S.add(np.hypot(S.rho, S.h - c) < R)
    x = np.abs(np.angle(np.exp(1j * S.phi)))           # angle from the front
    if side == 'w':
        hv = c - 0.012
        visor = (x < np.radians(48)) & (np.abs(S.h - hv) < 0.032) & (np.hypot(S.rho, S.h - c) > R - 0.02)
        S.cut(visor)
        S.paint(visor | (x < np.radians(50)) & (np.abs(S.h - hv) < 0.036), 2, glow=True)
        for side_ in (np.pi / 2, -np.pi / 2):
            d = np.abs(np.angle(np.exp(1j * (S.phi - side_))))
            stud = (d < np.radians(16)) & (np.abs(S.h - hv) < 0.037) & (S.rho < R + 0.02)
            S.add(stud)
            S.paint(stud & (S.rho > R - 0.01), 1)
    else:
        el = (x / 0.36) ** 2 + ((S.h - c) / 0.05) ** 2 < 1
        S.paint(el & (np.hypot(S.rho, S.h - c) > R - 0.03), 2, glow=True)
    # a lit diamond on the bell's front, one on the plinth
    xs = x * S.rho.clip(0.05)
    for hc, sz in (((0.4, 0.06), (0.1, 0.05)) if side == 'w' else ((0.45, 0.045), (0.1, 0.045))):
        g = (xs / (sz * 0.6) + np.abs(S.h - hc) / sz < 1) & (S.rho < bell + 0.012) & (np.cos(S.phi) > 0)
        S.add(g)
        S.paint(g, 2, glow=True)
    return S


def bishop(r, side='w'):
    """the design's bishop: a round plinth with gold rims and a tall flame-shaped body closing to
    a point, cut down its front to a lit core with a big lit gem and a lit stem, gold along the
    opening's lips and along the seams of the flame's petals"""
    S = turn.Shape(0.28)
    FL = [(0.18, 0.2), (0.24, 0.18), (0.3, 0.15), (0.36, 0.125), (0.42, 0.1), (0.48, 0.088), (0.56, 0.1),
          (0.64, 0.13), (0.7, 0.14), (0.76, 0.128), (0.82, 0.1), (0.88, 0.06), (0.94, 0.035), (1.0, 0.004)]
    S.lathe([(0.0, 0.22), (0.01, 0.232), (0.16, 0.234), (0.172, 0.225), (0.18, 0.2)] + FL)
    fl = np.interp(S.h, *zip(*FL))
    S.paint((S.h > 0.148) & (S.h < 0.16) | (S.h > 0.03) & (S.h < 0.04), 1)
    x = np.abs(np.angle(np.exp(1j * S.phi))) * S.rho.clip(0.03)
    front = np.cos(S.phi) > 0
    # the opening down the front: widest round the gem, closing at both ends
    w = np.interp(S.h, [0.24, 0.32, 0.5, 0.63, 0.76, 0.84], [0.0, 0.024, 0.03, 0.05, 0.025, 0.0])
    slot = front & (x < w) & (S.rho > 0.07)
    S.cut(slot)
    S.paint(front & (x < w + 0.004) & (S.rho < 0.075) & (S.h > 0.2) & (S.h < 0.86), 2, glow=True)
    S.paint(front & (x >= w) & (x < w + 0.011) & (S.h > 0.2) & (S.h < 0.87) & (S.rho > fl - 0.03), 1)
    # the petals' seams: grooves with gold in them, curving up toward the tip
    for p0 in (70, 140, 220, 290):
        tw = np.radians(p0 + np.sign(180 - p0) * 25 * np.clip((S.h - 0.3) / 0.6, 0, 1) ** 2)
        dp = np.abs(np.angle(np.exp(1j * (S.phi - tw)))) * S.rho.clip(0.03)
        seam = (dp < 0.008) & (S.h > 0.2) & (S.h < 0.9) & (S.rho > fl - 0.008)
        S.cut(seam)
        S.paint((dp < 0.012) & (S.h > 0.2) & (S.h < 0.9), 1)
    # two proud petals curling round the sides, gold along their edges
    PH = [0.18, 0.27, 0.4, 0.47, 0.56, 0.64, 0.7, 0.76, 0.82]
    PR = [0.21, 0.19, 0.12, 0.103, 0.115, 0.15, 0.16, 0.15, 0.12]
    PW = [30, 34, 34, 34, 36, 34, 28, 16, 0.5]
    pr = np.interp(S.h, PH, PR)
    pw = np.radians(np.interp(S.h, PH, PW))
    for p0 in (95, -95):
        dp = np.abs(np.angle(np.exp(1j * (S.phi - np.radians(p0)))))
        pet = (dp < pw) & (S.rho < pr) & (S.rho > pr - 0.03) & (S.h > 0.18) & (S.h < 0.82)
        S.add(pet)
        S.paint(pet & (dp > pw - np.radians(4.5)), 1)
    if side == 'b':
        S.paint(S.h > 0.88, 1)
    # the big gem in the opening, the stem under it and a small knob at its foot
    gem = (x / 0.046 + np.abs(S.h - 0.62) / 0.1 < 1) & (S.rho < 0.135)
    stem = (x < 0.01) & (S.h > 0.3) & (S.h < 0.53) & (S.rho < 0.095)
    knob = (x / 0.02 + np.abs(S.h - 0.29) / 0.03 < 1) & (S.rho < 0.14)
    for g in (gem, stem, knob):
        S.add(g & front)
        S.paint(g & front, 2, glow=True)
    return S


MODELS = {'wr': rook, 'br': lambda r: rook(r, 'b'), 'wq': queen, 'bq': lambda r: queen(r, 'b'),
          'wp': pawn, 'bp': lambda r: pawn(r, 'b'), 'wb': bishop, 'bb': lambda r: bishop(r, 'b')}


def refs():  # noqa: F811
    return hero.refs(hero.pics('lumen'), lumen.HEIGHTS)
