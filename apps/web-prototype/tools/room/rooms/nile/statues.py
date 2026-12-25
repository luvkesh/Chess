"""The terrace's sculpture: the seated cat of the goddess Bastet, in black stone with gold, and the king
enthroned.   Run with Blender's Python: statues.py OUT HEADM.npz [cat,king]    -> OUT/cat.part, OUT/king.part
Both sit facing +z, their feet at y = 0; units are the room's. The pictures are one sheet (surfaces.py, things):
each group's coordinates lie inside the field of its own stuff."""
import os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '..', '..')]
import parts as P
import sdf as S
import sphinx as X
from sdf import f32, smin, smax, step

FIELD = {'black': (0, 2), 'gold': (3, 1), 'glass': (3, 2), 'stone': (2, 3)}       # column and row on the sheet


def on_sheet(V, field, wide):
    """picture coordinates inside a field, `wide` units across it, folded back at its edges"""
    fold = lambda t: np.abs(np.mod(t, 2) - 1)
    u, v = fold((V[:, 0] + V[:, 2] * .8) / wide), fold((V[:, 1] + V[:, 2] * .3) / wide)
    i, j = FIELD[field]
    return np.stack([(i + .04 + .92 * u) / 4, 1 - (j + .04 + .92 * v) / 4], 1).astype(f32)


def solid(fn, lo, hi, cell, n, field, tint=None, wide=2.4):
    """a shape in about n triangles, wearing the exact normals of the fine one"""
    v, f, _ = S.mesh(fn, lo, hi, cell)
    v, f = P.lighter(v, f, n)
    # corners go back onto the surface the thinning lifted them from
    for _ in range(3):
        d = fn(v.astype(f32))
        v = (v - S.normals(fn, v.astype(f32), cell * .5) * d[:, None] * .9).astype(f32)
    N = S.normals(fn, v, cell * .6)
    g = dict(mat='things', V=v, F=f, N=N, UV=on_sheet(v, field, wide))
    if tint is not None:
        g['tint'] = np.broadcast_to(np.asarray(tint(v, N) if callable(tint) else tint, f32), v.shape).copy()
    return g


# ---- the cat ---------------------------------------------------------------------------------------
def cat(p):
    q = X.mirrored(p)
    y, z = p[:, 1], p[:, 2]
    d = S.bar(p, (0, .98, -.62), (0, 2.30, .06), .74, .52)                            # the back, sloping up to the shoulders
    d = smin(d, S.egg(q, (.50, .80, -.42), (.47, .80, .92)), .16)                     # haunches
    d = smin(d, S.bar(p, (0, 2.35, .24), (0, 1.35, .32), .47, .36), .22)              # chest
    d = smin(d, S.egg(q, (.38, 2.02, .16), (.21, .62, .36)), .14)                     # shoulders
    d = smin(d, S.bar(p, (0, 2.40, .12), (0, 3.42, .30), .44, .285), .22)             # a long neck
    leg = S.bar(q, (.225, 2.0, .42), (.215, .34, .70), .235, .150)
    leg = smin(leg, S.egg(q, (.215, .145, .90), (.185, .155, .31)), .12)
    for k in (-.105, 0, .105):
        leg = smin(leg, S.egg(q, (.215 + k, .10, 1.12), (.062, .095, .12)), .035)
    d = smin(d, leg, .10)
    hind = S.egg(q, (.60, .14, .42), (.185, .15, .56))
    for k in (-.10, 0, .10):
        hind = smin(hind, S.egg(q, (.60 + k, .10, .92), (.060, .09, .12)), .035)
    d = smin(d, hind, .07)
    tail = [(0, .42, -1.34), (.50, .24, -1.40), (.98, .17, -1.02), (1.13, .15, -.35), (1.08, .15, .32), (.93, .14, .86), (.80, .14, 1.02)]
    d = smin(d, S.rope(p, tail, [.17, .15, .13, .12, .11, .10, .08]), .06)
    # the head: a wedge from the cheeks to a small square muzzle
    h = S.egg(p, (0, 3.74, .34), (.415, .40, .48))
    h = smin(h, S.egg(q, (.165, 3.62, .52), (.235, .215, .30)), .12)
    h = smin(h, S.bar(p, (0, 3.81, .60), (0, 3.665, .92), .155, .085), .13)
    h = smin(h, S.egg(q, (.062, 3.575, .925), (.098, .078, .115)), .045)
    h = smin(h, S.egg(p, (0, 3.485, .875), (.085, .055, .11)), .04)
    # ears: tall, broad at the foot, open to the front
    e = S.turn(q, -.13, 2, (.25, 4.0, .28))
    t = np.clip((4.70 - e[:, 1]) / .78, 0, 1.2)
    cone = np.maximum(np.hypot(e[:, 0] - .25, (e[:, 2] - .25) / .50) - .262 * t ** .72, 3.86 - e[:, 1])
    cone = smax(cone * .8, -S.egg(e, (.26, 4.16, .42), (.150, .40, .165)), .03)
    h = smin(h, cone, .05)
    d = smin(d, h, .10)
    return smax(d, -y, .03)


