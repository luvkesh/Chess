"""What is sculpted for Mohenjo-daro.   Run with Blender's Python: parts.py OUT [names...]     (LOOK=folder: a quick look)
    peacock   it stands on y = 0, looks to +z, one from its breast to the root of its train (which the room lays behind it), 1.5 high
    zebu      a humped bull lying down, its legs folded, a red cord with a bell round its neck; it looks to +z, two long
    egret     one white heron on one leg, 1.3 high
    parrot    a green parakeet with its rose ring, its feet at y = .12, its tail hanging down below
    toyox     an ox as potters made them for children, of clay with black stripes, one long
    priest    the man in the robe of trefoils: a bust in white steatite, one high from its cut to the band round its head
Solids (../../sdf.py) thinned to some hundred triangles that keep the fine ones' normals (../../carve.py)."""
import math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..', '..'), HERE]
import carve
import sdf as S
from sdf import f32, smin, smax, egg, bar, ball, rope, rod, step
from carve import mirrored

STUFFS = ['brick', 'clay', 'slip', 'cream', 'copper', 'gold', 'shell', 'lapis', 'carnel', 'cedar', 'reed', 'rope', 'linen', 'bark', 'pitch', 'steat']      # as in ../indus.js
W = carve.Sheet(STUFFS)
TAU = 2 * math.pi


def spline(pts, n):
    """a smooth way through the points, `n` places on it"""
    P = np.asarray(pts, float)
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    t = np.linspace(0, len(P) - 1, n)
    i = np.minimum(t.astype(int), len(P) - 2)
    u = (t - i)[:, None]
    a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]
    return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3)


def way(pts, r, n=24):
    """a limb along a smooth line, r at its points"""
    k = np.linspace(0, len(r) - 1, n)
    return spline(pts, n), np.interp(k, np.arange(len(r)), r)


def pick(*pairs):
    """a colour for every corner: later ones cover the earlier; pairs of a weight and a colour"""
    out = None
    for w, c in pairs:
        c = np.asarray(c, f32)
        out = np.broadcast_to(c, (len(w), 3)).copy() if out is None else out * (1 - w[:, None]) + c * w[:, None]
    return out


# ---- the peacock ------------------------------------------------------------------------------------------------------------------
NECK = way([(0, .70, .13), (0, .84, .27), (0, 1.03, .335), (0, 1.22, .285), (0, 1.345, .285)], [.150, .092, .062, .050, .048])


def peafowl(p):
    q = mirrored(p)
    d = rope(p, *way([(0, .565, -.36), (0, .60, -.18), (0, .645, .02), (0, .70, .14)], [.095, .165, .185, .150]))
    d = smin(d, rope(p, *NECK), .05)
    d = smin(d, egg(p, (0, 1.375, .305), (.047, .046, .070)), .025)
    d = smin(d, bar(p, (0, 1.378, .355), (0, 1.352, .445), .021, .004), .012)
    w = egg(S.turn(q, .16, 1, (.13, .66, -.10)), (.135, .655, -.10), (.055, .135, .315))
    d = smin(d, w + .006 * np.cos(q[:, 2] * 62 + q[:, 1] * 20) * step(-.02, -.12, q[:, 2]), .022)
    d = smin(d, bar(p, (0, .575, -.33), (0, .545, -.62), .105, .085), .05)
    d = smin(d, egg(q, (.085, .47, .00), (.062, .11, .085)), .03)
    return d + .0035 * np.cos(p[:, 1] * 95) * np.cos(np.arctan2(p[:, 0], p[:, 2] - .1) * 9 + np.floor(p[:, 1] * 15.1) * 3.14) * step(.66, .55, np.abs(p[:, 1] - .3))


