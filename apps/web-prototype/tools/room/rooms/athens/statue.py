"""The stoa's sculpture.   Run with Blender's Python: statue.py OUT HEADM.npz [athena,leg,owl]
    athena.part   the goddess in gold and ivory: helmet with three crests, Victory on her hand (her shield: ../athens.js)
    leg.part      a leg of the table: a lion's paw in bronze, growing up into a scroll of leaves
    owl.part      the owl on its column
Each faces +z with its foot at y = 0; units are the room's."""
import math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '..', '..')]
import carve
import parts as P
import sdf as S
from carve import mirrored
from sdf import f32, smin, smax, step

STUFFS = ['clay', 'gloss', 'bronze', 'gold', 'olivewood', 'ebony', 'linen', 'red', 'ivory', 'fig', 'olive', 'grape', 'marble', 'silver', 'bark', 'soot']      # as in ../athens.js
W = carve.Sheet(STUFFS)
SKIN, HAIR, BLUE = [1.0, .93, .84], [1.0, .82, .60], [.12, .24, .60]


def fold(a):
    """a cloth's folds side by side: round ridges, sharp valleys, 0 to 1"""
    return np.sqrt(np.abs(np.sin(a)) + 1e-4)


# ---- Athena: she stands on her right leg, the left knee pressed against the cloth -------------------------
def around(p, cx=0.0, cz=0.0, flat=.80):
    x, z = p[:, 0] - cx, (p[:, 2] - cz) / flat
    return np.hypot(x, z), np.arctan2(x, z)          # angle 0 to the front, positive to her left (+x)


def sway(y):
    """the hips lean over the standing leg"""
    return -.16 * np.exp(-((y - 5.6) / 1.6) ** 2)


def skirt(p):
    y = p[:, 1]
    r, a = around(p, sway(y) * step(1.0, 5.0, y))
    base = np.interp(y, [0, .5, 2.0, 4.0, 5.4, 6.4], [1.42, 1.36, 1.24, 1.14, 1.12, .88])
    b = a + .10 * np.sin(3 * a + .8) + .05 * np.sin(7 * a)
    calm = np.exp(-((a - .52) / .55) ** 2) * step(.4, 1.6, y)                             # over the bent leg the cloth lies smooth
    deep = (.17 - .012 * y) * (1 - .88 * calm)
    d = (r - (base - deep * (1 - fold(b * 11)))) * .72
    leg = S.bar(p, (.42, 5.2, .30), (.62, 3.0, .92), .62, .50)
    leg = smin(leg, S.bar(p, (.62, 3.0, .92), (.70, .55, .30), .47, .30), .2)
    d = smin(d, leg, .28)
    return smax(d, .10 - y, .04)


def bust(p):
    q = mirrored(p)
    d = S.bar(p, (0, 6.1, 0), (0, 7.3, .05), .78, .92)
    d = smin(d, S.egg(q, (.42, 7.62, .42), (.50, .46, .46)), .20)
    d = smin(d, S.bar(q, (0, 8.32, -.02), (1.12, 8.20, -.05), .44, .40), .30)
    return smin(d, S.bar(p, (0, 8.2, .0), (0, 9.0, .10), .40, .33), .15)


def overfold(p):
    """the cloth that falls back from the shoulders over the belt, in long folds, its edge in zigzags"""
    y = p[:, 1]
    r, a = around(p, sway(y) * .8)
    base = np.interp(y, [4.4, 5.2, 6.0, 6.5, 6.75, 7.6, 8.3, 8.7], [1.36, 1.30, 1.18, 1.00, .98, 1.12, 1.02, .55])
    b = a + .12 * np.sin(2 * a + .4) + .06 * np.sin(5 * a)
    d = (r - (base - (.12 - .035 * step(6.6, 8.2, y)) * (1 - fold(b * 9)))) * .72
    d = smin(d, bust(p) - .05, .12)
    hem = 4.72 + .22 * np.abs(np.sin(b * 9)) + .34 * np.cos(2 * a) * .5 - .25 * np.exp(-((np.abs(a) - 1.55) / .35) ** 2)
    return smax(smax(d, hem - y, .05), y - 8.62 - .25 * (np.abs(p[:, 0]) - .5), .06)


