"""What the study in the Forbidden City is made of: python3 rooms/ming/surfaces.py OUT ART [names...]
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

OUT, ART = sys.argv[1], sys.argv[2]
S.OUT = OUT
f32 = np.float32
GILT = np.array([.90, .575, .205], f32)       # leaf gold on red lacquer
STUFFS = ['lacquer', 'gold', 'bronze', 'rosewood', 'ebony', 'celadon', 'porcelain', 'yellow', 'silk', 'jade', 'paper', 'peach', 'leaf', 'bark', 'soot', 'stone']      # as in ../ming.js


def paint(name):
    a = np.asarray(Image.open(f'{ART}/{name}.png').convert('RGB'), f32) / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(f32)


def worked(name):
    m = np.asarray(Image.open(f'{ART}/{name}-m.png').convert('RGB'), f32) / 255
    return m[..., 0], m[..., 1], m[..., 2]


def like(c, h, tol=.03):
    return ss(tol * 1.6, tol * .6, np.abs(c - lin(h)).max(-1))


def gilt(p):
    """where the drawing is gold: bright, middle, and the dark line round it"""
    hi = np.maximum(like(p, '#f4d98c', .10), like(p, '#e3b34a', .08))
    lo, line = like(p, '#c98a2a', .06), like(p, '#7a4a12', .035)
    return hi, lo, line


def art():
    """gold laid on red lacquer and carved, painted beams, silks and porcelain"""
    p, (sunk, proud, _) = paint('art'), worked('art')
    N = len(p)
    y, x = np.mgrid[0:N, 0:N]
    n1, n2 = field(N, 1, 10, 1.6, 1, 1, 331), field(N, 10, 120, 1.0, 1, 1, 332)
    hi, lo, line = gilt(p)
    beam = (y >= 352) & (y < 608)
    silk = (x >= 1280) & (y >= 1312) & (x < 1536) | (x >= 1792) & (y >= 1792)
    clay = (x >= 1536) & (y >= 1536) & (y < 1792) | (x >= 1536) & (x < 1792) & (y >= 1792)
    leaf = np.clip(hi + lo, 0, 1) * ~clay * ~(silk & (p[..., 1] > .25) & (p[..., 0] > .55) & (p[..., 2] < .08) & (lo + hi < .6))
    c = p * (1 + .06 * n1 + .05 * n2)[..., None]
    c = np.where(clay[..., None], p, c)
    c = mix(c, GILT * (1 + .07 * n2 + .05 * n1)[..., None], leaf * np.where(lo > hi, .80, 1))
    c = mix(c, GILT * .55, np.where(lo > hi, .5, 0) * leaf)                 # the deeper gold of clouds and manes
    q = blur(proud, 1.4) * .55 + blur(proud, 4.0) * .45                                  # soft backs, sharp edges
    weave = np.sin(x * 1.9) * np.sin(y * 1.9)
    h = q * 8.0 - blur(line, .8) * 2.2 - blur(sunk, 1.0) * 2.0
    h = np.where(beam, q * 2.2 - line, np.where(silk, blur(leaf, .9) * 1.4 + weave * .5, np.where(clay, 0, h)))
    low = np.clip((blur(h, 7) - h) * .075, 0, .45)
    c = c * (1 - low)[..., None]
    g = np.where(clay, 0, np.where(silk, leaf * .45, np.clip(leaf + line * .55, 0, 1)))
    r = np.where(silk, .74 - .30 * leaf, np.where(clay, .09, np.where(beam, .46 - .16 * leaf, .17 + .035 * n1.clip(-1, 1) + leaf * (.12 + .05 * n2.clip(-1, 1)) + .2 * line)))
    save('art', np.clip(c, 0, 1), h, 1.0, np.clip(r, .06, 1), g, half=1)


def table():
    """the table top: red lacquer with gold let into it, polished quite level: it has no picture of slopes"""
    p = paint('table')
    N = len(p)
    n1, n2 = field(N, 1, 9, 1.6, 1, 1, 311), field(N, 20, 200, 1.0, 1, 1, 312)
    hi, lo, line = gilt(p)
    leaf = np.clip(hi + lo, 0, 1)
    c = p * (1 + .05 * n1 + .03 * n2)[..., None]
    c = mix(c, GILT * np.where(lo > hi, .74, 1)[..., None] * (1 + .05 * n2)[..., None], leaf)
    save('table', np.clip(c, 0, 1), None, 1, np.clip(.13 + .012 * n1 + .15 * leaf + .10 * line, .06, 1), np.clip(leaf + line * .5, 0, 1))


def rug():
    """the emperor's carpet, knotted of wool and silk"""
    p = paint('rug')
    N = len(p)
    y, x = np.mgrid[0:N, 0:N]
    knot = np.sin(x * 2.1) * np.sin(y * 2.1)
    n1, n2 = field(N, 1, 12, 1.4, 1, 1, 321), field(N, 30, 300, .8, 1, 1, 322)
    stripe = field(N, 1, 60, 1.0, 9, 1, 323)
    c = p * (1 + .05 * n1 + .07 * n2 + .05 * stripe + .05 * knot)[..., None]
    edge = np.abs(blur(p.mean(-1), 1.0) - p.mean(-1))
    save('rug', np.clip(c, 0, 1), blur(p.mean(-1), 1.6) * 2.5 + knot * .8 + n2 * .7 - edge * 4, .9, .93 + 0 * n1, 1 - .25 * np.clip(edge * 5, 0, 1), half=1)