def plumage(V, N):
    y, z, x = V[:, 1], V[:, 2], np.abs(V[:, 0])
    n = len(V)
    neck = np.maximum(step(.60, .74, y + z * .55), step(.10, .24, z))
    wing = step(.150, .170, x) * step(.12, .02, z) * step(.80, .76, y)
    bars = .5 + .5 * np.sign(np.sin(z * 74 + y * 26))
    turn = .5 + .5 * np.sin(y * 9 + N[:, 0] * 3)
    face = np.exp(-(((x - .040) / .018) ** 2 + ((y - 1.392) / .010) ** 2 + ((z - .325) / .024) ** 2)) + np.exp(-(((x - .036) / .018) ** 2 + ((y - 1.352) / .010) ** 2 + ((z - .325) / .024) ** 2))
    c = pick((np.ones(n), (.060, .190, .070)), (step(.52, .36, y), (.05, .045, .04)), (neck, (.012, .055, .36)), (neck * turn * .55 * step(1.05, .75, y), (.01, .20, .24)), (wing * bars, (.62, .52, .36)), (wing * (1 - bars), (.075, .06, .045)), (wing * step(-.18, -.30, z), (.40, .17, .06)))
    c = c * (1 - np.clip(face, 0, 1))[:, None] + np.array([.9, .88, .82], f32) * np.clip(face, 0, 1)[:, None]
    beak = step(.368, .385, z) * step(1.2, 1.3, y)
    return c * (1 - beak[:, None]) + np.array([.20, .17, .14], f32) * beak[:, None]


def shanks(p):
    q = mirrored(p)
    d = rope(q, [(.085, .42, .00), (.088, .22, -.035), (.090, .022, .005)], [.022, .015, .015])
    for a in (-.45, 0, .45):
        d = np.minimum(d, bar(q, (.090, .016, .005), (.090 + math.sin(a) * .13, .010, .005 + math.cos(a) * .13), .013, .005))
    return np.minimum(d, bar(q, (.090, .016, .005), (.090, .012, -.07), .011, .005))


def crest(p):
    d = np.full(len(p), 9, f32)
    for a in (-.52, -.26, 0, .26, .52):
        t = np.array([0, 1.408 + math.cos(a) * .155, .290 + math.sin(a) * .155 - .03])
        d = np.minimum(d, np.minimum(bar(p, (0, 1.405, .295), t, .0045), egg(p, t, (.008, .022, .018))))
    return d


def peacock():
    return [W.solid(peafowl, (-.24, .30, -.72), (.24, 1.46, .48), .0135, 2300, 'shell', plumage, .5), W.solid(shanks, (-.18, -.01, -.10), (.18, .46, .18), .008, 260, 'clay', (.50, .42, .36)), W.solid(crest, (-.03, 1.38, .1), (.03, 1.62, .42), .006, 200, 'lapis', (.30, .75, 1.1))]


