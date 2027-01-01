"""What Machu Picchu is made of: python3 rooms/inca/surfaces.py OUT ART [names...]
ART holds what pictures.js drew. Each function leaves OUT/<name>-c.png (colour), -n.png (which way the surface
faces) and -r.png (roughness, and metal, shade or a cut-out)."""
import os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../..'))
import surfaces as S
import stuffs
from surfaces import field, lin, mix, ss, tiled_blur as blur, flat, save, albedo

OUT, ART = sys.argv[1:3]
S.OUT = OUT
f32 = np.float32
GILT, SILVER, BRONZE = np.array([.95, .64, .24], f32), np.array([.86, .84, .80], f32), np.array([.60, .36, .16], f32)
STUFFS = ['granite', 'thatch', 'wool', 'brown', 'gold', 'silver', 'bronze', 'clay', 'cream', 'wood', 'cane', 'rope', 'black', 'maize', 'red', 'husk']      # as in ../inca.js and parts.py


def paint(name):
    a = np.asarray(Image.open(f'{ART}/{name}.png').convert('RGB'), f32) / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(f32)


def worked(name):
    m = np.asarray(Image.open(f'{ART}/{name}-m.png').convert('RGB'), f32) / 255
    return m[..., 0], m[..., 1], m[..., 2]


def like(c, h, tol=.03):
    return ss(tol * 1.6, tol * .6, np.abs(c - lin(h)).max(-1))


# ---- stones that were fitted to one another ----------------------------------------------------------------
def fitted(N, rows, cols, seed, jit=.34, p=3.2, warp=5.0, big=.18, fine=.30):
    """every dot of a repeating picture: which stone it is on, how far from that stone's edge (dots), and a few numbers
    of that stone's own. rows, cols: about how many; jit: how far they stray; p: 2 gives round cells, 4 squarish ones"""
    r = np.random.default_rng(seed)
    y, x = np.mgrid[0:N, 0:N].astype(f32)
    x = x + warp * field(N, 3, 16, 1.2, 1, 1, seed + 1) + warp * fine * field(N, 16, 60, 1.0, 1, 1, seed + 2)
    y = y + warp * field(N, 3, 16, 1.2, 1, 1, seed + 3) + warp * fine * field(N, 16, 60, 1.0, 1, 1, seed + 4)
    P = []
    for j in range(rows):
        k = cols + int(r.integers(-1, 2)) if cols > 3 else cols
        for i in range(k):
            P.append(((i + .5 * (j % 2) + r.uniform(-jit, jit)) / k * N, (j + .5 + r.uniform(-jit, jit) * .8) / rows * N, r.uniform(1 - big, 1 + big), k))
    f1, f2, who = np.full((N, N), 1e9, f32), np.full((N, N), 1e9, f32), np.zeros((N, N), np.int32)
    for i, (px, py, w, k) in enumerate(P):
        dx, dy = np.abs(x - px), np.abs(y - py)
        dx, dy = np.minimum(np.mod(dx, N), N - np.mod(dx, N)) * k / N, np.minimum(np.mod(dy, N), N - np.mod(dy, N)) * rows / N
        d = (dx ** p + dy ** p) ** (1 / p) / w
        near = d < f1
        f2 = np.where(near, f1, np.minimum(f2, d))
        f1, who = np.where(near, d, f1), np.where(near, i, who)
    edge = (f2 - f1) * N / (rows + cols) * .95
    q = r.random((len(P), 6)).astype(f32)
    return edge, q[who], who


def grained(N, seed):
    """granite under the hammer: colour (about 1) and height"""
    n1, n2, n3 = field(N, 2, 12, 1.4, 1, 1, seed), field(N, 12, 90, .9, 1, 1, seed + 1), field(N, 90, 420, .3, 1, 1, seed + 2)
    peck = np.minimum(field(N, 40, 150, .5, 1, 1, seed + 3), .4)
    c = mix(flat(N, '#b3ab9c'), lin('#d9d2c4'), np.clip(.42 + .22 * n1 + .15 * n2, 0, 1))
    c = mix(c, lin('#3f3c38'), ss(1.25, 1.75, n3) * .62)                                              # mica
    c = mix(c, lin('#f4efe6'), ss(1.35, 1.9, -n3) * .55)                                              # quartz
    c = mix(c, lin('#c9a58c'), ss(.6, 1.9, field(N, 20, 120, .8, 1, 1, seed + 4)) * .30)              # feldspar
    return c, peck * 1.1 + n3 * .32 + n2 * .7, n1, n2, n3


