"""The guests of the ball, told in metres: he 1.80 m, she 1.66 m high, feet at y = 0, looking to +z.
    gent(arms, coat, seed, cell), lady(arms, gown, seed, cell)      -> [(V, F, stuff, {col, smooth})...]
    couple(seed, coat, gown, cell)      both in a waltz's hold: he looks to +z, she stands .42 m before him and looks back
arms: 'waltz', 'rest', or for both sides (-x, +x) an elbow and a hand. stuff: cloth, silk, skin, hair, leather, linen, gold, gem.
The painted hall (./ball.py) takes them fine, the couples that turn before it (./parts.py) coarse."""
import math
import numpy as np
import sdf as S
from vista import spun, tube

TAU = math.tau
ARMS = {'gent': {'waltz': (((-.37, 1.21, .17), (-.07, 1.19, .47)), ((.43, 1.25, .06), (.62, 1.43, .21))),
                 'rest': (((-.29, 1.17, -.08), (-.10, 1.03, -.17)), ((.27, 1.18, -.01), (.26, .94, .07))),
                 'play': (((-.34, 1.18, .10), (-.12, 1.30, .36)), ((.33, 1.20, .12), (.20, 1.42, .40)))},
        'lady': {'waltz': (((-.37, 1.22, .07), (-.62, 1.43, .21)), ((.33, 1.27, .17), (.21, 1.47, .33))),
                 'rest': (((-.25, 1.08, .03), (-.07, 1.12, .24)), ((.25, 1.09, .01), (.09, 1.02, .21)))}}