# ---- the bull ------------------------------------------------------------------------------------------------------------------------
def bull(p):
    q = mirrored(p)
    d = rope(p, *way([(0, .40, -.88), (0, .46, -.45), (0, .47, .05), (0, .52, .42)], [.300, .375, .390, .330]))
    d = smin(d, egg(mirrored(p), (.115, .665, -.90), (.10, .085, .17)), .12)
    d = smin(d, egg(S.turn(p, -.35, 0, (0, .98, .27)), (0, .985, .25), (.135, .215, .215)), .10)
    d = smin(d, rope(p, *way([(0, .60, .42), (0, .80, .72), (0, .98, .98)], [.285, .205, .150])), .10)
    fold = .0085 * np.sin(p[:, 1] * 34 - p[:, 2] * 12)
    d = smin(d, egg(p, (0, .50, .74), (.050, .330, .26)) + fold, .08)
    d = smin(d, rope(p, *way([(0, 1.03, 1.00), (0, 1.00, 1.17), (0, .90, 1.36), (0, .845, 1.44)], [.138, .118, .085, .078])), .05)
    d = smin(d, egg(p, (0, .835, 1.455), (.082, .062, .062)), .03)
    d = smin(d, egg(q, (.082, 1.085, 1.12), (.040, .030, .055)), .03)                   # brows
    for s in ((.034, .85, 1.512),):
        d = smax(d, -egg(q, s, (.017, .012, .016)), .012)
    d = smax(d, -rope(q, [(0, .800, 1.525), (.055, .806, 1.49), (.080, .822, 1.41)], .0055), .008)
    ear = egg(S.turn(S.turn(q, .45, 2, (.13, 1.05, .99)), .25, 1, (.13, 1.05, .99)), (.245, 1.05, .99), (.125, .030, .058))
    d = smin(d, ear, .022)
    d = smin(d, rope(q, [(.24, .26, .50), (.27, .135, .92), (.235, .085, .98)], [.120, .078, .066]), .06)                 # forelegs, folded under
    d = smin(d, rope(q, [(.235, .085, .98), (.19, .070, .66)], [.066, .052]), .025)
    d = smin(d, egg(q, (.285, .33, -.66), (.165, .285, .350)), .07)
    d = smin(d, rope(q, [(.36, .20, -.42), (.43, .085, -.62), (.42, .075, -.20)], [.110, .070, .052]), .05)
    d = smin(d, egg(q, (.42, .055, -.115), (.050, .050, .085)), .015)
    d = smin(d, egg(q, (.19, .055, .58), (.046, .046, .075)), .015)
    d = smin(d, rope(p, *way([(0, .655, -1.02), (.035, .48, -1.23), (.16, .17, -1.27), (.40, .060, -1.12), (.58, .055, -.92)], [.052, .034, .026, .023, .021])), .035)
    d = smin(d, egg(S.turn(p, -.75, 1, (.64, .055, -.84)), (.64, .055, -.84), (.048, .045, .13)), .02)
    d = d + .010 * np.cos(p[:, 2] * 30) * step(.12, .30, np.abs(p[:, 0])) * np.exp(-((p[:, 1] - .50) / .14) ** 2) * np.exp(-((p[:, 2] + .10) / .30) ** 2)
    return smax(d, -p[:, 1] + .002, .01)


def hide(V, N):
    x, y, z = np.abs(V[:, 0]), V[:, 1], V[:, 2]
    n = len(V)
    hoof = np.maximum(np.exp(-(((x - .42) / .06) ** 2 + ((z + .09) / .10) ** 2 + ((y - .04) / .07) ** 2)), np.exp(-(((x - .19) / .06) ** 2 + ((z - .56) / .09) ** 2 + ((y - .04) / .07) ** 2)))
    return pick((np.ones(n), (1.02, .97, .90)), (step(.55, 1.05, y) * step(.0, .35, z) * step(1.0, .80, z) * .62, (.40, .37, .35)), (step(.22, .02, y) * .45, (.62, .54, .46)), (step(1.40, 1.47, z), (.11, .095, .09)), (np.clip(hoof * 1.4, 0, 1), (.10, .085, .08)), (step(.55, .60, x) * step(.14, .11, y), (.10, .085, .08)),
                (np.exp(-(((x - .118) / .022) ** 2 + ((y - 1.022) / .020) ** 2 + ((z - 1.165) / .035) ** 2)), (.04, .03, .03)))


def horns(p):
    return rope(mirrored(p), *way([(.075, 1.125, 1.02), (.205, 1.27, .985), (.285, 1.50, .93), (.225, 1.76, .89), (.150, 1.93, .92)], [.056, .049, .038, .023, .004], 30))


def cord(p):
    a = np.linspace(0, TAU, 28, endpoint=False)
    c, u, v = np.array([0, .800, .735]), np.array([1, 0, 0]), np.array([0, .70, -.71])
    P = c + np.cos(a)[:, None] * u * .232 + np.sin(a)[:, None] * v * .262
    q = rope(p, P, .020, True)
    return q + .004 * np.sin(np.arctan2((p - c.astype(f32)) @ v.astype(f32), p[:, 0]) * 40)