def ashlar():
    """the masons' best: big stones that lean on one another without mortar, their faces swelling, their joints a knife's edge"""
    N = 1024
    e, q, _ = fitted(N, 6, 4, 14, .30, 3.4, 4.6, .18, .13)
    c, g, n1, n2, n3 = grained(N, 31)
    c = c * (.80 + .40 * q[..., 0])[..., None] * mix(np.broadcast_to(lin('#ffffff'), (N, N, 3)), lin('#f3dcc6'), q[..., 1] * .8)
    c = mix(c, lin('#6d675c'), np.clip(ss(.4, 2.0, field(N, 1, 7, 1.5, 1.6, 1, 38) + .5 * n1), 0, 1) * .42)      # rain has darkened them
    moss = ss(1.35, 2.2, field(N, 3, 40, 1.2, 1, 1, 39) + .35 * n2 - .012 * e)
    c = mix(c, lin('#6d7446'), moss * .55)
    pale = ss(1.5, 1.75, field(N, 6, 60, .9, 1, 1, 40))
    c = mix(c, lin('#dcdccb'), pale * .45)
    joint = ss(2.6, .8, e)
    c = mix(c, lin('#4a4238'), joint * .80)
    c = c * (1 - .16 * ss(12, 2, e))[..., None]
    face = (1 - np.exp(-np.maximum(e, 0) / 15.0)) * 15.0 + (1 - np.exp(-np.maximum(e, 0) / 4.0)) * 5
    tilt = (q[..., 2] - .5) * 4
    save('ashlar', albedo(np.clip(c, 0, 1), [.385, .355, .305]), face + tilt * ss(1, 9, e) + g * .6 * ss(1, 8, e) - 4 * joint, .92, np.clip(.80 + .04 * n2 + .08 * joint, 0, 1), np.clip(1 - .50 * ss(5.0, .5, e), 0, 1), half=1)


def wall():
    """a terrace's wall: stones as they came, wedged with small ones, earth and green between them"""
    N = 1024
    e, q, _ = fitted(N, 11, 7, 53, .42, 2.6, 7.5, .26)
    c, g, n1, n2, n3 = grained(N, 61)
    c = c * (.66 + .62 * q[..., 0])[..., None] * mix(np.broadcast_to(lin('#ffffff'), (N, N, 3)), lin('#ecd2b4'), q[..., 1])
    c = mix(c, lin('#57534a'), ss(.2, 1.9, field(N, 1, 8, 1.4, 1, 1, 68) + .4 * n2) * .45)
    gap = ss(4.8, 1.8, e + 1.2 * n2)
    earth = mix(flat(N, '#6a5b48'), lin('#77774a'), ss(-.3, 1.0, field(N, 4, 40, 1.1, 1, 1, 69)))
    c = mix(c, earth, gap * .95)
    moss = ss(1.0, 1.9, field(N, 3, 50, 1.1, 1, 1, 70) + .3 * n2 - .02 * e)
    c = mix(c, mix(flat(N, '#4f6230'), lin('#87934a'), np.clip(.5 + .3 * n3, 0, 1)), moss * .8)
    pale = ss(1.35, 1.6, field(N, 8, 70, .8, 1, 1, 71))
    c = mix(c, lin('#d5d5c4'), pale * .5 * (1 - gap))
    face = (1 - np.exp(-np.maximum(e, 0) / 13.0)) * 17.0
    save('wall', albedo(np.clip(c, 0, 1), [.300, .275, .225]), face + (q[..., 2] - .5) * 7 * ss(2, 10, e) + g * 1.1 * ss(2, 9, e) + moss * (1.5 + n3), .92, np.clip(.86 + .04 * n2, 0, 1), np.clip(1 - .38 * ss(7, .8, e), 0, 1), half=1)