def belt(p):
    y = p[:, 1]
    r, a = around(p, sway(y) * .8)
    d = np.minimum(S.len2(r - 1.02, y - 6.60) - .085, S.len2(r - 1.02, y - 6.60 + .10 * np.sin(a * 9)) - .06)
    for s in (-1, 1):
        d = np.minimum(d, S.rope(p, [(0, 6.62, .86), (s * .20, 6.80, .98), (s * .32, 6.62, .98), (s * .18, 6.42, 1.0), (s * .10, 6.20, 1.04)], [.08, .07, .065, .055, .03]))
    return d


def aegis(p):
    """the goatskin on her breast: scales, a fringe of curls, a gold face in the middle"""
    q = mirrored(p)
    r = np.sqrt(p[:, 0] ** 2 * .72 + (p[:, 1] - 8.55) ** 2)
    a = np.arctan2(p[:, 0], 8.55 - p[:, 1])
    d = np.maximum(np.minimum(overfold(p), bust(p) - .08) - .055, np.abs(r - .98) - .52)
    d = d - .016 * np.sin(r * 30) * np.cos(a * 17) * step(1.44, 1.38, r)
    edge = S.rope(q, [(.15 + .20 * i, 8.55 - np.sqrt(max(0, 1.50 ** 2 - .72 * (.15 + .20 * i) ** 2)) + (.05 if i % 2 else -.06), 1.06 - .060 * i * i * .5) for i in range(8)], .055)
    return np.minimum(np.maximum(d, -p[:, 2] - .55), np.maximum(edge, np.abs(aegis_near(p)) - .30))


def aegis_near(p):
    return np.minimum(overfold(p), bust(p) - .08)


def medal(p):
    q = mirrored(p)
    d = S.egg(p, (0, 7.50, 1.10), (.36, .40, .16))
    d = smin(d, S.egg(q, (.13, 7.42, 1.23), (.10, .08, .06)), .05)
    d = smin(d, S.egg(p, (0, 7.45, 1.26), (.05, .12, .07)), .04)
    d = smin(d, S.bar(q, (.05, 7.61, 1.22), (.22, 7.62, 1.17), .035, .03), .03)
    for i in range(9):
        t = (i - 4) / 4 * 2.5
        d = np.minimum(d, S.ball(p, (np.sin(t) * .37, 7.52 + np.cos(t) * .41, 1.06), .085))
    return d


ELBOW_R, WRIST_R, ELBOW_L, WRIST_L = (-1.62, 6.75, .10), (-1.92, 6.45, 1.55), (1.72, 6.72, -.10), (2.22, 5.35, .55)


def arms(p):
    d = None
    for s, e, w in ((-1, ELBOW_R, WRIST_R), (1, ELBOW_L, WRIST_L)):
        a = S.bar(p, (s * 1.18, 8.18, -.05), e, .36, .27)
        a = smin(a, S.egg(p, (s * 1.22, 8.10, -.05), (.40, .44, .42)), .1)
        a = smin(a, S.bar(p, e, w, .28, .165), .10)
        d = a if d is None else np.minimum(d, a)
    # her right hand lies open under Victory's feet, the left rests on the shield
    h = S.box(S.turn(p, .1, 0, WRIST_R), (-1.94, 6.44, 1.98), (.22, .085, .30), .07)
    for i, x in enumerate((-.17, -.055, .06, .165)):
        h = smin(h, S.bar(p, (-1.95 + x, 6.40, 2.24), (-1.96 + x * 1.2, 6.40, 2.62 - .05 * abs(i - 1.4)), .062, .045), .03)
    h = smin(h, S.bar(p, (-1.76, 6.46, 1.86), (-1.58, 6.54, 2.18), .075, .05), .04)
    g = S.box(p, (2.30, 5.16, .72), (.17, .24, .19), .10)
    for i, z in enumerate((.60, .73, .86, .98)):
        g = smin(g, S.rope(p, [(2.30, 5.22, z - .04), (2.52, 5.22, z), (2.62, 5.02, z + .01), (2.60, 4.84, z + .01)], [.07, .066, .06, .048]), .03)
    return smin(smin(d, h, .08), g, .08)


def neck(p):
    return smin(S.bar(p, (0, 8.3, .02), (0, 9.15, .18), .35, .32), S.egg(p, (0, 8.42, .16), (.72, .22, .50)), .16)


