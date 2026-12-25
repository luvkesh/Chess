"""People for the far views, small and plain: a few hundred dots high at most.
    hero(kind, seed)        a draped figure one unit high, in one piece, for gables and pedestals
    figure(kind, cloth, seed)   the same as a citizen, 1.75 high, with its colours: V, F, colours
    person(...)             a man or woman in three pieces (cloth, skin, hair), 1.75 high: V, F each. For crowds:
                            the cloth takes its colour from the place it is put at (vista.scatter)
    soldier(kind, ...)      a fighter or a guard: [(V, F, colour)...], each piece of one colour
    horse(p), steed(...)    a plain horse as a shape for sdf.mesh; a finer one with mane and tail
All face +z with their feet at y = 0."""
import math
import numpy as np
import sdf as S

f32, TAU = np.float32, math.tau


def hero(kind, seed=0):
    """a small draped figure one unit high, for gables and pedestals: standing, striding, sitting, lying"""
    r = np.random.default_rng(seed)
    q = r.uniform(-.06, .06, 6)

    def f(p):
        if kind == 'lying':
            d = S.bar(p, (-.42, .16, 0), (.10, .20, 0), .13, .15)
            d = S.smin(d, S.bar(p, (-.42, .16, .02), (-.86, .08, .04), .10, .05), .05)
            d = S.smin(d, S.bar(p, (.10, .20, 0), (.28, .48, 0), .15, .12), .06)
            d = S.smin(d, S.bar(p, (.30, .50, .05), (.42, .06, .12), .055, .04), .03)
            return np.minimum(d, S.egg(p, (.34, .70, 0), (.085, .10, .085)))
        if kind == 'sitting':
            d = S.bar(p, (0, .36, -.02), (0, .68, -.03), .15, .13)
            d = S.smin(d, S.bar(p, (-.07, .36, 0), (-.08, .34, .24), .10, .08), .05)
            d = S.smin(d, S.bar(p, (.07, .36, 0), (.08, .34, .24), .10, .08), .05)
            d = S.smin(d, S.bar(p, (0, .34, .24), (0, .02, .27), .14, .15), .05)
            d = S.smin(d, S.bar(p, (.15, .64, 0), (.27 + q[0], .42, .15), .05, .04), .03)
            d = S.smin(d, S.bar(p, (-.15, .64, 0), (-.29, .56 + q[1], .12), .05, .04), .03)
            d = np.minimum(d, S.box(p, (0, .17, -.06), (.17, .17, .15), .02))
            return np.minimum(d, S.egg(p, (0, .86, -.01), (.075, .09, .085)))
        w = .16 if kind == 'striding' else .05
        d = S.bar(p, (0, .50, 0), (0, .76, 0), .095, .105)
        d = S.smin(d, S.bar(p, (0, .52, 0), (-w, .03, w * .5), .10, .07), .05)
        d = S.smin(d, S.bar(p, (0, .52, 0), (w, .03, -w * .3), .10, .07), .05)
        d = S.smin(d, S.bar(p, (0, .56, .02), (0, .10, 0), .12, .15 + w * .5), .06)          # the robe
        up = .22 if kind == 'striding' else -.24
        d = S.smin(d, S.bar(p, (.11, .75, 0), (.27, .78 + up * .7 + q[2], .05), .042, .035), .03)
        d = S.smin(d, S.bar(p, (-.11, .75, 0), (-.24, .56 + q[3], .10), .042, .035), .03)
        return np.minimum(d, S.egg(p, (0, .92, .01), (.062, .078, .070)))
    lo, hi = ((-1.0, -.02, -.3), (.6, .85, .4)) if kind == 'lying' else ((-.45, -.02, -.35), (.45, 1.15, .45))
    V, F, N = S.mesh(f, lo, hi, .035)
    return V, F


def figure(kind, cloth, seed):
    """a citizen in a long robe, 1.75 m high"""
    v, f = hero(kind, seed)
    v = v * 1.75
    y = v[:, 1] / 1.75
    skin, hair = np.array((.40, .20, .115)), np.array((.05, .03, .02))
    c = np.tile(np.array(cloth), (len(v), 1))
    r = np.hypot(v[:, 0], v[:, 2]) / 1.75
    c[(y < .07) | (r > .225) & (y > .4)] = skin
    c[y > .845] = skin
    c[(y > .925) | (y > .86) & (v[:, 2] < 0)] = hair
    fold = 1 + .16 * np.sin(np.arctan2(v[:, 2], v[:, 0]) * 11 + y * 5)[:, None] * ((y < .8) & (y > .08))[:, None]
    return v, f, c * fold