ALMOND = [(.075, 3.715, .0), (.125, 3.79, .0), (.21, 3.825, .0), (.305, 3.80, .0), (.385, 3.735, .0), (.30, 3.715, .0), (.20, 3.70, .0)]


def on_face(x, y):
    """how far forward the cat's face lies at x, y"""
    z = np.full(len(x), 1.4, f32)
    for _ in range(60):
        z -= np.maximum(cat(np.stack([x, y, z], 1).astype(f32)), 0) * .8
    return z


def cat_gold(p):
    q = X.mirrored(p)
    # eyes drawn round in gold, a scarab on the brow, hoops in the ears and one in the nose
    A = np.array(ALMOND, f32)
    A[:, 2] = on_face(A[:, 0], A[:, 1])
    d = S.rope(q, A, .020, closed=True)
    d = np.minimum(d, S.egg(p, (0, 4.055, .565), (.070, .040, .10)))
    d = np.minimum(d, S.ring(S.turn(q, .5, 1, (.47, 4.0, .30)), (.47, 3.93, .30), .125, .022, 2))
    return np.minimum(d, S.ring(p, (0, 3.553, 1.030), .046, .011, 2))


def cat_eyes(p):
    q = X.mirrored(p)
    mid = np.array([.225], f32), np.array([3.755], f32)
    return np.maximum(cat(p) - .010, S.egg(q, (.225, 3.757, float(on_face(*mid)[0])), (.135, .055, .2)))


def collar():
    """the broad collar on the breast, three rows of it cut from the painted sheet"""
    sheet = 2048.
    rows = ((-.02, .10, (1056, 64), 1, 0), (.10, .23, (1880, 88), 1024 / sheet, 336 / sheet), (.23, .50, (1120, 176), 1, 0))
    n, out = 44, []
    a = np.linspace(0, 2 * np.pi, n + 1)
    for s0, s1, (top, high), wide, left in rows:
        P_, U, F = [], [], []
        for j, s in enumerate((s0, s0 + .012, s1 - .012, s1)):
            o = np.stack([0 * a, np.full(n + 1, 2.86 - s), np.full(n + 1, .20)], 1)
            way = np.stack([np.sin(a), -.62 * np.cos(a), np.cos(a)], 1)
            t, lift = np.full(n + 1, .1), (.012, .046, .046, .012)[j]
            for _ in range(80):
                t += np.clip(lift - cat((o + way * t[:, None]).astype(f32)), -.1, .1) * .7
            P_.append(o + way * t[:, None])
            v = np.clip((s - s0) / (s1 - s0), .06, .94)
            U.append(np.stack([left + a / (2 * np.pi) * wide, np.full(n + 1, 1 - (top + high * (1 - v)) / sheet)], 1))
        for j in range(3):
            for i in range(n):
                k = j * (n + 1) + i
                F += [(k, k + n + 1, k + 1), (k + 1, k + n + 1, k + n + 2)]
        V, F = np.concatenate(P_).astype(f32), np.array(F)
        N = P.smooth(V, F)
        N[0::n + 1] = N[n::n + 1] = (N[0::n + 1] + N[n::n + 1]) / 2
        if (N * (V - [0, 2.6, .2])).sum() < 0:
            F, N = F[:, ::-1], -N
        out.append((V, F, N, np.concatenate(U).astype(f32)))
    m = P.join(*out)
    return dict(mat='art', V=m[0], F=m[1], N=m[2], UV=m[3])