CHIN, K = 8.86, 7.6                                     # the head: from the face the pieces' faces were cut from
BASE = .7357                                            # where that face's chin lies in its own file


LOW = np.array([0, .10, 0], f32)                         # how far everything on her head was modelled too high


def helmet(p):
    p = p + LOW
    q = mirrored(p)
    d = S.egg(p, (0, 10.18, -.02), (.72, .78, .84))
    d = smax(d, -S.egg(p, (0, 9.60, 1.05), (.55, .84, .98)), .04)                              # open over the face
    d = smax(d, 9.42 + .30 * step(-.1, .6, p[:, 2]) - p[:, 1], .05)
    brow = np.maximum(np.abs(S.egg(p, (0, 10.18, -.02), (.75, .81, .88))) - .035, np.abs(p[:, 1] - 10.24 - .34 * step(.9, 0, np.abs(p[:, 0])) * step(0, .6, p[:, 2])) - .075)
    d = np.minimum(d, brow)
    neckguard = np.maximum(np.abs(S.egg(p, (0, 9.62, -.18), (.80, .72, .82))) - .045, np.maximum(p[:, 2] + .15, np.maximum(p[:, 1] - 9.80, 9.12 - p[:, 1])))
    d = smin(d, neckguard, .06)
    flap = S.turn(q, .10, 2, (.80, 10.26, .22))                                                 # cheek pieces turned up
    d = np.minimum(d, S.box(flap, (.84, 10.50, .22), (.045, .27, .19), .04))
    for a in range(5):                                                                          # a small beast in the middle of the brow, as horses' heads
        x = (a - 2) * .26
        d = smin(d, S.bar(p, (x, 10.60 + .10 * np.cos(x * 2.2), .74 - .55 * x * x), (x * 1.08, 10.82 + .10 * np.cos(x * 2.2), .90 - .60 * x * x), .065, .05), .04)
        d = smin(d, S.bar(p, (x * 1.08, 10.82 + .10 * np.cos(x * 2.2), .90 - .60 * x * x), (x * 1.1, 10.76 + .10 * np.cos(x * 2.2), 1.06 - .62 * x * x), .055, .035), .03)
    return d


def fringe(p):
    """the waves of hair under the helmet's edge"""
    p = p + LOW
    q = mirrored(p)
    d = None
    for i in range(6):
        t = i / 5
        a, b = (.02 + .10 * i, 10.40 - .24 * t * t, .72 - .22 * t * t), (.09 + .105 * i, 10.27 - .34 * t * t, .77 - .26 * t * t)
        c = smin(S.egg(q, a, (.085, .10, .10)), S.egg(q, b, (.075, .095, .09)), .05)
        d = c if d is None else np.minimum(d, c)
    return smin(d, S.rope(q, [(.58, 9.98, .52), (.63, 9.70, .42), (.60, 9.45, .34)], [.10, .11, .08]), .05)


def crest(cx, tall, tip):
    """a ridge of horsehair from the brow to the shoulders"""
    def f(p):
        p = p + LOW
        x, y, z = p[:, 0] - cx, p[:, 1] - 10.15, p[:, 2] + .12
        r, a = np.hypot(y, z), np.arctan2(-z, y)                                                # 0 straight up, positive to the back
        out = .92 + tall * step(-1.0, .2, a) * (1 - .25 * step(1.4, 2.6, a))
        w = .16 - .12 * step(.95, out, r)
        d = np.maximum(np.maximum(np.abs(x) - w + .018 * np.abs(np.sin(a * 22)), r - out + .04 * np.abs(np.sin(a * 11))), .80 - r) * .8
        d = np.maximum(d, np.maximum(-.95 - a, a - tip))
        foot = np.maximum(np.maximum(np.abs(x) - .10, np.abs(r - .84) - .07), np.maximum(-1.0 - a, a - tip - .02))
        return np.minimum(d, foot)
    return f


def locks(p):
    q = mirrored(p) + LOW * .6
    d = None
    for i, (x, z) in enumerate(((.46, .30), (.60, .12))):
        w = .028 * np.sin(p[:, 1] * 7 + i)
        r = q.copy()
        r[:, 0] -= w
        c = S.rope(r, [(x, 9.60, z), (x + .10, 9.0, z + .14), (x + .12, 8.45, z + .52), (x + .04, 7.85, z + .78)], [.13, .12, .11, .06])
        d = c if d is None else np.minimum(d, c)
    return smin(d, S.bar(p, (0, 9.4, -.42), (0, 8.0, -.62), .42, .30) + .03 * np.sin(p[:, 0] * 30), .05)