def arm(p, side, how, y, z):
    """upper arm, then forearm with its hand: two shapes"""
    s = np.array((side * .125, y, z))
    e, h = {'down': ((side * .19, y - .17, z + .02), (side * .20, y - .33, z + .09)),
            'knee': ((side * .20, y - .16, z + .06), (side * .11, y - .27, z + .25)),
            'up': ((side * .23, y + .08, z + .05), (side * .19, y + .27, z + .07)),
            'wave': ((side * .26, y + .02, z + .06), (side * .31, y + .22, z + .09)),
            'out': ((side * .24, y - .05, z + .12), (side * .30, y + .02, z + .31)),
            'fold': ((side * .19, y - .15, z + .07), (-side * .04, y - .13, z + .17)),
            'hold': ((side * .20, y - .13, z + .08), (side * .19, y - .06, z + .25))}[how]
    return S.bar(p, s, e, .048, .040), np.minimum(S.bar(p, e, h, .032, .024), S.ball(p, h, .034))


def person(sit=False, arms=('down', 'down'), long=True, hair='short', lean=0.0, seed=0, cell=.030):
    """{'cloth': (V, F), 'skin': (V, F), 'hair': (V, F)}"""
    r = np.random.default_rng(seed)
    y, z = (.70, -.03 + lean * .3) if sit else (.80, lean * .25)
    head = np.array((r.uniform(-.015, .015), y + .175, z + .02 + lean * .1))

    def cloth(p):
        if sit:
            d = S.bar(p, (0, .34, -.02), (0, y - .06, z), .125, .118)
            for s in (-1, 1):
                d = S.smin(d, S.bar(p, (s * .07, .35, 0), (s * .085, .345, .23), .085, .072), .05)
                d = S.smin(d, S.bar(p, (s * .085, .34, .24), (s * .08, .08 if long else .22, .27), .070, .072 if long else .055), .04)
        else:
            d = S.bar(p, (0, .50, 0), (0, y - .06, z), .100, .115)
            foot = .06 if long else .30
            d = S.smin(d, S.bar(p, (0, .52, 0), (.0, foot, .01), .105, .135 if long else .125), .06)
            a = np.arctan2(p[:, 2], p[:, 0])
            d = d + .007 * np.sin(a * 9 + p[:, 1] * 6) * S.step(.62, .4, p[:, 1])
        d = S.smin(d, S.bar(p, (-.10, y, z), (.10, y, z), .055), .05)
        for s, how in zip((-1, 1), arms):
            d = S.smin(d, arm(p, s, how, y, z)[0], .03)
        return d

    def skin(p):
        d = np.minimum(S.egg(p, head, (.060, .078, .068)), S.bar(p, (0, y + .03, z), head - (0, .05, .01), .034))
        for s, how in zip((-1, 1), arms):
            d = np.minimum(d, arm(p, s, how, y, z)[1])
        for s in (-1, 1):
            x, zf = (s * .08, .30) if sit else (s * .055, .05)
            d = np.minimum(d, S.egg(p, (x, .025, zf), (.034, .028, .075)))
            if not long:
                d = np.minimum(d, S.bar(p, (x, .30, zf - .05), (x, .04, zf - .03), .042, .026))
        return d

    def top(p):
        q = p - head
        d = S.egg(q, (0, .012, -.010), (.071, .084, .078))
        d = S.smax(d, .045 - q[:, 1] + (q[:, 2] - .02) * .9, .02)
        if hair == 'bun':
            d = S.smin(d, S.egg(q, (0, .03, -.085), (.045, .045, .042)), .02)
        if hair == 'veil':
            d = np.minimum(d, S.smax(S.bar(q, (0, .02, -.01), (0, -.20, -.06), .086, .105), S.egg(q, (0, -.02, .075), (.060, .095, .060)) * -1, .02))
        return d
    lo, hi = (-.42, -.03, -.24), (.42, 1.14 if 'up' in arms or 'wave' in arms else 1.0, .42)
    out = {}
    for n, f in (('cloth', cloth), ('skin', skin), ('hair', top)):
        V, F, _ = S.mesh(f, lo, hi, cell if n == 'cloth' else cell * .72)
        out[n] = (V * 1.75, F)
    return out