# ---- the king ----------------------------------------------------------------------------------------
K, CHIN, SEAT = .235, 7.22, 3.30


def on_head(p):
    """the Sphinx's head at a king's size"""
    return np.stack([p[:, 0] / K, (p[:, 1] - CHIN) / K + 11.2, (p[:, 2] + .46) / K + 1.5], 1)


def torso(p):
    q = X.mirrored(p)
    t = S.bar(p, (0, 4.15, -.62), (0, 5.15, -.56), .80, .74)                           # the waist
    t = smin(t, S.egg(p, (0, 6.02, -.55), (1.42, 1.22, .74)), .45)                     # the chest
    t = smin(t, S.egg(q, (.60, 6.10, .02), (.66, .46, .30)), .16)
    t = smin(t, S.bar(q, (0, 6.62, -.55), (1.42, 6.58, -.55), .44, .47), .22)          # shoulders
    t = smin(t, S.bar(p, (0, 6.6, -.5), (0, 7.4, -.42), .50, .44), .18)
    # the furrow down the middle, and the navel
    t = smax(t, -S.bar(p, (0, 5.05, .30), (0, 5.85, .37), .075, .10), .16)
    return smax(t, -S.ball(p, (0, 4.93, .24), .085), .05)


def king(p):
    q = X.mirrored(p)
    foot = S.box(q, (.64, .26, 2.20), (.34, .30, 1.02), .20)
    foot = smin(foot, S.bar(q, (.64, .62, 1.55), (.64, .42, 2.55), .34, .20), .2)
    for k in (-.21, -.07, .07, .21):
        foot = smin(foot, S.egg(q, (.64 + k, .14, 3.22 - abs(k) * .35), (.085, .12, .20)), .05)
    foot = smin(foot, S.egg(S.turn(q, 0), (.64, .74, 1.60), (.40, .15, .17)), .10)     # ankles
    d = smin(foot, S.bar(q, (.64, .55, 1.55), (.66, 2.05, 1.52), .29, .40), .22)       # shins, with their calves
    d = smin(d, S.bar(q, (.66, 2.05, 1.52), (.68, 3.25, 1.66), .40, .42), .15)
    d = smin(d, S.egg(q, (.68, 2.35, 1.26), (.46, .92, .42)), .16)
    d = smin(d, S.bar(q, (.66, .95, 1.84), (.68, 3.02, 2.02), .055, .075), .16)         # the edge of the shin
    d = smin(d, S.egg(q, (.68, 3.42, 1.90), (.40, .42, .30)), .14)                    # knees: the cap, and what lies round it
    d = smin(d, S.egg(q, (.68, 3.44, 2.14), (.21, .24, .12)), .06)
    d = smin(d, S.egg(q, (.68, 3.10, 2.08), (.27, .10, .10)), .07)
    d = smin(d, S.bar(q, (.74, 3.82, -.9), (.68, 3.60, 1.55), .60, .48), .18)          # thighs
    d = smin(d, torso(p), .25)
    a = S.bar(q, (1.66, 6.50, -.55), (1.72, 5.35, -.52), .40, .36)                     # arms
    a = smin(a, S.egg(q, (1.70, 6.42, -.55), (.44, .52, .46)), .15)
    a = smin(a, S.bar(q, (1.72, 5.35, -.52), (1.66, 4.78, -.28), .36, .35), .12)
    a = smin(a, S.egg(q, (1.50, 4.78, -.02), (.36, .34, .52)), .15)
    a = smin(a, S.bar(q, (1.66, 4.78, -.28), WRIST, .32, .185), .12)
    return smin(d, a, .06)