def pave():
    """the terrace round the table: flags of granite trodden smooth, turf in their joints"""
    N = 1024
    e, q, _ = fitted(N, 5, 4, 91, .36, 2.5, 7.0, .22)
    c, g, n1, n2, n3 = grained(N, 97)
    c = c * (.80 + .36 * q[..., 0])[..., None] * mix(np.broadcast_to(lin('#ffffff'), (N, N, 3)), lin('#f0d6ba'), q[..., 1] * .8)
    c = mix(c, lin('#6a6353'), ss(.4, 2.0, field(N, 1, 7, 1.5, 1, 1, 98)) * .35)
    gap = ss(9.0, 4.2, e + 2.4 * field(N, 20, 90, .9, 1, 1, 99))
    blade = field(N, 60, 300, .3, 1, 1, 100)
    turf = mix(flat(N, '#3c5222'), lin('#7f9340'), np.clip(.5 + .28 * blade + .2 * n1, 0, 1))
    c = mix(c, turf, gap)
    h = (1 - np.exp(-np.maximum(e - 3, 0) / 9.0)) * 9.0 + g * .55 * (1 - gap) + gap * (2.0 + 1.5 * blade)
    save('pave', albedo(np.clip(c, 0, 1), [.350, .330, .265]), h, .92, np.clip(.72 + .04 * n2 + .16 * gap, 0, 1), np.clip(1 - .42 * ss(13, 4, e), 0, 1), half=1)


def lawn():
    """a mountain meadow after rain, from above: long turf in tufts, clover and small flowers. Fourteen units"""
    N = 1024
    r = np.random.default_rng(17)
    n1, n2, n3 = field(N, 2, 9, 1.4, 1, 1, 1), field(N, 9, 40, 1.0, 1, 1, 2), field(N, 60, 400, .2, 1, 1, 3)
    lay, best = np.zeros((N, N), f32), np.full((N, N), -9., f32)
    for i in range(8):                                                                               # blades lying every way, each where its own tuft is
        a = np.pi * i / 8
        u, v = round(np.cos(a) * 7), round(np.sin(a) * 7)
        f = np.fft.rfft2(r.standard_normal((N, N)).astype(f32))
        ky, kx = np.fft.fftfreq(N)[:, None] * N, np.fft.rfftfreq(N)[None] * N
        l = max(np.hypot(u, v), 1)
        al, ac = (kx * u + ky * v) / l, (kx * -v + ky * u) / l
        q = np.fft.irfft2(f * np.exp(-(al / 30) ** 2 - ((np.abs(ac) - 110) / 55) ** 2), s=(N, N)).astype(f32)
        q /= q.std()
        w = field(N, 7, 40, .8, 1, 1, 20 + i) + .55 * q
        k = w > best
        lay[k], best[k] = q[k], w[k]
    h = best * 2.6 + lay * 1.7 + n2 * 1.6
    deep = np.clip((blur(h, 8) - h) * .12, -1, 1)
    c = mix(flat(N, '#38531c'), lin('#7f9b36'), ss(-1.2, 1.7, lay + .5 * n1))
    c = mix(c, lin('#a9a552'), ss(1.1, 2.1, lay + .8 * n2) * .60)
    c = mix(c, lin('#3a6a2c'), ss(.5, 1.5, n1 - .3 * n2) * .45)
    c = c * (1 - .66 * np.clip(deep, 0, 1) + .05 * n3)[..., None]
    for col, thr, s in (('#f2eede', 3.05, 30), ('#edc52c', 3.20, 31), ('#c987bb', 3.3, 32)):
        f = field(N, 90, 170, .1, 1, 1, s) + .5 * n1
        c = mix(c, lin(col), ss(thr, thr + .35, f))
    save('lawn', albedo(np.clip(c, 0, 1), [.118, .172, .042]), h, .55, .86 + .04 * n2.clip(-1, 1), 1 - .60 * np.clip(deep, 0, 1), half=1)


