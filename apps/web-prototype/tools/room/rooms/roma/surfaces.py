"""What the arena is made of: python3 rooms/roma/surfaces.py OUT ART [names...]
ART holds what pictures.js drew. Each function leaves OUT/<name>-c.png (colour), -n.png (which way the surface
faces) and -r.png (roughness, and metal or shade)."""
import os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../..'))
import surfaces as S
import stuffs
from surfaces import field, lin, mix, ss, tiled_blur as blur, albedo, save
from stones import porphyry, giallo, verde, luna, veined, black, gilt, inlaid

OUT, ART = sys.argv[1], sys.argv[2]
S.OUT = OUT
f32 = np.float32
STUFFS = ['marble', 'porphyry', 'giallo', 'verde', 'bronze', 'gold', 'silver', 'iron', 'walnut', 'leather', 'linen', 'red', 'purple', 'grape', 'bark', 'soot']      # as in ../roma.js


def paint(name):
    a = np.asarray(Image.open(f'{ART}/{name}.png').convert('RGB'), f32) / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(f32)


def worked(name):
    m = np.asarray(Image.open(f'{ART}/{name}-m.png').convert('RGB'), f32) / 255
    return m[..., 0], m[..., 1], m[..., 2]


STONES = {'#5a1a22': porphyry, '#d9a441': giallo, '#1f4a35': verde, '#f3ead6': luna, '#b9a9b4': veined, '#17110e': black, '#ffcc33': gilt, '#8e1f1a': None}


def floor():
    """a floor laid of marbles from every province, polished, a little sand from the arena on it"""
    c, gold, e = inlaid(f'{ART}/floor.png', 116.4, STONES)
    N = len(c)
    n1, n2, n3 = field(N, 1, 9, 1.6, 1, 1, 301), field(N, 8, 90, 1.0, 1, 1, 302), field(N, 200, 900, .2, 1, 1, 303)
    dust = ss(-.1, 2.2, n1 + .4 * n2) * .30 + ss(1.4, 2.6, n3 + .5 * n1) * .35
    j = blur(e, .8)
    c = c * (1 - .55 * np.clip(j, 0, 1))[..., None]
    c = mix(c, lin('#b99468'), np.clip(dust, 0, 1) * (1 - gold * .6))
    save('floor', np.clip(c, 0, 1), -j * 1.4 + n3 * .10 * dust, .7, np.clip(.16 + .03 * n2 + .62 * dust + .2 * j - .02 * gold, .08, 1), gold * (1 - dust), half=1)


def table():
    """the same work, finer and new: like glass. Quite level, so it has no picture of slopes"""
    c, gold, e = inlaid(f'{ART}/table.png', 202.8, STONES)
    N = len(c)
    n1, n2 = field(N, 1, 9, 1.6, 1, 1, 311), field(N, 8, 90, 1.0, 1, 1, 312)
    j = blur(e, .6)
    c = c * (1 - .42 * np.clip(j, 0, 1))[..., None]
    save('table', np.clip(c, 0, 1), None, 1, np.clip(.115 + .010 * n1 + .15 * gold + .15 * j, .06, 1), gold)


def art():
    """carved in white marble; what is painted was painted and gilt this year"""
    c, (sunk, proud, cut) = paint('art'), worked('art')
    H, W = sunk.shape
    st = luna(W, 200, 330)
    n1, n2 = field(H, 1, 10, 1.6, 1, 1, 331), field(H, 10, 120, 1.0, 1, 1, 332)
    bare = np.abs(c - lin('#ece3d2')).max(-1) < .02
    lum = c.mean(-1)
    leafgold = (c[..., 0] > .30) & (c[..., 2] < .20) & (c[..., 0] > c[..., 1] * 1.25) & (c[..., 1] > c[..., 2] * 2.2)
    gold = blur(leafgold.astype(f32), .7)
    c = np.where(bare[..., None], st, c * (1 + .06 * n2 + .05 * n1)[..., None])
    c = mix(c, np.array([.88, .58, .22], f32) * np.clip(lum / .40, .55, 1.15)[..., None], gold * .8)
    s, p, k = (blur(q, 1.1) for q in (sunk, proud, cut))
    h = p * 3.6 - s * 3.0 - k * 1.9 + n2 * .12
    low = np.clip((blur(h, 6) - h) * .16, 0, .55)
    c = c * (1 - low * .9)[..., None]
    y = np.arange(H)[:, None]
    cloth = ((y >= 1392) & (np.arange(W)[None] < 640)) | ((y >= 1392) & (np.arange(W)[None] >= 1280) & (np.arange(W)[None] < 1792))
    weave = np.sin(np.arange(W)[None] * 1.9) * np.sin(y * 1.9)
    save('art', np.clip(c, 0, 1), np.where(cloth, h * .4 + weave * .5, h), 1.0, np.where(cloth, .80 - .35 * gold, .46 + .05 * n2.clip(-1, 1) - .20 * gold), gold * .9, half=1)