WRIST = (.98, 4.46, .88)


def hands(p):
    """flat on the knees, the fingers side by side"""
    q = S.turn(X.mirrored(p) - np.array(WRIST, f32), .13)                                # z runs along the fingers now
    q = S.turn(q, .115, 0)
    d = S.bar(q, (0, 0, -.22), (0, -.02, .10), .185, .155)
    d = smin(d, S.box(q, (0, -.045, .30), (.255, .088, .27), .08), .10)
    f = None
    for x, l, r in ((-.192, .93, .064), (-.066, 1.02, .068), (.064, .98, .067), (.188, .86, .060)):
        g = S.bar(q, (x, -.035, .48), (x * 1.06, -.065, l), r + .006, r - .008)
        g = np.minimum(g, S.egg(q, (x * 1.05, .010, l - .035), (r * .55, .028, .055)))     # nails
        f = g if f is None else np.minimum(f, g)
    d = smin(d, f, .035)
    return smin(d, S.rope(q, [(-.20, -.04, .16), (-.335, -.055, .40), (-.355, -.07, .66)], [.085, .075, .058]), .05)


def bands(p):
    """gold on the upper arms and the wrists"""
    q = X.mirrored(p)
    on = lambda a, b, r0, r1, at, half: np.maximum(S.bar(q, a, b, r0, r1), np.abs(((q - np.array(a, f32)) @ (np.array(b, f32) - np.array(a, f32))) / np.linalg.norm(np.array(b) - np.array(a)) - at) - half)
    up = np.minimum(on((1.70, 6.50, -.55), (1.72, 5.35, -.52), .47, .42, .86, .10), on((1.70, 6.50, -.55), (1.72, 5.35, -.52), .455, .405, .70, .025))
    way = float(np.linalg.norm(np.array(WRIST) - np.array((1.66, 4.78, -.28))))
    return np.minimum(up, on((1.66, 4.78, -.28), WRIST, .35, .228, way - .06, .13))


def kilt(p):
    """linen in fine pleats from the belt to above the knee, a stiff panel in the middle"""
    q = X.mirrored(p)
    x, y, z = q[:, 0], p[:, 1], p[:, 2]
    d = S.bar(q, (.74, 3.80, -.9), (.68, 3.68, 1.55), .70, .575)
    d = smin(d, S.box(p, (0, 3.70, .30), (.70, .42, 1.45), .2), .30)
    d = smin(d, S.bar(p, (0, 4.05, -.62), (0, 4.72, -.60), .90, .83), .25)
    pleat = np.mod((x * .42 + z + .25 * y) * 3.7, 1)                                    # laid over one another, not waved
    d = d - .062 * (pleat * step(1, .86, pleat) - .4) * step(.26, .34, x) * step(4.66, 4.45, y)
    d = smax(d, z - 1.72, .02)
    return np.maximum(d, y - 4.80)


def apron(p):
    """the panel that hangs between the knees, pleated across"""
    y, z = p[:, 1], p[:, 2]
    along = np.where(z > 1.72, 4.36 - y, z - 1.80)                                      # down its front, or back along the lap
    d = S.box(p, (0, 3.68, .86), (.40, .68, .96), .06)
    d = d - .020 * np.abs(np.sin(along * 14))
    return np.maximum(d, np.abs(p[:, 0]) - np.interp(np.where(z > 1.72, y, 4.36 + (1.8 - z) * .5), [3.0, 4.36, 5.2], [.40, .28, .14]))