def zebu():
    low = np.array([0, .800, .735]) - np.array([0, .70, -.71]) * .262
    bell = lambda p: np.minimum(smax(egg(p, low + [0, -.055, .02], (.045, .062, .045)), -(p[:, 1] - f32(low[1] - .10)), .006), ball(p, low + [0, -.105, .02], .014))
    return [W.solid(bull, (-.66, -.02, -1.42), (.80, 1.26, 1.56), .024, 3400, 'steat', hide, 1.4), W.solid(horns, (-.36, 1.05, .82), (.36, 1.96, 1.10), .014, 420, 'pitch', (3.6, 3.5, 3.4), .8), W.solid(cord, (-.30, .50, .45), (.30, 1.06, 1.0), .010, 420, 'linen', (.62, .055, .035), .3), W.solid(bell, tuple(low + [-.08, -.14, -.06]), tuple(low + [.08, .02, .10]), .007, 160, 'copper', None, .3)]


# ---- birds ------------------------------------------------------------------------------------------------------------------------------
def heron(p):
    d = rope(p, *way([(0, .60, -.27), (0, .635, -.12), (0, .69, .03), (0, .735, .10)], [.045, .092, .108, .070]))
    d = smin(d, bar(p, (0, .605, -.25), (0, .53, -.46), .052, .010), .03)
    d = smin(d, rope(p, *way([(0, .73, .09), (0, .83, .185), (0, .96, .155), (0, 1.08, .080), (0, 1.19, .085), (0, 1.235, .150)], [.066, .037, .030, .026, .027, .031], 30)), .025)
    d = smin(d, egg(p, (0, 1.243, .165), (.032, .031, .054)), .012)
    d = smin(d, egg(mirrored(p), (.070, .655, -.10), (.040, .075, .215)), .015)
    d = np.minimum(d, rope(p, *way([(0, 1.255, .125), (0, 1.235, .03), (0, 1.17, -.06)], [.007, .005, .002])))
    return d


def sticks(p):
    d = rope(p, [(.030, .60, -.01), (.032, .33, -.035), (.030, .02, .0)], [.016, .011, .010])
    d = np.minimum(d, rope(p, [(-.035, .60, .0), (-.040, .42, .13), (-.032, .27, .02), (-.030, .19, .05)], [.016, .011, .009, .006]))
    for a in (-.5, 0, .5):
        d = np.minimum(d, bar(p, (.030, .012, 0), (.030 + math.sin(a) * .13, .006, math.cos(a) * .13), .008, .004))
    return np.minimum(d, bar(p, (.030, .012, 0), (.030, .006, -.07), .007, .004))


def egret():
    return [W.solid(heron, (-.15, .44, -.50), (.15, 1.32, .26), .0105, 1100, 'shell', (1.10, 1.12, 1.14), .6), W.solid(sticks, (-.12, -.01, -.12), (.16, .64, .20), .007, 260, 'pitch', (1.3, 1.3, 1.2)), W.solid(lambda p: bar(p, (0, 1.240, .205), (0, 1.205, .395), .0145, .003), (-.03, 1.18, .19), (.03, 1.27, .41), .006, 60, 'gold', (.9, .75, .35))]


def parrot():
    def f(p):
        q = mirrored(p)
        d = rope(p, *way([(0, .16, -.035), (0, .28, .010), (0, .42, .030), (0, .50, .045)], [.055, .095, .086, .066]))
        d = smin(d, ball(p, (0, .515, .058), .070), .02)
        d = smin(d, egg(p, (0, .505, .132), (.020, .032, .026)), .008)
        d = smin(d, egg(S.turn(q, .10, 0, (.065, .27, -.03)), (.070, .26, -.03), (.034, .165, .070)), .012)
        d = np.minimum(d, rope(p, [(0, .17, -.045), (0, -.08, -.090), (0, -.33, -.125)], [.042, .024, .005]))
        return np.minimum(d, bar(q, (.030, .165, .03), (.032, .115, .045), .016, .014))
    y = lambda V: V[:, 1]
    c = lambda V, N: pick((np.ones(len(V)), (.17, .46, .055)), (step(.30, .12, y(V)) * step(.045, .06, np.abs(V[:, 0])), (.07, .27, .05)), (step(.05, -.1, y(V)), (.10, .33, .22)), (np.exp(-((y(V) - .452 - V[:, 2] * .10) / .014) ** 2), (.75, .16, .20)), (step(.105, .118, V[:, 2]) * step(.44, .47, y(V)), (.66, .035, .025)), (np.exp(-(((np.abs(V[:, 0]) - .055) / .014) ** 2 + ((y(V) - .530) / .013) ** 2 + ((V[:, 2] - .095) / .02) ** 2)), (.02, .02, .02)))
    return [W.solid(f, (-.13, -.36, -.16), (.13, .60, .18), .0100, 620, 'shell', c, .4)]