COATS = {'white': ((.80, .77, .70), (.50, .03, .05)), 'red': ((.52, .028, .04), (.78, .75, .68)), 'green': ((.03, .13, .085), (.50, .03, .05)), 'blue': ((.035, .075, .24), (.50, .03, .05)), 'black': ((.020, .020, .024), (.020, .020, .024))}
egg = lambda at, r, n=8: tuple([a if i else np.asarray(a) * r + at for i, a in enumerate(spun([(math.sin(q), -math.cos(q)) for q in np.linspace(.05, math.pi - .05, max(4, n * 3 // 4))], n))])


def solid(f, lo, hi, cell):
    return S.mesh(f, lo, hi, cell)[:2]


def gent(arms='rest', coat='white', seed=0, cell=.022, stride=.13):
    r, (main, trim) = np.random.default_rng(seed), COATS[coat]
    arms = ARMS['gent'].get(arms, arms) if isinstance(arms, str) else arms
    dress = coat == 'black'                                           # a tail coat; the others wear uniforms
    flat = np.array((1, 1, 1.22))
    head = np.array((r.uniform(-.01, .01), 1.665, .015))

    def tunic(p):
        q = p * flat
        d = S.bar(q, (0, 1.05, 0), (0, 1.36, .005), .125, .168)
        d = S.smin(d, S.bar(q, (0, 1.06, 0), (0, .92, -.01), .128, .150), .05)
        d = S.smin(d, S.bar(p, (-.165, 1.425, 0), (.165, 1.425, 0), .066), .06)
        d = S.smin(d, S.bar(p, (0, 1.46, .005), (0, 1.535, .012), .066, .060), .02)
        if dress:                                                     # the tails behind
            d = S.smin(d, S.box(p, (0, .72, -.085), (.095, .26, .020), .015), .04)
        for s, (e, h) in zip((-1, 1), arms):
            d = S.smin(d, np.minimum(S.bar(p, (s * .185, 1.42, 0), e, .066, .052), S.bar(p, e, np.asarray(e) + .80 * (np.asarray(h) - e), .052, .043)), .025)
        return d

    def legs(p):
        d = np.full(len(p), 9.0, np.float32)
        for s, z in ((-1, stride), (1, -stride)):
            d = np.minimum(d, S.bar(p, (s * .085, .93, 0), (s * .095, .48, z * .75), .098, .068))
        return d if not dress else np.minimum(d, np.minimum(*[S.bar(p, (s * .095, .50, z * .75), (s * .10, .06, z), .066, .052) for s, z in ((-1, stride), (1, -stride))]))

    def boots(p):
        d = np.full(len(p), 9.0, np.float32)
        for s, z in ((-1, stride), (1, -stride)):
            if not dress:
                d = np.minimum(d, S.bar(p, (s * .095, .50, z * .75), (s * .10, .07, z), .078, .050))
            d = np.minimum(d, S.egg(p, (s * .105, .045, z + .055), (.048, .045, .125)))
        return d

    def skin(p):
        return np.minimum(S.smin(S.egg(p, head, (.073, .100, .086)), S.egg(p, head - (0, .055, -.022), (.050, .055, .055)), .03), np.minimum(S.egg(p, head + (0, -.012, .092), (.014, .026, .022)), np.minimum(S.egg(p, head + (-.075, -.005, -.005), (.012, .028, .018)), S.egg(p, head + (.075, -.005, -.005), (.012, .028, .018)))))

    def hair(p):
        q = p - head
        return S.smax(S.egg(q, (0, .016, -.012), (.082, .100, .094)), .040 - q[:, 1] + (q[:, 2] - .02) * .95, .02)
    out = []
    put = lambda f, lo, hi, stuff, col, k=1.0: out.append((*solid(f, lo, hi, cell * k), stuff, {'col': col, 'smooth': True}))
    put(tunic, (-.78, .40 if dress else .62, -.34), (.78, 1.66, .66), 'cloth', main)
    put(legs, (-.24, .0, -.36), (.24, 1.06, .36), 'cloth', main if dress else (.78, .76, .70))
    put(boots, (-.24, -.02, -.36), (.24, .62, .38), 'leather', (.014, .013, .016))
    put(skin, (-.12, 1.50, -.12), (.12, 1.80, .16), 'skin', (1, 1, 1), .72)
    tone = np.array([(.050, .030, .020), (.11, .065, .035), (.26, .17, .09), (.36, .34, .32)][r.integers(4)])
    put(hair, (-.12, 1.56, -.14), (.12, 1.82, .14), 'hair', tone, .72)
    for e in (-1, 1):                                                 # eyes, brows, a moustache
        out.append((*egg(head + (e * .030, .012, .078), (.012, .010, .010), 6), 'leather', {'col': (.02, .02, .02), 'smooth': True}))
        out.append((*egg(head + (e * .031, .034, .078), (.020, .005, .010), 6), 'hair', {'col': tone, 'smooth': True}))
        if seed % 4:
            out.append((*egg(head + (e * .024, -.040, .086), (.034, .012, .014), 6), 'hair', {'col': tone, 'smooth': True}))
    for s, (e, h) in zip((-1, 1), arms):
        e, h = np.asarray(e), np.asarray(h)
        out.append((*egg(h, (.040, .046, .046), 8), 'linen', {'smooth': True}))
        if not dress:
            out.append((*tube([e + .60 * (h - e), e + .82 * (h - e)], .050, 9), 'cloth', {'col': trim, 'smooth': True}))
            out.append((*egg((s * .195, 1.482, 0), (.085, .020, .072), 10), 'gold', {'smooth': True}))      # epaulettes with a fringe
            a, f = spun([(.060, -.050), (.084, .0)], 14)
            out.append((np.asarray(a) * (1, 1, .85) + (s * .205, 1.475, 0), f, 'gold', {'smooth': True}))
    if dress:
        z, y = .150, 1.30
        V = np.array([(0, 1.02, .118), (.030, 1.02, .116), (.075, y + .16, .110), (0, y + .20, .100), (-.075, y + .16, .110), (-.030, 1.02, .116)]) + (0, 0, .034)
        out.append((V, [(0, 1, 2, 3), (0, 3, 4, 5)], 'linen', {'smooth': False}))
        for e in (-1, 1):
            out.append((*egg((e * .022, 1.503, .078), (.026, .014, .010), 6), 'linen', {'smooth': True}))
        out.append((*egg((0, 1.535, .030), (.066, .016, .058), 10), 'linen', {'smooth': True}))
    else:
        a, f = spun([(.068, 1.482), (.066, 1.538)], 14)
        out.append((np.asarray(a) + (0, 0, .010), f, 'cloth', {'col': trim, 'smooth': True}))
        a, f = spun([(.154, 1.00), (.160, 1.025), (.154, 1.05)], 18)
        out.append((np.asarray(a) * (1, 1, .84), f, 'gold', {'smooth': True}))
        for y0, y1, r0, r1, c in ((1.01, .795, .150, .212, main), (.795, .765, .213, .217, trim)):      # the skirt of the coat
            a, f = spun([(r1, y1), (r0, y0)], 24)
            out.append((np.asarray(a) * (1, 1, .88), f, 'cloth', {'col': c, 'smooth': True}))
        for i in range(6):                                            # buttons and braid
            y = 1.10 + i * .055
            out.append((*egg((0, y, .134 + .012 * i / 5), (.011, .011, .010), 6), 'gold', {'smooth': True}))
        P = [(-.15 + .30 * t, 1.44 - .36 * t - .03 * math.sin(t * math.pi), .100 + .052 * math.sin(math.pi * min(1, .15 + t * .8))) for t in np.linspace(0, 1, 9)]
        out.append((*tube(P, .020, 5), 'silk', {'col': (.10, .22, .60) if coat != 'blue' else (.62, .05, .07), 'smooth': True}))      # a ribbon across the breast
    return out


def lady(arms='rest', gown=(.8, .74, .62), seed=0, cell=.022, turns=72, sway=.35):
    r, gown = np.random.default_rng(seed + 50), np.asarray(gown)
    fan = arms == 'rest'
    arms = ARMS['lady'].get(arms, arms) if isinstance(arms, str) else arms
    head = np.array((0, 1.548, .015))
    flat = np.array((1, 1, 1.18))

    def bodice(p):
        d = S.bar(p * flat, (0, 1.02, 0), (0, 1.25, .008), .094, .128)
        for s in (-1, 1):
            d = S.smin(d, S.egg(p, (s * .052, 1.225, .070), (.060, .058, .058)), .03)
            d = np.minimum(d, S.egg(p, (s * .162, 1.325, .0), (.060, .056, .062)))
        return S.smax(d, p[:, 1] - 1.275 - .55 * np.abs(p[:, 0]) + .10 * (p[:, 2] < 0), .012)

    def skin(p):
        d = S.smin(S.egg(p, head, (.064, .089, .076)), S.egg(p, head - (0, .050, -.018), (.040, .046, .046)), .03)
        d = np.minimum(d, S.egg(p, head + (0, -.012, .080), (.011, .020, .018)))
        d = S.smin(d, S.bar(p, (0, 1.32, .0), (0, 1.48, .012), .040, .037), .03)
        d = S.smin(d, S.bar(p * flat, (0, 1.22, .006), (0, 1.335, .0), .112, .060), .03)
        d = S.smin(d, S.bar(p, (-.135, 1.340, 0), (.135, 1.340, 0), .047), .035)
        for s, (e, h) in zip((-1, 1), arms):
            d = S.smin(d, S.bar(p, (s * .150, 1.335, 0), e, .043, .035), .02)
        return d

    def gloves(p):
        d = np.full(len(p), 9.0, np.float32)
        for s, (e, h) in zip((-1, 1), arms):
            e, h, sh = np.asarray(e), np.asarray(h), np.array((s * .150, 1.335, 0))
            d = np.minimum(d, np.minimum(S.bar(p, e + .22 * (sh - e), e, .044, .040), np.minimum(S.bar(p, e, h, .039, .027), S.egg(p, h, (.032, .036, .036)))))
        return d

    def hair(p):
        q = p - head
        d = S.smax(S.egg(q, (0, .022, -.014), (.080, .096, .092)), .030 - q[:, 1] + (q[:, 2] - .01) * .95, .02)
        return S.smin(d, S.egg(q, (0, .068, -.070), (.054, .050, .056)), .03)
    out = []
    put = lambda f, lo, hi, stuff, col, k=1.0: out.append((*solid(f, lo, hi, cell * k), stuff, {'col': col, 'smooth': True}))
    put(bodice, (-.26, .90, -.18), (.26, 1.44, .20), 'silk', gown)
    put(skin, (-.70, 1.12, -.20), (.70, 1.68, .30), 'skin', (1, 1, 1), .8)
    put(gloves, (-.74, .90, -.20), (.74, 1.56, .50), 'linen', (1, 1, 1), .9)
    tone = np.array([(.060, .034, .020), (.16, .080, .035), (.40, .26, .12), (.10, .045, .025)][r.integers(4)])
    put(hair, (-.12, 1.46, -.20), (.12, 1.72, .12), 'hair', tone, .72)
    # the skirt: folds that grow towards the hem and are swept round by the turn
    n, a = turns, np.arange(turns) / turns * TAU
    t = np.array([0, .08, .17, .28, .40, .52, .598, .602, .70, .704, .80, .898, .902, 1])[:, None]
    rows = len(t)
    ph = r.uniform(0, TAU, 3)
    fold = np.sin(9 * a + ph[0] + 1.6 * t) + .55 * np.sin(16 * a + ph[1] - .8 * t) + .3 * np.sin(5 * a + ph[2])
    R = .098 + .50 * t ** 1.15 * (1 + .15 * np.cos(a + math.pi / 2)) + .042 * t ** 1.1 * fold
    b = a + sway * t ** 1.5
    V = np.stack([R * np.cos(b), 1.035 - 1.015 * t + .012 * t * np.sin(3 * a + ph[1]), R * np.sin(b)], -1)
    i = (np.arange(rows - 1)[:, None] * n + np.arange(n)[None]).reshape(-1)
    j = (np.arange(rows - 1)[:, None] * n + (np.arange(n)[None] + 1) % n).reshape(-1)
    light = np.clip(gown * 1.0 + (1 - gown) * .45, 0, .86)
    col = np.where(((t > .90) | ((t > .60) & (t < .701)))[..., None], light, gown) * (1 + .10 * np.clip(fold, -1, 1)[..., None] * t[..., None])
    out.append((V.reshape(-1, 3), np.stack([i, j, j + n, i + n], 1), 'silk', {'col': np.clip(col, 0, 1).reshape(-1, 3), 'smooth': True}))
    a, f = spun([(.103, 1.005), (.110, 1.03), (.103, 1.055)], 18)
    out.append((np.asarray(a) * (1, 1, .88), f, 'silk', {'col': light, 'smooth': True}))
    for q in np.linspace(-1.15, 1.15, 9):                             # a diadem, a necklace, drops at the ears
        h = .014 + .026 * math.cos(q * 1.2) ** 2
        out.append((*egg(head + (math.sin(q) * .073, .062 + h * .6, .010 + math.cos(q) * .066), (.0085, h, .0085), 5), 'gem', {'smooth': False}))
    for q in np.linspace(-1.2, 1.2, 9):
        out.append((*egg((math.sin(q) * .056, 1.405 - .030 * math.cos(q), .012 + math.cos(q) * .058), (.0095, .0095, .0095), 5), 'gem', {'smooth': False}))
    for e in (-1, 1):
        out.append((*egg(head + (e * .064, -.045, .006), (.007, .015, .007), 5), 'gem', {'smooth': False}))
        out.append((*egg(head + (e * .026, .008, .070), (.011, .008, .008), 6), 'leather', {'col': (.02, .02, .02), 'smooth': True}))
        out.append((*egg(head + (e * .027, .027, .069), (.017, .004, .008), 6), 'hair', {'col': tone, 'smooth': True}))
    out.append((*egg(head + (0, -.050, .068), (.018, .008, .010), 6), 'silk', {'col': (.55, .06, .08), 'smooth': True}))
    if fan:                                                           # a fan of white feathers
        h = np.asarray(arms[0][1]) + (.01, .02, .03)
        for q in np.linspace(-1.1, 1.1, 9):
            out.append((*egg(h + (math.sin(q) * .11, .04 + math.cos(q) * .11, .01 * math.cos(q * 5)), (.024, .085 if abs(q) < .4 else .07, .010), 6), 'linen', {'smooth': True}))
    return out


def moved(parts, turn=0.0, at=(0, 0, 0), size=1.0):
    c, s, out = math.cos(turn), math.sin(turn), []
    for V, F, m, o in parts:
        V = np.asarray(V) * size
        out.append((np.stack([V[:, 0] * c + V[:, 2] * s, V[:, 1], -V[:, 0] * s + V[:, 2] * c], 1) + np.asarray(at), F, m, o))
    return out


def couple(seed, coat, gown, cell=.022, turns=72):
    """round the point between them"""
    return moved(gent('waltz', coat, seed, cell), 0, (0, 0, -.21)) + moved(lady('waltz', gown, seed, cell, turns), math.pi, (0, 0, .21), .985)