def marble():
    N = 1024
    c = luna(N, 170, 340)
    n2 = field(N, 8, 90, 1.0, 1, 1, 342)
    save('marble', albedo(c, [.735, .705, .655]), n2 * .30 + field(N, 60, 400, .3, 1, 1, 343) * .22, .8, .34 + .05 * n2.clip(-1.5, 1.5), np.ones((N, N), f32), half=1)


def porph():
    N = 1024
    c = porphyry(N, 170, 350)
    n1 = field(N, 1, 9, 1.6, 1, 1, 351)
    save('porph', albedo(c, [.115, .030, .036]), None, 1, .15 + .02 * n1.clip(-1, 1), np.zeros((N, N), f32), half=1)


def sand():
    """the arena: river sand, raked this afternoon, walked on since"""
    N = 1024
    y, x = np.mgrid[0:N, 0:N].astype(f32) / N
    n1, n2, n3, n4 = field(N, 1, 7, 1.6, 1, 1, 361), field(N, 6, 60, 1.1, 1, 1, 362), field(N, 60, 240, .4, 1, 1, 363), field(N, 200, 500, .1, 1, 1, 364)
    rake = np.sin(6.2831853 * (y * 46 + .55 * np.sin(6.2831853 * (x + .1 * n1)) + .10 * n2)) * ss(-1.0, .9, n1 + .3 * n2)
    h = n2 * 2.2 + n3 * 1.3 + n4 * .8 + rake * 1.7
    r = np.random.default_rng(12)
    for i in range(22):                                                                       # soles, in pairs of steps
        cx, cy, a = r.random(), r.random(), r.random() * 6.28
        for k in range(3):
            ox, oy = cx + math_c(a) * k * .115 - math_s(a) * (k % 2 - .5) * .035, cy + math_s(a) * k * .115 + math_c(a) * (k % 2 - .5) * .035
            dx, dy = (x - ox + .5) % 1 - .5, (y - oy + .5) % 1 - .5
            u, v = dx * math_c(a) + dy * math_s(a), -dx * math_s(a) + dy * math_c(a)
            d = np.hypot(u / .040, v / (.0145 + .004 * np.tanh(u * 60)))
            h = h - 6.5 * ss(1.08, .72, d) + 2.4 * np.exp(-((d - 1.22) / .16) ** 2)
    lo = blur(h, 7) - h
    c = lin('#c9a26c') * (1 + .06 * n1 + .05 * n2 + .07 * n4 + .05 * n3)[..., None]
    c = mix(c, lin('#e6cfa2'), ss(1.6, 2.4, n4)) * (1 - np.clip(lo * .035, -.06, .20))[..., None]
    c = mix(c, lin('#6d4a2c'), ss(2.1, 2.8, field(N, 120, 400, .1, 1, 1, 365)) * .6)
    save('sand', albedo(c, [.660, .490, .324]), h, .55, .92 + 0 * n1, 1 - np.clip(lo * .05, 0, .35), half=1)


math_c, math_s = (lambda a: float(np.cos(a))), (lambda a: float(np.sin(a)))


def things():
    """arms and gilding are polished for the day: fewer spots and dents on the metals than elsewhere"""
    a, b = stuffs.n1, stuffs.n2
    metal = lambda c, h, rough, much=1.0: lambda: (np.array(c, f32) * (1 + .045 * a + .02 * b)[..., None], a * h, rough + .03 * b.clip(-1, 1), much)
    dull = ss(.7, 2.2, a + .3 * b)
    stuffs.S['gold'] = metal([.93, .62, .24], .16, .24)
    stuffs.S['silver'] = metal([.88, .85, .80], .12, .22)
    stuffs.S['iron'] = metal([.45, .44, .43], .20, .34 + .1 * dull, 1 - .2 * dull)
    stuffs.S['bronze'] = lambda: (mix(np.array([.58, .33, .135], f32) * (1 + .08 * a)[..., None], lin('#5a7d6a'), dull * .22), a * .22, .29 + .14 * dull, 1 - .35 * dull)
    stuffs.sheet(STUFFS)


if __name__ == '__main__':
    for n in sys.argv[3:] or ('art', 'floor', 'table', 'marble', 'porph', 'sand', 'things'):
        globals()[n]()