def belt(p):
    return np.minimum(np.maximum(np.minimum(torso(p), kilt(p)) - .045, np.abs(p[:, 1] - 4.80 + .10 * p[:, 2]) - .105), S.box(p, (0, 4.82, .305), (.24, .15, .05), .04))


def rows(k):
    """one ring of the broad collar, and the belt"""
    def f(p):
        r = np.sqrt(p[:, 0] ** 2 * .82 + (p[:, 1] - 7.24) ** 2 + (p[:, 2] + .30) ** 2 * .7)
        return np.maximum(king(p) - .035 - .012 * (k % 2), np.abs(r - (.92 + k * .155)) - .066)
    return f


def crown(p):
    """the double crown: the white within the red"""
    y, z = p[:, 1], p[:, 2]
    r = np.hypot(p[:, 0], (z + .52 + .10 * (y - 8.6)) * .94)
    red = np.abs(r - (.66 + .10 * (y - 8.6))) - .06
    red = np.maximum(np.maximum(red, y - 9.42), 8.42 - y)
    tall = np.maximum(np.maximum(np.maximum(np.abs(r - (.70 + .10 * (y - 8.6))) - .07, y - 10.6), 9.2 - y), .52 - np.abs(np.arctan2(p[:, 0], -(z + .52))) * -1 - 1.0)
    return np.minimum(red, tall)


def white(p):
    q = p.copy()
    q[:, 2] += .52 + .10 * (p[:, 1] - 8.6)
    y = q[:, 1]
    r = np.hypot(q[:, 0], q[:, 2])
    prof = np.interp(y, [8.3, 9.0, 9.6, 10.2, 10.6, 10.78, 11.0, 11.25, 11.38], [.60, .64, .60, .42, .25, .19, .24, .20, .0])
    return np.maximum((r - prof) * .8, 8.35 - y)