def feet(p):
    d = None
    for x, z, t in ((-.42, .95, -.10), (.72, .62, .34)):
        q = S.turn(p, t, 1, (x, 0, z))
        f = S.bar(q, (x, .52, z - .35), (x, .36, z + .28), .22, .15)
        for i in range(5):
            f = smin(f, S.egg(q, (x - .19 + i * .095, .335, z + .50 - .035 * abs(i - 1)), (.058, .065, .13)), .03)
        d = f if d is None else np.minimum(d, f)
    return d


def soles(p):
    d = None
    for x, z, t in ((-.42, .95, -.10), (.72, .62, .34)):
        s = S.box(S.turn(p, t, 1, (x, 0, z)), (x, .14, z + .08), (.31, .15, .66), .06)
        d = s if d is None else np.minimum(d, s)
    return d


def spear(p):
    d = S.bar(p, (2.02, .1, 1.35), (1.72, 12.4, -.05), .075, .065)
    return np.minimum(d, np.maximum(S.egg(S.turn(p, .024, 2, (1.71, 12.9, -.10)), (1.71, 12.95, -.10), (.17, .78, .055)) * .8, -10))


def victory(p):
    """a small winged figure alighting on the open hand, a wreath held out"""
    c = np.array([-1.95, 6.50, 2.12], f32)
    q = (p - c) / 1.0
    y = q[:, 1]
    r, a = np.hypot(q[:, 0], q[:, 2] + .10 * (1.2 - y) * step(1.2, 0, y)), np.arctan2(q[:, 0], q[:, 2])
    base = np.interp(y, [0, .15, .8, 1.15, 1.3, 1.6, 1.75], [.36, .30, .22, .17, .17, .21, .10])
    d = np.maximum((r - base + .045 * (1 - fold(a * 7)) * step(1.3, .9, y)) * .7, np.maximum(-y, y - 1.76))
    d = smin(d, S.bar(q, (0, 1.66, 0), (0, 1.92, .01), .075, .065), .06)
    d = smin(d, S.egg(q, (0, 2.00, .02), (.115, .145, .13)), .04)
    m = mirrored(q)
    d = smin(d, S.rope(m, [(.17, 1.62, 0), (.30, 1.45, .22), (.17, 1.52, .50)], [.065, .05, .035]), .04)
    d = np.minimum(d, S.ring(S.turn(q, .5, 0, (0, 1.55, .56)), (0, 1.55, .56), .15, .030, 1))
    w = S.turn(m, -.5, 1, (.08, 1.55, -.14))
    wing = np.maximum(np.abs(w[:, 2] + .16) - .035 + .012 * np.sin((w[:, 1] * .8 + w[:, 0]) * 40), S.outline(w[:, :2], [(.06, 1.45), (.24, 1.90), (.50, 2.22), (.62, 2.10), (.66, 1.70), (.58, 1.20), (.44, .70), (.34, .42), (.22, .80), (.10, 1.15)]))
    return np.minimum(d, wing * .8)


def pillar(p):
    """what carries the hand: a slim column"""
    c = p - np.array([-1.95, 0, 2.05], f32)
    r, a, y = np.hypot(c[:, 0], c[:, 2]), np.arctan2(c[:, 0], c[:, 2]), c[:, 1]
    d = np.maximum(r - .27 + .012 * y * .4 + .035 * np.abs(np.cos(a * 8)), np.abs(y - 3.05) - 2.75) * .85
    d = np.minimum(d, S.box(c, (0, .14, 0), (.42, .14, .42), .03))
    d = np.minimum(d, S.rod(c, (0, .36, 0), .38, .09, 1, .05))
    d = np.minimum(d, np.maximum(r - .22 - .36 * step(5.45, 6.05, y), np.abs(y - 5.78) - .28))
    return np.minimum(d, S.box(c, (0, 6.14, 0), (.52, .10, .52), .03))