# ---- of clay and of stone ------------------------------------------------------------------------------------------------------------------
def toyox():
    def f(p):
        q = mirrored(p)
        d = rope(p, *way([(0, .36, -.40), (0, .38, .0), (0, .42, .26)], [.150, .150, .150]))
        d = smin(d, egg(p, (0, .58, .17), (.075, .12, .105)), .05)
        d = smin(d, rope(p, [(0, .46, .28), (0, .60, .46), (0, .56, .64)], [.125, .092, .058]), .05)
        for z in (-.36, .24):
            d = smin(d, bar(q, (.085, .28, z), (.105, .0, z * 1.05), .066, .040), .04)
        d = smin(d, rope(q, *way([(.05, .67, .44), (.17, .76, .43), (.215, .90, .45), (.17, 1.00, .50)], [.040, .034, .024, .008])), .012)
        d = smin(d, egg(q, (.115, .60, .43), (.055, .020, .032)), .012)
        d = smin(d, rope(p, [(0, .44, -.53), (0, .28, -.57), (0, .16, -.54)], [.026, .020, .022]), .015)
        return smax(d, -p[:, 1], .004)
    marks = lambda p: smax(f(p) - .0045, np.minimum(np.minimum.reduce([np.abs(p[:, 2] - z) - .013 for z in (-.42, -.27, -.12, .02)] + [np.abs(p[:, 2] - .40 + (p[:, 1] - .5) * .6) - .012]) + 9 * np.maximum(.30 - p[:, 1], 0), ball(mirrored(p), (.068, .605, .545), .020)), .003)
    return [W.solid(f, (-.27, -.01, -.62), (.27, 1.04, .74), .0125, 700, 'clay', (1.02, .92, .86), .6), W.solid(marks, (-.24, .28, -.46), (.24, .76, .60), .0065, 420, 'pitch', (1.1, 1, 1))]


def man(p):
    q = mirrored(p)
    head = egg(p, (0, .845, .000), (.158, .190, .178))
    d = smin(head, egg(p, (0, .745, .055), (.122, .135, .122)), .05)
    d = smin(d, egg(q, (.062, .775, .105), (.052, .045, .045)), .03)                    # cheekbones
    d = smin(d, egg(p, (0, .665, .095), (.082, .060, .070)), .04)                       # the beard's square foot
    d = smin(d, bar(p, (0, .885, .158), (0, .800, .200), .0155, .0225), .014)           # the nose, broad
    d = smin(d, egg(q, (.020, .796, .186), (.0165, .013, .017)), .008)
    eye = egg(q, (.063, .855, .148), (.036, .0165, .020))
    d = smax(d, -egg(q, (.063, .855, .168), (.040, .021, .020)), .010)
    d = smin(d, eye, .004)
    d = smax(d, -rope(q, [(.030, .848, .176), (.063, .846, .170), (.096, .850, .142)], .0032), .003)        # half closed
    d = smin(d, rope(q, [(.018, .890, .172), (.060, .902, .158), (.108, .888, .110)], [.008, .010, .006]), .010)
    d = smin(d, egg(p, (0, .752, .176), (.044, .0105, .018)), .006)
    d = smin(d, egg(p, (0, .728, .172), (.038, .0125, .018)), .006)
    d = smax(d, -rope(q, [(0, .741, .196), (.044, .739, .166)], .0028), .003)
    beard = step(.735, .700, p[:, 1]) * step(.02, .06, p[:, 2]) + step(.085, .105, np.abs(p[:, 0])) * step(.80, .77, p[:, 1]) * step(-.02, .03, p[:, 2])
    d = d - .006 * np.clip(beard, 0, 1) * (1 + .8 * np.cos(p[:, 0] * 260))
    d = smin(d, np.minimum(np.maximum(np.abs(np.hypot((q[:, 2] + .005) / 1.0, (p[:, 1] - .815) / 1.35) - .030) - .008, np.abs(q[:, 0] - .160) - .016), 9), .006)      # ears like shells
    d = smin(d, rod(p, (0, .56, -.005), .098, .11, 1, .02), .05)
    hair = step(.890, .905, p[:, 1] + p[:, 2] * .10)
    d = d - .005 * hair * (1 + np.cos(np.arctan2(p[:, 0], p[:, 2] + .3) * 70)) * .7
    band = np.abs(p[:, 1] - .925 + p[:, 2] * .12) - .015
    d = np.minimum(d, smax(head - .0135, band, .004))
    d = np.minimum(d, smax(np.hypot(p[:, 0], p[:, 1] - .915) - .026, np.abs(p[:, 2] - .175) - .014, .004))
    d = smax(d, -(np.hypot(p[:, 0], p[:, 1] - .915) - .010 + 3 * np.maximum(.180 - p[:, 2], 0)), .003)
    return smax(smin(d, chest(p), .045), .06 - p[:, 1], .006)