def main(out, head, what):
    if 'cat' in what:
        P.save(f'{out}/cat.part', [solid(cat, (-1.35, -.05, -1.7), (1.35, 4.98, 1.45), .034, 5600, 'black'), solid(cat_gold, (-.8, 3.3, 0), (.8, 4.3, 1.3), .012, 1500, 'gold'), solid(cat_eyes, (-.6, 3.5, .2), (.6, 4.0, 1.1), .010, 240, 'glass'), collar()])
    if 'king' in what:
        dye = lambda *c: np.array(c, f32) / np.array([.716, .479, .227], f32)          # paint on the stone's own colour
        SKIN, LINEN, BLUE, GOLD, RED = dye(.40, .195, .095), dye(.72, .64, .49), dye(.045, .115, .33), dye(.74, .47, .14), dye(.42, .095, .045)
        gs = [solid(king, (-2.3, -.05, -1.7), (2.3, 7.5, 3.6), .055, 3700, 'stone', SKIN), solid(hands, (-1.5, 3.9, .5), (1.5, 4.9, 2.2), .018, 1500, 'stone', SKIN),
              solid(kilt, (-1.8, 2.8, -1.8), (1.8, 5.0, 1.9), .030, 2700, 'stone', LINEN), solid(apron, (-.5, 2.9, -.4), (.5, 4.5, 1.95), .022, 560, 'stone', GOLD),
              solid(belt, (-1.2, 4.4, -1.7), (1.2, 5.1, .6), .025, 420, 'stone', GOLD), solid(bands, (-2.4, 4.1, -1.2), (2.4, 6.1, 1.2), .025, 640, 'stone', GOLD)]
        for k, c in enumerate((GOLD, BLUE, GOLD, RED, GOLD)):
            gs.append(solid(rows(k), (-1.9, 5.2, -1.5), (1.9, 7.2, .8), .040, 300, 'stone', c))

        def cloth(p):
            h = on_head(p)
            return np.minimum(X.cloth(h)[0], X.skull(h)) * K

        def stripes(v, n):
            h = on_head(v)
            _, a, y, _, _ = X.cloth(h)
            s = step(-.2, .2, np.sin(a))[:, None]
            on = step(17.3, 16.7, y)[:, None]
            return (GOLD * (1 - s) + BLUE * s) * on + GOLD * (1 - on)
        gs.append(solid(cloth, (-1.7, 5.9, -1.5), (1.7, 9.0, .9), .036, 1900, 'stone', stripes))
        gs.append(solid(lambda p: X.extras(on_head(p)) * K, (-.9, 6.1, -.6), (.9, 9.0, 1.1), .026, 620, 'stone', lambda v, n: np.where((v[:, 1] > 8.4)[:, None], GOLD, np.where((v[:, 1] < 7.3)[:, None], BLUE, SKIN))))
        gs.append(solid(crown, (-1.1, 8.3, -1.8), (1.1, 10.7, .6), .040, 440, 'stone', RED))
        gs.append(solid(white, (-.8, 8.3, -1.5), (.8, 11.45, .3), .045, 280, 'stone', LINEN))
        # the face: the pieces' pharaoh, as on the Sphinx
        z = np.load(head)
        V, F = z['V'].astype(f32), z['F'].astype(np.int64)
        V = np.stack([V[:, 0] * 27, (V[:, 1] - .705) * 27 + 11.05, V[:, 2] * 27 + 3.25], 1)
        V, F = P.cut(V, F, lambda v: (v[:, 1] > 10.6) & (v[:, 2] > 3.0))
        V = np.stack([V[:, 0] * K, (V[:, 1] - 11.2) * K + CHIN, (V[:, 2] - 1.5) * K - .46], 1).astype(f32)
        V, F = P.lighter(V, F, 1300)
        gs.append(dict(mat='things', V=V, F=F, N=P.smooth(V, F), UV=on_sheet(V, 'stone', 2.4), tint=np.broadcast_to(SKIN, V.shape).copy()))
        # drawn eyes: black rims and brows, white and dark balls
        dark, ball = dye(.03, .024, .022), dye(.78, .72, .62)
        def rims(p):
            q = X.mirrored(on_head(p)); q[:, 2] -= .24
            up = S.rope(q, [(.30, 14.62, 4.42), (.55, 14.95, 4.62), (.95, 15.10, 4.66), (1.40, 14.98, 4.46), (1.72, 14.74, 4.12), (2.15, 14.70, 3.62)], [.07, .11, .12, .11, .09, .07])
            lo = S.rope(q, [(.30, 14.60, 4.42), (.60, 14.42, 4.58), (1.0, 14.34, 4.60), (1.42, 14.46, 4.42), (1.72, 14.70, 4.12)], [.06, .08, .085, .08, .06])
            brow = S.rope(q, [(.36, 15.56, 4.82), (.85, 15.72, 4.92), (1.45, 15.62, 4.66), (1.95, 15.34, 4.10), (2.25, 15.14, 3.62)], [.12, .15, .14, .12, .07])
            return np.minimum(np.minimum(up, lo), brow) * K
        def balls(p):
            q = X.mirrored(on_head(p)); q[:, 2] -= .24
            return S.egg(q, (.98, 14.72, 4.13), (.66, .40, .52)) * K
        gs.append(solid(rims, (-.62, 7.9, -.1), (.62, 8.4, .6), .016, 420, 'stone', dark))
        gs.append(solid(balls, (-.45, 7.9, -.1), (.45, 8.2, .55), .020, 160, 'stone', lambda v, n: np.where((np.hypot(np.abs(v[:, 0]) - .98 * K, v[:, 1] - ((14.72 - 11.2) * K + CHIN)) < .062)[:, None], dark, ball)))
        # one mesh
        m = P.join(*[(g['V'], g['F'], g['N'], g['UV'], g['tint']) for g in gs])
        P.save(f'{out}/king.part', [dict(mat='things', V=m[0], F=m[1], N=m[2], UV=m[3], tint=m[4])])


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], (sys.argv[3] if len(sys.argv) > 3 else 'cat,king').split(','))