def thatch():
    """ichu grass laid on in courses, combed downwards; its lower edges stand out"""
    N = 512
    y, x = np.mgrid[0:N, 0:N].astype(f32) / N
    s1, s2, s3 = field(N, 20, 200, .4, 1, 9, 201), field(N, 8, 60, .9, 1, 5, 202), field(N, 2, 12, 1.3, 1, 1.6, 203)
    q = np.mod(y * 4 + .10 * s2 + .06 * s3, 1)                                                          # four courses; 1 at the lower edge of each
    under = ss(.16, 0, q)
    c = mix(flat(N, '#8a6930'), lin('#e2c07a'), np.clip(.46 + .22 * s1 + .16 * s2 + .10 * s3, 0, 1))
    c = mix(c, lin('#8f8368'), ss(.4, 2.0, s3 + .4 * s2) * .45)                                          # the weather has greyed it
    c = mix(c, lin('#3a2a14'), np.clip(ss(.9, 1.9, -s1) * .55 + under * .60, 0, 1))
    save('thatch', albedo(np.clip(c, 0, 1), [.400, .285, .125]), s1 * 1.7 + s2 * 2.2 + q * 11, .60, .90 + .03 * s2.clip(-1, 1), np.clip(1 - .55 * under - .22 * ss(.6, 1.8, -s1), 0, 1), half=1)


