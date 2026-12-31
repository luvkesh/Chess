"""What the garden pavilion in Agra is made of: python3 rooms/mughal/surfaces.py OUT ART [names...]
ART holds what pictures.js drew. Each function leaves OUT/<name>-c.png (colour), -n.png (which way the surface
faces) and -r.png (roughness, and metal or shade)."""
import os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../..'))
import surfaces as S
import stuffs
from surfaces import field, lin, mix, ss, tiled_blur as blur, flat, albedo, save
from stones import AGRA, makrana, sandstone, inlaid

OUT, ART = sys.argv[1], sys.argv[2]
S.OUT = OUT
f32 = np.float32
WHITE = [.745, .735, .700]                    # what the marble gives back
STUFFS = ['marble', 'gold', 'silver', 'bronze', 'walnut', 'ebony', 'linen', 'red', 'jade', 'lapis', 'ruby', 'leaf', 'bark', 'soot', 'ivory', 'sandstone']      # as in ../mughal.js


def paint(name):
    a = np.asarray(Image.open(f'{ART}/{name}.png').convert('RGB'), f32) / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(f32)


def worked(name):
    m = np.asarray(Image.open(f'{ART}/{name}-m.png').convert('RGB'), f32) / 255
    return m[..., 0], m[..., 1], m[..., 2]


def like(c, h, tol=.02):
    return (np.abs(c - lin(h)).max(-1) < tol).astype(f32)


def art():
    """marble let with stones, flush and polished; what is carved in marble stands proud; below it silks and carpets"""
    p, (sunk, proud, cut) = paint('art'), worked('art')
    N = len(p)
    c, gold, e = inlaid(f'{ART}/art.png', 200, {**AGRA, '#c9c2b4': makrana, '#cfc8ba': makrana, '#ebe7de': makrana, '#7a1420': None})
    n1, n2 = field(N, 1, 10, 1.6, 1, 1, 331), field(N, 10, 120, 1.0, 1, 1, 332)
    y, x = np.mgrid[0:N, 0:N]
    cloth = (y >= 672) & (y < 960) | (y >= 1024) & (y < 1536) & (x >= 1280) | (y >= 1536) & (x < 1280) & (y < 1792) & (x >= 768) | (y >= 1664) & (x < 768) | (y >= 1536) & (x >= 1792) & (y < 1792)
    train = (y >= 1792) & (x >= 768)
    soft = cloth | train
    marble = np.maximum.reduce([like(p, h) for h in ('#f4f1ea', '#ebe7de', '#cfc8ba', '#c9c2b4', '#d9d3c6')]) * ~soft
    leafgold = like(p, '#ffcc33', .06)
    c = np.where(soft[..., None], p * (1 + .07 * n2 + .05 * n1)[..., None], c)
    c = np.where((cloth * leafgold)[..., None] > .5, np.array([.88, .57, .20], f32) * (1 + .10 * n2)[..., None], c)
    s, q, k = blur(sunk, 1.0), blur(proud * marble, 1.6), blur(cut * marble, .9)
    h = q * 7.0 - s * 2.0 - k * 2.6
    low = np.clip((blur(h, 7) - h) * .085, 0, .5)
    c = c * (1 - low)[..., None] * (1 - .30 * np.clip(blur(e, .7), 0, 1) * ~soft)[..., None]
    weave = np.sin(x * 1.9) * np.sin(y * 1.9)
    h = np.where(cloth, blur(leafgold, .9) * 1.6 + weave * .5, np.where(train, blur(p.mean(-1), 1.2) * 6, h))
    g = np.where(cloth, leafgold * .55, np.where(train, .35 * (p[..., 2] > p[..., 0]), gold))
    save('art', np.clip(c, 0, 1), h, 1.0, np.where(cloth, .80 - .34 * leafgold, np.where(train, .42, .24 + .10 * np.clip(q, 0, 1) + .04 * n2.clip(-1, 1) + .10 * e)), g, half=1)


def floor():
    """stars of marble and red stone, worn smooth by bare feet"""
    c, gold, e = inlaid(f'{ART}/floor.png', 99.4, AGRA)
    N = len(c)
    n1, n2, n3 = field(N, 1, 9, 1.6, 1, 1, 301), field(N, 8, 90, 1.0, 1, 1, 302), field(N, 200, 900, .2, 1, 1, 303)
    j = blur(e, .8)
    c = c * (1 - .50 * np.clip(j, 0, 1))[..., None]
    save('floor', np.clip(c, 0, 1), -j * 1.3 + n3 * .03, .7, np.clip(.15 + .035 * n1 + .03 * n2 + .22 * j, .07, 1), gold, half=1)


def table():
    """white marble let with stones from every land of Asia, as fine as a painting. Quite level, so it has no picture of slopes"""
    c, gold, e = inlaid(f'{ART}/table.png', 186.2, AGRA)
    N = len(c)
    n1 = field(N, 1, 9, 1.6, 1, 1, 311)
    j = blur(e, .6)
    c = c * (1 - .34 * np.clip(j, 0, 1))[..., None]
    save('table', np.clip(c, 0, 1), None, 1, np.clip(.13 + .012 * n1 + .13 * gold + .15 * j, .06, 1), gold)