def painted(V, F, skin):
    """the colour on her face, as thin patches that follow it: eyes of stone, brows and lips"""
    T = V[F]
    a, b, c = T[:, 0, :2], T[:, 1, :2] - T[:, 0, :2], T[:, 2, :2] - T[:, 0, :2]
    det = b[:, 0] * c[:, 1] - b[:, 1] * c[:, 0]

    def on(x, y, lift):
        q = np.array([x, y]) - a
        with np.errstate(all='ignore'):
            u, v = (q[:, 0] * c[:, 1] - q[:, 1] * c[:, 0]) / det, (b[:, 0] * q[:, 1] - b[:, 1] * q[:, 0]) / det
            z = T[:, 0, 2] * (1 - u - v) + T[:, 1, 2] * u + T[:, 2, 2] * v
        ok = (u > -.01) & (v > -.01) & (u + v < 1.01) & (np.abs(det) > 1e-9)
        return x, y, (z[ok].max() if ok.any() else .4) + lift

    out = []

    def patch(rings, tints, lift, seg):
        """rings of points from the middle out, a colour between each pair"""
        for i, t in enumerate(tints):
            P_ = np.array([on(*q, lift) for r in rings[i:i + 2] for q in r], f32)
            j = np.arange(seg)
            k = (j + 1) % seg
            f = np.concatenate([np.stack([j, j + seg, k + seg], 1), np.stack([j, k + seg, k], 1)])
            n = np.cross(P_[f[:, 1]] - P_[f[:, 0]], P_[f[:, 2]] - P_[f[:, 0]])[:, 2].sum()
            f = f if n > 0 else f[:, ::-1]
            out.append(W.dress(P_, f, P.smooth(P_, f), 'ivory', t))
    n = 16
    t = np.arange(n) / n * math.tau
    ey, my = CHIN + (.8466 - BASE) * K, CHIN + (.7807 - BASE) * K
    for s in (-1, 1):
        ring = lambda r: [(s * .231 + np.cos(q) * r, ey + np.sin(q) * r) for q in t]
        lid = lambda w, h: [(s * (.231 + .012) + np.cos(q) * w, ey + np.sign(np.sin(q)) * h * abs(np.sin(q)) ** 1.25 + .006 * s * np.cos(q)) for q in t]
        patch([ring(.001), ring(.019), ring(.046), lid(.105, .054), lid(.126, .068)], [[.04, .04, .05], [.16, .34, .55], [1.25, 1.28, 1.34], [.10, .07, .05]], .012, n)
        brow = [(s * (.09 + .25 * v), ey + .118 + .035 * math.sin(v * 2.6) - .030 * v) for v in np.linspace(0, 1, 9)]
        band = [np.array([on(x, y + q, .014) for x, y in brow], f32) for q in (-.017, .017)]
        w = np.concatenate(band)
        j = np.arange(8)
        f = np.concatenate([np.stack([j, j + 1, j + 10], 1), np.stack([j, j + 10, j + 9], 1)])
        f = f if s > 0 else f[:, ::-1]
        out.append(W.dress(w, f, P.smooth(w, f), 'ivory', [.42, .27, .13]))
    lip = lambda k: [(np.cos(q) * .150 * k, my + (np.sin(q) * (.050 if q < math.pi else .062) - (.012 * np.exp(-(np.cos(q) / .25) ** 2) if q < math.pi else 0)) * k) for q in t]
    patch([lip(.02), lip(.55), lip(1)], [[.82, .30, .26], [.95, .42, .35]], .008, n)
    return out