def lacquer():
    """red lacquer, layer upon layer, rubbed until it shines"""
    N = 512
    n1, n2 = field(N, 1, 7, 1.7, 1, 1, 341), field(N, 8, 80, 1.0, 1, 1, 342)
    c = mix(flat(N, '#8e1810'), lin('#6c0f0b'), ss(-.8, 1.8, n1) * .8) * (1 + .05 * n2)[..., None]
    save('lacquer', np.clip(c, 0, 1), n1 * .9 + n2 * .10, .5, .16 + .05 * ss(0, 2, n2 + n1), 1 + 0 * n1)


def floor():
    """the palace's golden bricks: clay fired for months, rubbed with oil, dark and still as water"""
    N = 1024
    y, x = np.mgrid[0:N, 0:N].astype(f32) / N
    n1, n2, n3 = field(N, 1, 9, 1.6, 1, 1, 351), field(N, 10, 90, 1.0, 1, 1, 352), field(N, 120, 500, .2, 1, 1, 353)
    K = 4
    X, Y = x * K, y * K
    d = np.minimum(np.abs(X - np.round(X)), np.abs(Y - np.round(Y))) / K * N
    d = np.where(True, d, d)
    tone = np.random.default_rng(8).normal(0, 1, (K, K)).astype(f32)[np.floor(Y).astype(int) % K, np.floor(X).astype(int) % K]
    j = ss(2.6, .9, d)
    c = mix(flat(N, '#5e5348'), lin('#443b36'), ss(-1.6, 2.2, n1 + .3 * n2) * .55) * (1 + .11 * tone + .04 * n2 + .03 * n3)[..., None]
    c = c * (1 - .58 * j)[..., None]
    save('floor', np.clip(c, 0, 1), -j * 1.6 + tone * .10, .8, np.clip(.13 + .03 * n1.clip(-1.4, 1.4) + .02 * n2 + .35 * j, .07, 1), 1 - .4 * j, half=1)


def stone():
    """white marble from Fangshan, which has stood in the rain"""
    N = 512
    n1, n2, n3 = field(N, 1, 7, 1.7, 1, 1, 361), field(N, 8, 70, 1.0, 1, 1, 362), field(N, 90, 250, .2, 1, 1, 363)
    v = np.exp(-np.abs(field(N, 1, 6, 1.8, 1, 1.7, 364) + .25 * n2) * 7)
    c = mix(mix(flat(N, '#dcd8cd'), lin('#b3ab9c'), v * .45), lin('#9a917f'), ss(.4, 2.2, n1 + .4 * n2) * .45) * (1 + .04 * n3)[..., None]
    save('stone', np.clip(c, 0, 1), n2 * .35 + n3 * .25, .8, .56 + .06 * n2.clip(-1, 1), 1 + 0 * n1, half=1)


def lattice():
    """flowers of six petals where the bars of a window cross: red lacquer, gilt at their hearts"""
    a = np.asarray(Image.open(f'{ART}/lattice.png').convert('RGB').resize((512, 512), Image.LANCZOS), f32) / 255
    k = np.asarray(Image.open(f'{ART}/lattice-m.png').convert('RGB').resize((512, 512), Image.LANCZOS), f32)[..., 1] / 255 if os.path.exists(f'{ART}/lattice-m.png') else a.mean(-1)
    k = np.maximum(k, ss(.25, .6, a.max(-1)))
    W, H = 512, 512
    y, x = np.mgrid[0:H, 0:W]
    d = np.full((H, W), 1e9)
    for j in range(5):
        for i in range(-1, 6):
            d = np.minimum(d, np.hypot(x - (i + (j % 2) * .5) * W / 4 - 0, y - j * H / 4))
    hub = ss(30, 26, d)
    c = flat(H, '#8a1a10', W)
    c = mix(c, GILT * .85, hub)
    c = c * (.62 + .38 * ss(.35, 1.0, blur(k, 3)))[..., None]
    Image.fromarray(np.concatenate([S.srgb(np.clip(c, 0, 1)) * 255, k[..., None] * 255], -1).clip(0, 255).astype(np.uint8), 'RGBA').save(f'{OUT}/lattice-in.png')
    stuffs.cutouts(f'{OUT}/lattice-in.png', 'lattice', OUT, .30)