def marble():
    N = 1024
    c = makrana(N, 150, 340)
    n2 = field(N, 8, 90, 1.0, 1, 1, 342)
    save('marble', albedo(c, WHITE), n2 * .16 + field(N, 60, 400, .3, 1, 1, 343) * .10, .8, .27 + .04 * n2.clip(-1.5, 1.5), np.ones((N, N), f32), half=1)


def jali():
    """a screen of marble cut through: what is left of it, and where one sees through"""
    m = Image.open(f'{ART}/jali-m.png').convert('RGB').resize((512, 1024), Image.LANCZOS)
    k = np.asarray(m, f32)[..., 1] / 255
    c = S.srgb(albedo(makrana(1024, 150, 340), WHITE))[:, :512] * 255
    q = blur(k, 5)
    c = c * (.80 + .20 * ss(.3, .9, q))[..., None]
    Image.fromarray(np.concatenate([c, k[..., None] * 255], -1).clip(0, 255).astype(np.uint8), 'RGBA').save(f'{OUT}/jali-in.png')
    stuffs.cutouts(f'{OUT}/jali-in.png', 'jali', OUT, .34)


def plants():
    stuffs.cutouts(f'{ART}/plants.png', 'plants', OUT, .60)


def stone():
    """the red walks: slabs in courses, chipped at their edges, swept this evening"""
    N = 1024
    y, x = np.mgrid[0:N, 0:N].astype(f32) / N
    n1, n2, n3 = field(N, 1, 8, 1.6, 1, 1, 371), field(N, 8, 70, 1.0, 1, 1, 372), field(N, 120, 450, .2, 1, 1, 373)
    r = np.floor(y * 4)
    X = x * 2 + r * .5
    d = np.minimum(np.abs(X - np.round(X)) / 2, np.abs(y * 4 - np.round(y * 4)) / 4) * N
    who = (np.floor(X) % 2 + r * 2).astype(int) % 8
    tone = np.random.default_rng(5).normal(0, 1, 8).astype(f32)[who]
    j = ss(3.4 + n2 * .7, 1.2, d)
    c = sandstone(N, 86, 370) * (1 + .11 * tone + .05 * n2)[..., None]
    c = mix(c, lin('#5a4a3c'), ss(.6, 2.2, n1 + .4 * n2) * .25) * (1 - .62 * j)[..., None]
    save('stone', albedo(c, [.340, .165, .110]), -j * 3.2 + n3 * .32 + n2 * .7 + tone * .4, .7, .70 + .06 * n2.clip(-1, 1) - .14 * ss(.2, 1.6, -n1), 1 - .5 * j, half=1)


def lawn():
    N = 512
    b = field(N, 60, 256, .1, 1, 5, 381) + .8 * field(N, 50, 250, .1, 3, 1, 382)
    n1, n2 = field(N, 1, 7, 1.5, 1, 1, 383), field(N, 6, 40, 1.0, 1, 1, 384)
    c = mix(flat(N, '#2f4a1c'), lin('#6d8a3c'), ss(-1.6, 1.8, b + .4 * n2)) * (1 + .14 * n1 + .10 * n2)[..., None]
    save('lawn', albedo(c, [.050, .088, .030]), b * 1.5 + n2, .9, .88 + 0 * n1, 1 - .30 * ss(.2, -1.8, b))


def ripple():
    """small waves on the long pool"""
    N = 256
    h = field(N, 2, 9, 1.0, 1, 1, 391) * 1.5 + field(N, 9, 60, 1.1, 1, 1, 392) * .55
    save('ripple', None, h, 1.0)


def things():
    a, b = stuffs.n1, stuffs.n2
    metal = lambda c, h, rough: lambda: (np.array(c, f32) * (1 + .045 * a + .02 * b)[..., None], a * h, rough + .03 * b.clip(-1, 1), 1)
    stuffs.S['gold'] = metal([.93, .62, .24], .16, .24)
    stuffs.S['silver'] = metal([.90, .87, .82], .12, .20)
    stuffs.S['bronze'] = metal([.72, .46, .17], .20, .27)                               # brass, as it is worked in Moradabad
    stuffs.S['marble'] = lambda: (albedo(mix(flat(256, '#f1eee7'), lin('#c9c4bc'), np.exp(-np.abs(field(256, 1, 6, 1.8, 1, 1.6, 61) + .3 * a) * 7) * .25), WHITE), b * .12, .27, 0)
    stuffs.S['jade'] = lambda: stuffs.woven('#14503a', 56)
    stuffs.S['red'] = lambda: stuffs.woven('#8a1626', 56)
    stuffs.S['lapis'] = lambda: (mix(flat(256, '#12236a'), lin('#2a4ab0'), ss(-1, 1.6, a)) * (1 + .05 * b)[..., None], a * .05, .13, 0)
    stuffs.S['ruby'] = lambda: (mix(mix(flat(256, '#9a1d22'), lin('#d8683a'), ss(.2, 2.0, a) * .6), lin('#e8b070'), ss(1.6, 2.4, stuffs.n3 + .4 * b) * .5), b * .25, .30, 0)
    stuffs.S['sandstone'] = lambda: (albedo(sandstone(256, 64, 77), [.36, .175, .115]), b * .6 + stuffs.n3 * .25, .72, 0)
    stuffs.sheet(STUFFS)


if __name__ == '__main__':
    for n in sys.argv[3:] or ('art', 'floor', 'table', 'marble', 'jali', 'plants', 'stone', 'lawn', 'ripple', 'things'):
        globals()[n]()