def athena(head):
    z = np.load(head)
    V, F = z['V'].astype(f32), z['F'].astype(np.int64)
    V, F = P.cut(V, F, lambda v: (v[:, 2] > .006) & (v[:, 1] > BASE - .012) & (v[:, 1] < .892) & (np.abs(v[:, 0]) < .073))
    V = np.stack([V[:, 0] * K * .98, (V[:, 1] - BASE) * K + CHIN, V[:, 2] * K + .02], 1).astype(f32)
    colour = painted(V, F, SKIN)
    V, F = P.lighter(V, F, 1000)
    face = W.dress(V, F, P.smooth(V, F), 'ivory', SKIN)
    return [W.solid(skirt, (-1.9, .02, -1.5), (1.9, 6.5, 1.9), .040, 2000, 'gold'),
            W.solid(overfold, (-1.9, 4.2, -1.5), (1.9, 8.9, 1.6), .036, 1900, 'gold', [1.0, .97, .90]),
            W.solid(aegis, (-1.6, 6.8, -.6), (1.6, 8.8, 1.7), .030, 700, 'gold', lambda v, n: np.where((v[:, 1] < 99)[:, None], np.array([.42, .60, .74], f32), 1)),
            W.solid(belt, (-1.3, 5.9, -1.2), (1.3, 7.1, 1.4), .024, 320, 'gold', [.55, .72, .52]), W.solid(medal, (-.6, 6.9, .7), (.6, 8.1, 1.5), .020, 420, 'gold', [1.15, 1.0, .80]),
            W.solid(arms, (-2.5, 4.6, -.7), (2.9, 8.8, 2.9), .034, 1000, 'ivory', SKIN), W.solid(neck, (-.9, 8.1, -.6), (.9, 9.6, .8), .034, 200, 'ivory', SKIN), face, *colour,
            W.solid(helmet, (-1.2, 8.7, -1.1), (1.2, 10.9, 1.3), .026, 1500, 'gold'), W.solid(fringe, (-.9, 8.9, .1), (.9, 10.3, 1.1), .022, 460, 'gold', HAIR), W.solid(crest(0, .62, 2.75), (-.3, 8.6, -1.9), (.3, 11.6, 1.2), .030, 480, 'red', [1.25, .55, .45]),
            W.solid(crest(.40, .30, 2.35), (.1, 8.9, -1.5), (.7, 11.3, 1.1), .030, 240, 'red', [.30, .55, 1.7]), W.solid(crest(-.40, .30, 2.35), (-.7, 8.9, -1.5), (-.1, 11.3, 1.1), .030, 240, 'red', [.30, .55, 1.7]),
            W.solid(locks, (-1.0, 7.6, -1.1), (1.0, 10.0, 1.3), .032, 700, 'gold', HAIR), W.solid(feet, (-1.0, .2, .3), (1.3, .9, 1.7), .028, 300, 'ivory', SKIN), W.solid(soles, (-1.0, -.05, .1), (1.4, .4, 1.6), .034, 120, 'gold', [.8, .7, .6]),
            W.solid(spear, (1.4, 0, -.5), (2.3, 13.9, 1.6), .036, 200, 'olivewood', [.8, .7, .7]),
            W.solid(victory, (-2.9, 6.4, 1.4), (-1.0, 8.9, 3.0), .024, 850, 'gold', [1.05, 1.0, .92]), W.solid(pillar, (-2.6, -.02, 1.4), (-1.3, 6.4, 2.7), .036, 400, 'marble')]


# ---- a leg of the table ------------------------------------------------------------------------------------
def leg(p):
    q = p
    d = S.egg(q, (0, .30, .12), (.42, .32, .52))
    for x in (-.27, -.09, .09, .27):
        t = S.egg(q, (x, .22, .56 - .3 * x * x), (.125, .21, .25))
        t = smin(t, S.egg(q, (x, .34, .52 - .3 * x * x), (.10, .13, .16)), .05)
        d = smin(d, t, .045)
    shin = S.rope(q, [(0, .55, -.05), (0, 1.0, -.16), (0, 1.55, -.10), (0, 2.1, .10), (0, 2.65, .16), (0, 3.2, -.10)], [.34, .24, .27, .36, .42, .46])
    d = smin(d, shin, .14)
    for s in (-1, 1):                                                                            # tendons
        d = smin(d, S.rope(q, [(s * .16, .62, .28), (s * .12, 1.0, .10), (s * .16, 1.5, .16)], [.06, .055, .04]), .07)
    # a collar of leaves, and a scroll at the top
    a, y = np.arctan2(p[:, 0], p[:, 2] - .02), p[:, 1]
    r = np.hypot(p[:, 0], p[:, 2] - .10 * step(1.4, 2.4, y))
    leaf = np.abs(np.sin(a * 3.5))
    top = 1.62 + 1.05 * leaf ** .7
    d = np.minimum(d, np.maximum(np.maximum(r - (.33 + .20 * step(1.5, 2.6, y) + .10 * leaf * step(1.7, 2.5, y)), 1.50 - y), y - top) * .75)
    d = np.minimum(d, S.ring(p, (0, 1.52, -.10), .30, .07, 1))
    sc = [(np.cos(t) * .42 * (1 - t / 11), np.sin(t) * .42 * (1 - t / 11)) for t in np.linspace(-1.2, 8.2, 26)]
    d = smin(d, np.maximum(S.rope(p * np.array([0, 1, 1], f32), [(0, 2.95 + b, .44 + c) for c, b in sc], [.10 * (1 - i / 34) for i in range(26)]), np.abs(p[:, 0]) - .30), .04)
    return smax(smax(d, -y, .02), y - 3.44, .02)