def paper():
    """oiled paper in the windows with the evening behind it, for a surface that shines by itself. Left half: the side the sun
    is on; right half, above: where only the sky is; below: silk of a lantern with the flame behind it"""
    N = 512
    y, x = np.mgrid[0:N, 0:N].astype(f32) / N
    n1, n2 = field(N, 1, 9, 1.4, 1, 1, 371), field(N, 12, 120, .8, 3, 1, 372)
    west = mix(flat(N, '#ffb45a'), lin('#ff8a34') * .72, ss(.1, 1.0, y + .10 * n1))
    north = mix(flat(N, '#e8c39a') * .62, lin('#c89a78') * .48, ss(.0, .5, y + .05 * n1))
    u, v = (x - .5) * 2 - .5, (y - .5) * 2 - .5
    q = np.exp(-((u / .42) ** 2 + ((v - .10) / .46) ** 2))
    lamp = mix(flat(N, '#e8541c') * .55, lin('#ffd48a'), q)
    c = np.where((x < .5)[..., None], west, np.where((y < .5)[..., None], north, lamp)) * (1 + .05 * n2 + .04 * n1)[..., None]
    save('paper', np.clip(c, 0, 1))


def scroll():
    p = paint('scroll')
    N = len(p)
    n1, n2 = field(N, 1, 8, 1.5, 1, 1, 381), field(N, 30, 300, .8, 6, 1, 382)
    save('scroll', np.clip(p * (1 + .04 * n1 + .04 * n2)[..., None], 0, 1))


def things():
    a, b = stuffs.n1, stuffs.n2
    metal = lambda c, h, rough: lambda: (np.array(c, f32) * (1 + .045 * a + .02 * b)[..., None], a * h, rough + .03 * b.clip(-1, 1), 1)
    glaze = lambda c, d, r=.09, k=.35: lambda: (mix(flat(256, c), lin(d), ss(-1.2, 1.8, a) * k) * (1 + .02 * b)[..., None], a * .05, r, 0)
    stuffs.S['lacquer'] = lambda: (mix(flat(256, '#8e1810'), lin('#6c0f0b'), ss(-.8, 1.8, a) * .7), a * .10, .16, 0)
    stuffs.S['gold'] = metal(GILT, .16, .24)
    stuffs.S['bronze'] = metal([.50, .315, .125], .30, .34)
    stuffs.S['rosewood'] = lambda: stuffs.grain('#3a130c', '#6e2c18', 7, 43, .26)
    stuffs.S['celadon'] = glaze('#a9c2a6', '#86a78e')
    stuffs.S['porcelain'] = glaze('#eef0ee', '#dfe6ea')
    stuffs.S['yellow'] = lambda: stuffs.woven('#d99a1c', 56)
    stuffs.S['silk'] = lambda: stuffs.woven('#1d3f7a', 56)
    stuffs.S['jade'] = glaze('#7fb08a', '#c9d8b8', .16, .8)
    stuffs.S['paper'] = lambda: (lin('#efe2c4') * (1 + .03 * a + .03 * b)[..., None], b * .15, .85, 0)
    stuffs.S['peach'] = lambda: (mix(flat(256, '#f3c07a'), lin('#d8483a'), ss(-1.6, 2.4, a + .2 * b) * .30) * (1 + .03 * b)[..., None], b * .12, .55, 0)
    stuffs.S['stone'] = lambda: (mix(flat(256, '#dcd8cd'), lin('#a89f8e'), ss(-.4, 1.8, a + .4 * b) * .6), b * .4 + stuffs.n3 * .2, .56, 0)
    stuffs.sheet(STUFFS)


if __name__ == '__main__':
    for n in sys.argv[3:] or ('art', 'table', 'rug', 'lacquer', 'floor', 'stone', 'lattice', 'paper', 'scroll', 'things'):
        globals()[n]()