# ---- drawn and woven ---------------------------------------------------------------------------------------
def threads(H, W, seed):
    """the ribs of a cloth whose warp runs down the picture: light on them, and height"""
    y, x = np.mgrid[0:H, 0:W]
    warp = np.sin(np.pi * x / 2.0) * np.where(y // 2 % 2 == 0, 1, -1)
    n = max(H, W)
    slub = field(n, 30, 400, .5, 1, .05, seed)[:H, :W]
    return warp, slub, field(n, 1, 9, 1.5, 1, 1, seed + 1)[:H, :W]


def visage(u, v):
    """the sun's face, driven up from behind: its height for u to the right and v downwards, 1 at its rim"""
    a, r = np.abs(u), np.hypot(u, v)
    g = lambda x, y, sx, sy, p=2.0: np.exp(-np.abs((a - x) / sx) ** p - np.abs((v - y) / sy) ** p)
    h = 30 * np.sqrt(np.clip(1 - (r / .99) ** 2, 0, 1)) ** .8
    h += 9 * np.exp(-((v + .41 - 1.5 * (a - .36) ** 2) / .050) ** 2) * ss(.72, .52, a) * ss(.05, .16, a)         # brows
    h -= 11 * g(.35, -.15, .22, .13)                                                                          # sockets
    lid = np.hypot((a - .35) / .185, (v + .15) / .098)
    h += 12 * np.sqrt(np.clip(1 - lid ** 2, 0, 1)) + 3.2 * np.exp(-((lid - 1.12) / .12) ** 2)
    h -= 6 * np.clip(1 - (np.hypot(a - .35, v + .15) / .050) ** 2, 0, 1)                                      # pupils
    wide = .052 + .115 * ss(-.18, .20, v)
    h += 15 * np.exp(-(a / wide) ** 2) * ss(-.40, -.24, v) * ss(.255, .19, v) * (.55 + .45 * ss(-.3, .2, v)) + 5 * g(.115, .165, .055, .055)      # nose
    h += 6 * g(.44, .20, .20, .17)                                                                            # cheeks
    h -= 2.6 * np.exp(-((a - .22 - .62 * (v - .14) + .9 * (v - .14) ** 2) / .034) ** 2) * ss(.12, .22, v) * ss(.52, .38, v)
    w = v + 1.25 * a ** 2                                                                                    # it smiles
    q = lambda y, sx, sy: np.exp(-(a / sx) ** 2 - ((w - y) / sy) ** 2)
    h += 8 * q(.395, .22, .040) * (1 - .35 * np.exp(-(a / .035) ** 2)) + 10 * q(.505, .19, .055) - 9 * q(.446, .26, .017)      # lips
    h += 6 * g(0, .69, .20, .11)                                                                              # chin
    h += 4 * np.exp(-((v + .70) / .045) ** 2) * (np.cos(a * 26) > -.2) * ss(.62, .5, a)                       # a fillet of beads
    return np.where(r < .99, h, 0)


def art():
    p, (sunk, proud, cut) = paint('art'), worked('art')
    N = len(p)
    y, x = np.mgrid[0:N, 0:N]
    n1, n2, n3 = field(N, 1, 10, 1.6, 1, 1, 531), field(N, 10, 120, 1.0, 1, 1, 532), field(N, 80, 600, .5, 1, 1, 533)
    at = lambda x0, y0, w, h: (x >= x0) & (x < x0 + w) & (y >= y0) & (y < y0 + h)
    cloth = at(0, 344, 2048, 440) | at(656, 1344, 448, 644) | at(1120, 1608, 256, 260) | at(1392, 1344, 384, 388) | at(1392, 1736, 384, 196)
    gold, silver = at(0, 0, 2048, 44) | at(0, 236, 2048, 104) | at(0, 1344, 648, 644), at(0, 44, 2048, 48)
    stone, basket = at(0, 1196, 2048, 140), at(1120, 1344, 260, 260)
    gloss = at(1784, 1344, 264, 500)
    pot = ~(cloth | gold | silver | stone | basket | gloss)
    warp, slub, _ = threads(N, N, 541)
    wheel = np.sin((y / 7.0 + .5 * n1) * 6.2832) * .5
    # paint on clay, burnished with a pebble
    c = p * (1 + .05 * n1 + .045 * n2 + .02 * n3)[..., None]
    c = mix(c, lin('#a55a36'), pot * ss(1.7, 2.6, n1 * .5 + n2 * .9) * .5)
    h = np.where(pot, wheel * .4 + n2 * .3 + blur(proud, 1.2) * .6, 0)
    r = np.where(pot, .40 + .04 * n2, .8)
    # threads
    c = np.where(cloth[..., None], p * (1 + .09 * n1 + .10 * slub + .11 * warp)[..., None], c)
    h = np.where(cloth, warp * .75 + slub * .4, h)
    r = np.where(cloth, .92, r)
    # beaten metal: relief driven from behind, dark where hands do not reach
    up = blur(proud, 2.2) * 6.5 + blur(proud, 5.0) * 4 - blur(sunk, 2.0) * 6.0
    R = 640 * .5 * .445
    up = up + blur(visage((x - 320) / R, (y - 1664) / R).astype(f32), 1.0)
    low = np.clip((blur(up, 7) - up) * .16, 0, 1)
    dent = field(N, 24, 90, .9, 1, 1, 537) * .55
    for on, m in ((gold, GILT), (silver, SILVER)):
        c = np.where(on[..., None], m * (1 + .04 * n1 + .03 * n2 - .50 * low)[..., None], c)
        h = np.where(on, up + dent, h)
        r = np.where(on, .25 + .03 * n2 + .22 * low, r)
    # granite
    g, gh, *_ = grained(N, 551)
    k = blur(sunk, 1.6)
    c = np.where(stone[..., None], albedo(g, [.36, .335, .29]) * (1 - .45 * k)[..., None], c)
    h = np.where(stone, gh * .8 - blur(sunk, 2.2) * 9 + blur(proud, 1.6) * 3, h)
    r = np.where(stone, .80, r)
    c, h, r = np.where(basket[..., None], p * (1 + .06 * n1 + .10 * n3)[..., None], c), np.where(basket, -blur(cut, 1.2) * 5 + n3 * .4, h), np.where(basket, .82, r)
    c, h, r = np.where(gloss[..., None], p * (1 + .07 * n1 + .04 * n3)[..., None], c), np.where(gloss, blur(proud, 3.0) * 7, h), np.where(gloss, .34, r)
    save('art', np.clip(c, 0, 1), h, 1.0, np.clip(r, .12, 1), (gold | silver).astype(f32), half=1)


def table():
    """the cloth on the table: fine as the weavers of the sun made it, ribbed like silk"""
    p = paint('table')
    N = len(p)
    warp, slub, big = threads(N, N, 631)
    n2 = field(N, 8, 90, 1.0, 1, 1, 632)
    c = p * (1 + .06 * big + .075 * slub + .085 * warp + .02 * n2)[..., None]
    rough = np.clip(.80 - .05 * slub, 0, 1)
    dark = p.sum(-1) < .05
    save('table', np.clip(c, 0, 1), warp * .62 + slub * .45 + blur((~dark).astype(f32), 1.4) * .9 + n2 * .22, 1.0, rough, np.zeros((N, N), f32), half=1)


def cloth():
    p = paint('cloth')
    H, W = p.shape[:2]
    warp, slub, big = threads(H, W, 71)
    save('cloth', np.clip(p * (1 + .09 * big + .10 * slub + .07 * warp)[..., None], 0, 1))


def leaf():
    stuffs.cutouts(f'{ART}/leaf.png', 'leaf', OUT, .70)


def mist():
    """rags of cloud that drift past: how dense (red), how bright (green: their tops in the sun, their feet in their own
    shade); repeats sideways"""
    H, W = 256, 1024
    r = np.random.default_rng(23)
    y, x = np.mgrid[0:H, 0:W].astype(f32)
    wx, wy = field(W, 3, 26, 1.5, 1, 1, 3)[:H] * 7, field(W, 3, 26, 1.5, 1, 1, 4)[:H] * 7
    fine = field(W, 14, 150, 1.45, 1.4, 1, 5)[:H]
    X, Y = x + wx, y + wy
    T = np.zeros((H, W), f32)                                                                            # how thick
    for cx, cy, wide, n in ((130, 150, 150, 34), (330, 128, 60, 10), (520, 158, 130, 30), (690, 120, 50, 8), (850, 146, 120, 26), (985, 170, 60, 10)):
        for _ in range(n):
            u = r.normal() * .5
            q = max(6, (34 - 20 * abs(u)) * r.uniform(.45, 1.15))
            px, py = cx + u * wide, cy + 16 - abs(r.normal()) * 34 * max(0, 1 - abs(u)) + r.uniform(-4, 10)
            dx = np.abs(X - px)
            dx = np.minimum(dx, W - dx)
            d = 1 - (dx / (q * 1.35)) ** 2 - ((Y - py) / q) ** 2
            T += np.maximum(d, 0) ** 1.4 * q
    T = np.maximum(blur(T, 2.2) + 8 * fine * np.exp(-T / 40) * (T > 1) - 4, 0)
    dens = (1 - np.exp(-T / 26)) * ss(0, .16, y / H) * ss(0, .10, 1 - y / H)
    h = blur(np.minimum(T, 90), 3.0)
    gx, gy = np.roll(h, 1, 1) - np.roll(h, -1, 1), np.roll(h, 1, 0) - np.roll(h, -1, 0)
    lit = np.clip((gx * .5 - gy * .75) / np.sqrt(gx * gx + gy * gy + 6) * .55 + .60, 0, 1)
    lit = np.clip(blur(lit, 1.5) - .22 * ss(.55, .80, y / H), 0, 1)
    save('mist', None, None, 1, np.clip(blur(dens, .8), 0, 1).astype(f32), lit.astype(f32))


def fall():
    """water that falls: streaks along it (u), ragged edges; repeats along u"""
    H, W = 128, 512
    y = ((np.arange(H, dtype=f32) + .5) / H)[:, None]
    s = field(W, 4, 90, .7, 7, 1, 9)[:H]
    s2 = field(W, 20, 200, .4, 3, 1, 11)[:H]
    k = np.clip(1 - np.abs(y - .5) * 2, 0, 1)
    d = np.clip(ss(0, .45, k + .10 * s) * (.42 + .26 * s + .16 * s2), 0, 1)
    save('fall', None, None, 1, d.astype(f32), d.astype(f32))


def things():
    n1, n2, n3, x, y, Q, T = stuffs.n1, stuffs.n2, stuffs.n3, stuffs.x, stuffs.y, stuffs.M, stuffs.S
    dull = lambda c, d, r=.7, k=.5: lambda: (mix(flat(Q, c), lin(d), ss(-1.2, 1.6, n1) * k) * (1 + .04 * n2 + .03 * n3)[..., None], n1 * .4 + n2 * .3 + n3 * .3, r, 0)

    def granite():
        c = mix(flat(Q, '#a9a192'), lin('#d0c8b9'), np.clip(.45 + .22 * n1 + .16 * n2, 0, 1))
        c = mix(mix(c, lin('#45413c'), ss(1.2, 1.7, n3) * .6), lin('#f2ede3'), ss(1.3, 1.8, -n3) * .5)
        return c, np.minimum(n2, .5) * 1.4 + n3 * .5 + n1 * .4, .80, 0

    def straw():
        f = field(Q, 14, 110, .4, 1, 8, 75)
        return mix(flat(Q, '#8a6930'), lin('#e2c07a'), np.clip(.5 + .27 * f + .08 * n1, 0, 1)), f * 1.6, .88, 0

    def fleece(a, b, seed):
        def fn():
            f, g = field(Q, 6, 40, 1.0, 1, 2.2, seed), field(Q, 40, 128, .3, 1, 3.5, seed + 1)
            lock = np.abs(np.sin((x * 9 + .5 * f) * 6.2832)) ** .7
            return mix(flat(Q, a), lin(b), np.clip(.35 + .35 * lock + .14 * f + .10 * g, 0, 1)), lock * 1.6 + f * .9 + g * .5, .95, 0
        return fn

    def clay():
        wheel = np.sin((y * 26 + .3 * n1) * 6.2832) * .5
        return mix(flat(Q, '#94391e'), lin('#b8562f'), np.clip(.45 + .22 * n1 + .08 * wheel, 0, 1)), wheel * .4 + n2 * .25, .40, 0

    def cane():
        f = np.sin((x * 12 + .06 * n1) * 6.2832) * .5 + .5
        return mix(flat(Q, '#8f7238'), lin('#dcc284'), np.clip(.25 + .55 * f + .10 * n3, 0, 1)) * (1 - .35 * ss(.94, 1, np.sin(y * 6.2832 * 3) * .5 + .5))[..., None], f * 3.0, .62, 0

    def maize():
        u, v = np.mod(x * 9, 1) - .5, np.mod(y * 9, 1) - .5
        k = np.clip(1 - (np.abs(u * 2) ** 3 + np.abs(v * 2) ** 3), 0, 1) ** .5
        own = np.random.default_rng(5).random((9, 9))[np.clip((y * 9).astype(int), 0, 8), np.clip((x * 9).astype(int), 0, 8)]
        return mix(flat(Q, '#c9b9a0'), lin('#ffffff'), k) * (.62 + .30 * k + .16 * own)[..., None], k * 7, .30, 0

    def husk():
        f = field(Q, 10, 90, .5, 1, 9, 85)
        return mix(flat(Q, '#a99b5a'), lin('#e6dcae'), np.clip(.5 + .28 * f, 0, 1)), f * 1.2, .75, 0
    T.update({'granite': granite, 'thatch': straw, 'wool': fleece('#c9bda2', '#fbf4e4', 81), 'brown': fleece('#4a2a16', '#a06a3e', 91), 'bronze': stuffs.bronze, 'clay': clay, 'cream': dull('#e2d2b0', '#f0e4c8', .45), 'wood': lambda: stuffs.grain('#4a3020', '#8f6644', 7, 21, .62), 'cane': cane,
              'black': dull('#141010', '#2a211d', .38), 'maize': maize, 'red': lambda: stuffs.woven('#a01e28', 48), 'husk': husk})
    stuffs.sheet(STUFFS)


if __name__ == '__main__':
    for n in sys.argv[3:] or ('ashlar', 'wall', 'pave', 'lawn', 'thatch', 'art', 'table', 'cloth', 'leaf', 'mist', 'fall', 'things'):
        a = globals()[n]()
        del a
        c = f'{OUT}/{n}-c.png'
        if os.path.exists(c):
            a = np.asarray(Image.open(c).convert('RGB'), f32) / 255
            print(n, 'gives back', np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).mean((0, 1)).round(3))