def horse(p):
    """a galloping wooden horse, a metre and a half long, looking to +z"""
    d = S.bar(p, (0, .95, -.42), (0, 1.0, .38), .20, .21)
    d = S.smin(d, S.bar(p, (0, 1.05, .42), (0, 1.48, .70), .17, .10), .08)
    d = S.smin(d, S.bar(p, (0, 1.50, .70), (0, 1.32, 1.02), .10, .055), .04)
    for s in (-1, 1):
        d = S.smin(d, S.bar(p, (s * .11, .85, .42), (s * .12, .62, .78), .085, .055), .04)
        d = S.smin(d, S.bar(p, (s * .12, .62, .78), (s * .12, .34, .60), .05, .04), .03)
        d = S.smin(d, S.bar(p, (s * .11, .85, -.46), (s * .12, .58, -.74), .10, .06), .04)
        d = S.smin(d, S.bar(p, (s * .12, .58, -.74), (s * .12, .26, -.86), .05, .04), .03)
    return S.smin(d, S.bar(p, (0, 1.05, -.60), (0, .62, -.98), .05, .07), .04)


GAITS = {      # for each leg (fore -x, fore +x, hind -x, hind +x): knee or hock, fetlock, hoof as (height, how far forward)
    'gallop': (((.88, 1.02), (.62, 1.36), (.52, 1.48)), ((.82, .92), (.50, .70), (.40, .60)), ((.68, -.98), (.36, -1.20), (.24, -1.32)), ((.62, -.74), (.30, -.62), (.12, -.56))),
    'trot': (((.90, .92), (.62, .72), (.52, .64)), ((.72, .62), (.32, .74), (.10, .82)), ((.62, -.86), (.30, -.98), (.12, -1.04)), ((.66, -.70), (.36, -.50), (.22, -.42)))}


def steed(gait='gallop', seed=0, cell=.022, hairs=1.0, wind=1.0):
    """a horse in harness trim, 1.6 m at the withers, looking to +z, finer than horse(): {'body', 'dark' (hooves, eyes, nostrils),
    'hair' (mane, forelock, tail)}: V, F each"""
    import vista
    r = np.random.default_rng(seed)
    legs = GAITS[gait]

    def body(p):
        q = p * np.array((1.16, 1, 1), f32)
        d = S.bar(q, (0, 1.24, -.48), (0, 1.22, .40), .30, .31)
        d = S.smin(d, S.egg(p, (0, 1.20, .52), (.235, .33, .30)), .08)
        d = S.smin(d, S.egg(p, (0, 1.32, -.62), (.265, .32, .36)), .08)
        d = S.smin(d, S.bar(p, (0, 1.50, .28), (0, 1.44, .55), .12, .13), .12)
        q = p * np.array((1.55, 1, 1), f32)
        d = S.smin(d, S.bar(q, (0, 1.36, .60), (0, 1.76, .92), .265, .185), .10)
        d = S.smin(d, S.bar(q, (0, 1.74, .90), (0, 2.00, 1.02), .185, .140), .06)
        d = S.smin(d, S.bar(p, (0, 1.99, 1.08), (0, 1.67, 1.44), .098, .062), .05)
        for s in (-1, 1):
            d = S.smin(d, S.egg(p, (s * .040, 1.88, 1.13), (.060, .125, .105)), .03)
            d = S.smin(d, S.bar(p, (s * .055, 2.06, 1.02), (s * .072, 2.22, 1.00), .034, .008), .02)
        d = S.smin(d, S.egg(p, (0, 1.635, 1.46), (.058, .066, .080)), .03)
        for i, (k, f, h) in enumerate(legs):
            s, fore = (-1, 1)[i % 2], i < 2
            top, x = ((1.12, .50), .165) if fore else ((1.14, -.60), .175)
            if fore:
                d = S.smin(d, S.bar(p, (s * x, *top), (s * .155, *k), .125, .062), .05)
            else:
                stifle = (.94, (top[1] + k[1]) / 2 + .16)
                d = S.smin(d, S.bar(p, (s * x, *top), (s * .17, *stifle), .175, .115), .05)
                d = S.smin(d, S.bar(p, (s * .17, *stifle), (s * .155, *k), .100, .058), .04)
            d = S.smin(d, S.ball(p, (s * .155, *k), .066 if fore else .068), .02)
            d = S.smin(d, S.bar(p, (s * .155, *k), (s * .150, *f), .050, .038), .02)
            d = S.smin(d, S.ball(p, (s * .150, *f), .052), .02)
            d = S.smin(d, S.bar(p, (s * .150, *f), (s * .150, *h), .042, .046), .02)
        return d

    def dark(p):
        d = np.full(len(p), 9.0, f32)
        for i, (k, f, h) in enumerate(legs):
            s, a, b = (-1, 1)[i % 2], np.array((0, *f)), np.array((0, *h))
            u = (b - a) / np.linalg.norm(b - a)
            d = np.minimum(d, S.bar(p, (s * .150, *(b - u * .02)[1:]), (s * .150, *(b + u * .075)[1:]), .052, .066))
        for s in (-1, 1):
            d = np.minimum(d, np.minimum(S.egg(p, (s * .088, 1.945, 1.145), (.016, .024, .024)), S.egg(p, (s * .036, 1.655, 1.515), (.016, .024, .014))))
        return d
    out = {}
    for n, f, lo, hi in (('body', body, (-.42, .0, -1.40), (.42, 2.30, 1.60)), ('dark', dark, (-.30, -.10, -1.50), (.30, 2.05, 1.66))):
        out[n] = S.mesh(f, lo, hi, cell if n == 'body' else cell * .8)[:2]
    H = []
    n = int(46 * hairs)
    for i in range(n):                                                # the mane, blown back along the crest; the forelock
        t = i / (n - 1)
        a = np.array((r.uniform(-.02, .02), 1.60 + .50 * t, .56 + .46 * t))
        s, l = 1 if r.random() < .8 else -1, r.uniform(.30, .44)
        H.append(vista.tube([a, a + (s * .10, .04, -.10 * wind), a + (s * .17, -.06 * l, -.62 * l * wind), a + (s * .19 + r.normal(0, .03), -.55 * l, -1.15 * l * wind)], [.026, .030, .022, .004], 5))
    n = int(40 * hairs)
    for i in range(n):                                                # the tail
        q, l = r.normal(0, .045, 2), r.uniform(.8, 1.1)
        a = np.array((q[0] * .5, 1.46 + q[1] * .5, -.90))
        H.append(vista.tube([a, a + (q[0], .06, -.18), a + (q[0] * 3, -.10 * l, -.48 * l), a + (q[0] * 5, -.46 * l, -.72 * l * (1 + .4 * wind)), a + (q[0] * 6 + r.normal(0, .04), -.92 * l, -.80 * l * (1 + .7 * wind))], [.030, .036, .034, .024, .004], 5))
    out['hair'] = vista.heap(H)
    return out