def claws(p):
    d = None
    for x in (-.27, -.09, .09, .27):
        c = S.rope(p, [(x, .20, .74 - .3 * x * x), (x, .16, .86 - .3 * x * x), (x, .05, .90 - .3 * x * x)], [.06, .05, .02])
        d = c if d is None else np.minimum(d, c)
    return d


# ---- the owl --------------------------------------------------------------------------------------------------
def owl(p):
    q = mirrored(p)
    y = p[:, 1]
    d = S.egg(p, (0, 1.05, -.02), (.56, .88, .52))
    d = smin(d, S.egg(p, (0, 1.95, .10), (.52, .44, .46)), .16)
    d = smin(d, S.egg(q, (.22, 2.00, .44), (.27, .27, .13)), .06)                               # the discs of the face
    d = smax(d, -S.egg(q, (.22, 2.00, .60), (.18, .18, .10)), .03)
    d = smin(d, S.egg(q, (.22, 2.00, .50), (.115, .115, .08)), .02)
    d = smin(d, S.rope(q, [(.04, 2.16, .52), (.24, 2.32, .46), (.42, 2.42, .24)], [.07, .075, .04]), .05)
    d = smin(d, S.bar(p, (0, 1.98, .56), (0, 1.80, .66), .075, .025), .03)
    wing = S.egg(S.turn(q, .10, 0, (.5, 1.2, 0)), (.50, 1.10, -.12), (.17, .80, .42))
    d = smin(d, wing - .020 * np.sin((y * 3.6 - p[:, 2] * 1.4) * 6.28) * step(1.9, 1.5, y), .05)
    d = d - .012 * np.sin(p[:, 0] * 22) * np.sin(y * 26) * step(1.6, 1.4, y) * step(.1, .3, p[:, 2])
    d = smin(d, S.box(S.turn(p, -.35, 0, (0, .3, -.4)), (0, .28, -.52), (.26, .42, .07), .05), .06)
    for k in (-.09, 0, .09):
        d = smin(d, S.egg(q, (.22 + k, .10, .42), (.05, .08, .16)), .03)
    d = smin(d, S.bar(q, (.22, .55, .12), (.22, .12, .24), .16, .10), .05)
    return smax(d, -y, .02)


def main(out, head, what):
    os.makedirs(out, exist_ok=True)
    if 'athena' in what:
        gs = athena(head)
        W.save(f'{out}/athena.part', gs)
        if os.environ.get('LOOK'):
            carve.lit(gs, os.environ['LOOK'] + '/athena.png', (760, 1100), (.25, .06, 1))
            carve.lit([g for g in gs if g['V'][:, 1].min() > 6.5], os.environ['LOOK'] + '/athena2.png', (760, 900), (.45, .05, 1))
    if 'leg' in what:
        gs = [W.solid(leg, (-.8, -.02, -.8), (.8, 3.5, 1.1), .026, 1600, 'bronze'), W.solid(claws, (-.4, 0, .6), (.4, .4, 1.1), .014, 160, 'silver')]
        W.save(f'{out}/leg.part', gs)
        if os.environ.get('LOOK'):
            carve.lit(gs, os.environ['LOOK'] + '/leg.png', (420, 700), (.8, .2, 1))
    if 'owl' in what:
        gs = [W.solid(owl, (-1, -.02, -1), (1, 2.7, 1), .024, 1500, 'bronze')]
        W.save(f'{out}/owl.part', gs)
        if os.environ.get('LOOK'):
            carve.lit(gs, os.environ['LOOK'] + '/owl.png', (420, 560), (.4, .1, 1))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], (sys.argv[3] if len(sys.argv) > 3 else 'athena,leg,owl').split(','))