def chest(p):
    d = egg(p, (0, .285, -.015), (.355, .305, .185))
    return smin(d, egg(mirrored(p), (.235, .400, -.02), (.125, .105, .120)), .07)


def robe(p):
    """it leaves the right shoulder free"""
    side = p[:, 0] * .84 - (p[:, 1] - .40) * .54
    c = chest(p)
    fold = .0045 * np.cos((p[:, 0] * .54 + (p[:, 1] - .4) * .84) * 34 + side * 9) * step(.0, .18, side)
    return smax(smax(np.abs(c - .010 - fold) - .008, -(side + .075), .006), smax(.05 - p[:, 1], np.hypot(p[:, 0], p[:, 2] * 1.1) * -1 + .118, .006), .006)


def hem(p):
    side = p[:, 0] * .84 - (p[:, 1] - .40) * .54
    return smax(smax(np.abs(chest(p) - .018) - .009, np.abs(side + .064) - .012, .004), smax(.05 - p[:, 1], np.hypot(p[:, 0], p[:, 2] * 1.1) * -1 + .118, .006), .004)


def priest():
    old = lambda V, N: np.tile(np.array([1.0, .95, .86], f32), (len(V), 1)) * (1 - .30 * step(.1, -.7, N[:, 1:2]))
    g = W.solid(robe, (-.42, .03, -.26), (.42, .56, .24), .0085, 1500, 'linen', (1, 1, 1), .8)
    V, N = g['V'], g['N']                                                                 # it wears the first length of ../indus/pictures.js, sheet `cloth`
    a = np.arctan2(V[:, 0], V[:, 2] + .25)
    u, v = np.clip(.5 + a / 2.6, .02, .98), np.clip(V[:, 1] * 1.55 + .06, .02, .98)
    g.update(mat='cloth', UV=np.stack([u / 8, v * .42 + .30], 1).astype(f32))
    return [W.solid(man, (-.40, .04, -.24), (.40, 1.06, .24), .0062, 4000, 'steat', old, .8), W.solid(hem, (-.42, .03, -.26), (.42, .56, .24), .0075, 420, 'gold', (.95, .85, .6), .3), g]


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    for name in sys.argv[2:] or ('peacock', 'zebu', 'egret', 'parrot', 'toyox', 'priest'):
        gs = globals()[name]()
        W.save(f'{sys.argv[1]}/{name}.part', gs, name != 'priest')
        print(name, sum(len(g['F']) for g in gs), 'triangles')
        if os.environ.get('LOOK'):
            for i, e in enumerate([(.75, .25, .75), (1, .10, .15)] if name != 'priest' else [(0, .05, 1), (.6, .1, .8)]):
                carve.lit(gs, f"{os.environ['LOOK']}/{name}{i}.png", (620, 620), e, {})