BRONZE, STEEL, GOLD, SKIN = (.42, .25, .10), (.34, .34, .35), (.75, .47, .13), (.42, .22, .125)


def soldier(kind='murmillo', main=(.50, .045, .03), cell=.022, seed=0, salute=False):
    """murmillo: great shield, fish-crested helmet, sword; thraex: small square shield, plumed helmet; net: a bare-headed
    man with net and trident; guard: mail, oval shield, spear, cloak; horn: a man with a round horn; bearer: a standard.
    salute: the right arm raised, and what is in its hand"""
    out = []
    lo, hi = (-.62, -.03, -.45), (.62, 1.42, .62)

    def put(f, c, k=1.0, box=None):
        V, F, _ = S.mesh(f, *(box or (lo, hi)), cell * k)
        if len(F):
            out.append((V * 1.8, F, c))
    y = .80
    arms = {'murmillo': ('hold', 'out'), 'thraex': ('hold', 'up'), 'net': ('out', 'hold'), 'guard': ('down', 'hold'), 'horn': ('hold', 'hold'), 'bearer': ('down', 'hold')}[kind]      # left of the picture first: his right hand is at -x
    if salute:
        arms = ('up', 'out' if kind == 'thraex' else arms[1])
    hand, point = (np.array(v) for v in (((-.19, y + .27, .07), (-.25, y + .59, .15)) if salute else ((-.19, y - .06, .26), (-.17, y + .20, .40))))

    def body(p):
        d = S.bar(p, (0, .50, 0), (0, .73, .0), .085, .110)
        d = S.smin(d, S.bar(p, (-.11, y - .01, 0), (.11, y - .01, 0), .058), .05)
        for s, how in zip((-1, 1), arms):
            a, b = arm(p, s, how, y, 0)
            d = S.smin(d, a, .03)
            d = S.smin(d, b, .02)
        for s in (-1, 1):
            k = (s * .10, .27, .05 + .05 * s)
            d = S.smin(d, S.bar(p, (s * .05, .50, 0), k, .068, .046), .03)
            d = S.smin(d, S.bar(p, k, (s * .115, .05, -.02 + .05 * s), .043, .026), .02)
            d = np.minimum(d, S.egg(p, (s * .12, .025, .03 + .05 * s), (.034, .028, .075)))
        return S.smin(d, S.bar(p, (0, y + .02, 0), (0, y + .10, .01), .036), .03)
    put(body, SKIN)
    head = np.array((0, y + .165, .015))
    if kind in ('murmillo', 'thraex', 'guard'):
        metal = BRONZE if kind != 'guard' else GOLD
        put(lambda p: np.minimum(S.egg(p, head, (.074, .088, .084)), np.maximum(np.abs(p[:, 1] - head[1] - .005) - .008, np.hypot(p[:, 0], (p[:, 2] - .01) * .85) - (.125 if kind != 'guard' else .095))), metal)
        crest = lambda p: np.maximum(np.maximum(np.abs(p[:, 0]) - (.013 if kind != 'guard' else .022), np.hypot(p[:, 1] - head[1], p[:, 2] - head[2] + .01) - .155), np.maximum(.085 - np.hypot(p[:, 1] - head[1], p[:, 2] - head[2]), head[1] + .02 - p[:, 1]))
        put(crest, main)
    else:
        put(lambda p: S.egg(p, head, (.060, .078, .068)), SKIN)
        put(lambda p: S.smax(S.egg(p, head + (0, .012, -.01), (.070, .084, .078)), .04 - (p[:, 1] - head[1]) + (p[:, 2] - .03) * .9, .02), (.05, .03, .02))
    skirt = lambda p: np.maximum(np.hypot(p[:, 0], p[:, 2] * 1.15) - .115 - .10 * (.56 - p[:, 1]) - .008 * np.sin(np.arctan2(p[:, 2], p[:, 0]) * 12), np.maximum(p[:, 1] - .56, .33 - p[:, 1]))
    put(skirt, main if kind != 'guard' else (.62, .56, .44))
    put(lambda p: np.maximum(np.abs(np.hypot(p[:, 0], p[:, 2] * 1.1) - .112) - .014, np.abs(p[:, 1] - .56) - .035), GOLD)
    if kind in ('murmillo', 'guard', 'bearer'):                                                 # breast plate, or mail
        if kind != 'murmillo':
            put(lambda p: np.maximum(S.smin(S.bar(p, (0, .55, 0), (0, .72, 0), .108, .125), S.bar(p, (-.10, .79, 0), (.10, .79, 0), .070), .05), .55 - p[:, 1]), STEEL if kind == 'guard' else (.30, .16, .07))
    if kind in ('murmillo', 'thraex'):                                                          # quilted sleeve, greaves
        put(lambda p: S.bar(p, (-.125, y, 0), (-.23, y + .08, .05) if salute else (-.20, y - .13, .08), .060, .054), (.62, .52, .36))
        put(lambda p: np.minimum(*(S.bar(p, (s * .10, .27, .06 + .05 * s), (s * .115, .08, -.01 + .05 * s), .052, .036) for s in (-1, 1))), BRONZE)
    if kind == 'murmillo':
        q = lambda p: p - np.array((.26, .47, .34))
        put(lambda p: np.maximum(np.maximum(np.abs(np.hypot(q(p)[:, 0], q(p)[:, 2] + .30) - .30) - .014, np.maximum(np.abs(q(p)[:, 0]) - .17, -.20 - q(p)[:, 2])), np.abs(q(p)[:, 1]) - .30), main)
        put(lambda p: np.minimum(np.maximum(np.maximum(np.abs(np.hypot(q(p)[:, 0], q(p)[:, 2] + .30) - .312) - .010, -.20 - q(p)[:, 2]), np.minimum(np.maximum(np.abs(np.abs(q(p)[:, 0]) - .160) - .012, np.abs(q(p)[:, 1]) - .30), np.maximum(np.abs(np.abs(q(p)[:, 1]) - .285) - .015, np.abs(q(p)[:, 0]) - .17))), S.egg(q(p), (0, 0, .012), (.05, .07, .035))), GOLD)
        put(lambda p: S.bar(p, hand, point, .014, .008), STEEL)
    if kind == 'thraex':
        c = (.29, y - .04, .33) if salute else (.20, y + .06, .20)
        put(lambda p: S.box(p, c, (.12, .13, .014), .01), main)
        put(lambda p: np.minimum(S.egg(p, np.array(c) + (0, 0, .02), (.036, .036, .02)), np.maximum(np.abs(np.maximum(np.abs(p[:, 0] - c[0]) / .12, np.abs(p[:, 1] - c[1]) / .13) - .94) * .12 - .008, np.abs(p[:, 2] - c[2]) - .02)), GOLD)
        put(lambda p: S.bar(p, hand, point, .013, .007), STEEL)
    if kind == 'net':
        put(lambda p: np.minimum(S.bar(p, (.19, .05, .25), (.19, 1.20, .25), .012), np.minimum(S.bar(p, (.11, 1.20, .25), (.27, 1.20, .25), .011), np.minimum.reduce([S.bar(p, (x, 1.20, .25), (x, 1.36, .25), .010, .005) for x in (.11, .19, .27)]))), (.24, .13, .06))
        k = np.array((.10, .10, -.24)) if salute else np.zeros(3)
        put(lambda p: S.smin(S.egg(p, k + (-.32, .62, .30), (.09, .22, .06)), S.egg(p, k + (-.31, .40, .28), (.13, .12, .07)), .05) + .012 * np.sin(p[:, 1] * 70) * np.sin(p[:, 0] * 70), (.45, .37, .24))
    if kind == 'guard':
        put(lambda p: np.maximum(np.abs(S.egg(p, (.27, .52, .14), (.18, .27, .05))) - .010, .12 - p[:, 2]), main)
        put(lambda p: np.minimum(S.egg(p, (.27, .52, .19), (.045, .06, .03)), np.maximum(np.abs(np.hypot((p[:, 0] - .27) / .175, (p[:, 1] - .52) / .265) - .93) * .2 - .010, np.abs(p[:, 2] - .165) - .03)), GOLD)
        put(lambda p: S.bar(p, (-.21, .0, .11), (-.21, 1.36, .11), .011), (.24, .13, .06))
        put(lambda p: S.egg(p, (-.21, 1.38, .11), (.022, .07, .010)), STEEL)
        put(lambda p: np.maximum(np.abs(np.hypot(p[:, 0], (p[:, 2] + .02) * 1.2) - .165 - .05 * (.8 - p[:, 1])) - .012, np.maximum(np.maximum(p[:, 1] - .80, .16 - p[:, 1]), p[:, 2] + .05)), main)
    if kind == 'horn':                                                                          # the great round horn, over the shoulder
        put(lambda p: np.minimum(np.maximum(S.len2(np.hypot(p[:, 0] + .02, p[:, 1] - .98) - .30, p[:, 2] - .16) - .014 - .010 * np.clip(p[:, 0] * 2, 0, 1), -(p[:, 0] + .10) * .7 - (p[:, 1] - .98) * .7 - .14), S.bar(p, (.30, .84, .16), (.36, .70, .18), .02, .055)), GOLD)
        put(lambda p: S.bar(p, (-.24, 1.18, .16), (.24, .80, .16), .011), (.24, .13, .06))
    if kind == 'bearer':
        put(lambda p: S.bar(p, (.19, .02, .25), (.19, 1.36, .25), .011), (.24, .13, .06))
        put(lambda p: np.minimum.reduce([S.bar(p, (.05, 1.30, .25), (.33, 1.30, .25), .011), S.egg(p, (.19, 1.39, .25), (.04, .05, .02)), np.maximum(np.abs(p[:, 1] - .93) - .012, np.maximum(np.abs(p[:, 0] - .19) - .125, np.abs(p[:, 2] - .262) - .012))]), GOLD)
        put(lambda p: np.maximum(np.maximum(np.abs(p[:, 0] - .19) - .12, np.abs(p[:, 1] - 1.11) - .18), np.abs(p[:, 2] - .262 - .012 * np.sin(p[:, 0] * 40)) - .010), main)
        put(lambda p: np.maximum(np.abs(np.hypot(p[:, 0], (p[:, 2] + .01) * 1.1) - .135 - .03 * (.8 - p[:, 1])) - .012, np.maximum(np.maximum(p[:, 1] - .98, .60 - p[:, 1]), p[:, 2] - .02)), (.40, .24, .10))      # a lion's skin over head and back
    return out
