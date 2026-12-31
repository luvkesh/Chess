"""What the palace ballroom in St Petersburg is made of: python3 rooms/winter/surfaces.py OUT ART HALL [names...]
ART holds what pictures.js drew, HALL what painting.py painted (for `canvas`). Each function leaves
OUT/<name>-c.png (colour), -n.png (which way the surface faces) and -r.png (roughness, and metal or shade)."""
import os, sys
import math
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../..'))
import surfaces as S
import stuffs
from surfaces import field, lin, mix, ss, tiled_blur as blur, flat, albedo, save
from stones import black, gilt, inlaid, lapis, luna, shards, giallo

OUT, ART, HALL = sys.argv[1:4]
S.OUT = OUT
f32 = np.float32
GILT = np.array([.93, .62, .25], f32)       # water-gilding over red bole
STUFFS = ['marble', 'malachite', 'gold', 'silver', 'brass', 'iron', 'walnut', 'ebony', 'cream', 'crimson', 'snow', 'ivory', 'ginger', 'leaf', 'paper', 'soot']      # as in ../winter.js


def paint(name, box=None, size=None):
    im = Image.open(f'{ART}/{name}.png').convert('RGB')
    if box:
        im = im.crop(box).resize(size, Image.LANCZOS)
    a = np.asarray(im, f32) / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(f32)


def worked(name):
    m = np.asarray(Image.open(f'{ART}/{name}-m.png').convert('RGB'), f32) / 255
    return m[..., 0], m[..., 1], m[..., 2]


def like(c, h, tol=.03):
    return ss(tol * 1.6, tol * .6, np.abs(c - lin(h)).max(-1))


def art():
    """carved and gilt on white stucco; enamel, lacquer, porcelain, paper, lace"""
    p, (sunk, proud, cut) = paint('art'), worked('art')
    N = len(p)
    y, x = np.mgrid[0:N, 0:N]
    n1, n2 = field(N, 1, 10, 1.6, 1, 1, 431), field(N, 10, 120, 1.0, 1, 1, 432)
    at = lambda x0, y0, w, h: (x >= x0) & (x < x0 + w) & (y >= y0) & (y < y0 + h)
    paper, glaze, cloth, medal = at(1216, 1616, 224, 304), at(1664, 912, 384, 640) | at(1216, 1296, 448, 320), at(0, 912, 384, 480), at(0, 1392, 384, 384)
    keys, fan = at(0, 1824, 512, 96), at(1440, 1616, 448, 224)
    hi, lo, line = np.maximum(like(p, '#f4d98c', .10), like(p, '#e3b34a', .08)), like(p, '#c98a2a', .06), like(p, '#7a4a12', .035)
    leaf = np.clip(hi + lo, 0, 1) * ~(paper | keys)
    c = p * (1 + .03 * n1 + .025 * n2)[..., None]
    q = blur(proud, 1.4) * .55 + blur(proud, 4.0) * .45                                  # soft backs, sharp edges
    h = q * 7.0 - blur(cut, .8) * 2.0 - blur(sunk, 1.0) * 1.6
    h = np.where(paper | keys, 0, np.where(cloth, blur(leaf, .9) * 1.2, np.where(glaze | fan, q * 1.4, np.where(medal, q * 3, h))))
    worn = ss(1.4, 2.6, n2 + .5 * n1) * ss(.0, .9, h - blur(h, 5)) * .40                 # the red bole shows where the gold is rubbed thin
    au = mix(GILT * (1 + .06 * n2 + .05 * n1)[..., None], lin('#8a3a1c'), worn * .6)
    c = mix(c, au, leaf * np.where(lo > hi, .85, 1))
    c = mix(c, GILT * .60, np.where(lo > hi, .45, 0) * leaf)
    low = np.clip((blur(h, 7) - h) * .085, 0, .5)
    c = c * (1 - low)[..., None]
    g = np.where(cloth, leaf * .4, np.clip(leaf * (1 - worn * .7) + line * .5 * ~(paper | keys), 0, 1))
    r = np.where(paper, .85, np.where(cloth, .74 - .30 * leaf, np.where(glaze | medal, .11 + .14 * leaf, np.where(keys, .16, .40 + .05 * n2.clip(-1, 1) - leaf * (.15 - .05 * n2.clip(-1, 1)) + .16 * line))))
    save('art', np.clip(c, 0, 1), h, 1.0, np.clip(r, .06, 1), g, half=1)


def velvet():
    """crimson velvet cut on a satin ground, gold thread in the ribbons"""
    N = 512
    p = paint('art', (0, 912, 384, 1392), (N, N))
    n1, n2 = field(N, 1, 6, 1.6, 1, 1, 451), field(N, 40, 250, .3, 1, 1, 452)
    k, au = ss(.30, .42, blur(p[..., 0], .6)), like(p, '#e3b34a', .16)
    c = p * (1 + .07 * n1 + .08 * n2)[..., None]
    c = mix(c, GILT * .8, au * .8)
    save('velvet', np.clip(c, 0, 1), blur(k, 1.4) * 2.0 + n2 * .5 + au, .8, .82 - .20 * (1 - k) - .30 * au, 1 - .2 * np.clip(blur(k, 6) - k, 0, 1))


def malachite(N, u, s=0, piece=1.05):
    """sawn thin from the stone of the Urals and laid so that no joint shows: rings of every green, each piece its own way round"""
    t, e = shards(N, u * piece, s + 1, .34)
    F = [field(N, 1, N / u * 1.0, 1.7, 1, 1, s + 11 + i) for i in range(4)]
    q = (t * 97.3) % 1
    f = np.select([q < .25, q < .5, q < .75], F[:3], F[3])
    p = f * 6.5 + t * 40 + .10 * field(N, N / u * 1.5, N / u * 8, 1.0, 1, 1, s + 21)
    b = .5 + .28 * np.sin(p * 1.9 + 1.1 * np.sin(p * .83)) + .22 * np.sin(p * 5.3 + .8 * np.sin(p * 2.1))
    c = mix(flat(N, '#04291a'), lin('#0c5c3a'), ss(.0, .45, b))
    c = mix(c, lin('#1f8a5a'), ss(.45, .78, b))
    c = mix(c, lin('#74c79e'), ss(.80, 1.0, b) * .75)
    c = mix(c, lin('#03180f'), np.exp(-(np.sin(p * 2.7) / .10) ** 2) * .55)
    return mix(c, lin('#042015'), ss(.035, .008, e) * .45)


def rhodonite(N, u, s=0):
    """the rose stone of the Urals with its black veins"""
    n1, n2 = field(N, 1, 10, 1.5, 1, 1, s + 1), field(N, N / u * .8, N / u * 9, 1.0, 1, 1, s + 2)
    a, b = field(N, 1, N / u * 1.1, 1.5, 1, 1.3, s + 3) + .30 * n2, field(N, 2, N / u * 2.4, 1.4, 1.3, 1, s + 4) + .3 * n2
    c = mix(flat(N, '#a84a5c'), lin('#dd96a2'), np.clip(.42 + .30 * n1 + .22 * n2, 0, 1))
    return mix(c, lin('#140b0c'), np.clip(np.exp(-np.abs(a) * 16) * ss(-.5, 1.0, n1) + .5 * np.exp(-np.abs(b) * 30), 0, 1) * .85)


def white(N, u, s=0):
    return luna(N, u * 1.6, s) * np.array([1.0, .975, .93], f32)


STONES = {'#0f6b43': malachite, '#f3ead6': white, '#b5606e': rhodonite, '#1f3f78': lapis, '#d9a441': giallo, '#ffcc33': gilt, '#0f0b09': black}


def table():
    """malachite, white marble, rose stone and lapis between lines of gilt bronze, polished like glass: quite level, so it has no picture of slopes"""
    c, gold, e = inlaid(f'{ART}/table.png', 160, STONES)
    N = len(c)
    n1 = field(N, 1, 9, 1.6, 1, 1, 411)
    j = blur(e, .6)
    c = c * (1 - .42 * np.clip(j, 0, 1))[..., None]
    save('table', np.clip(c, 0, 1), None, 1, np.clip(.11 + .012 * n1 + .15 * gold + .12 * j, .06, 1), gold)


def timber(dark, light, across=False, ray=0.0):
    """a wood for inlaid work, its grain along or across"""
    def f(N, u, s=0):
        ax, ay = (9, 1) if across else (1, 9)
        g, h = field(N, 2, N / u * 14, 1.1, ax, ay, s + 1), field(N, N / u * 6, min(N / 2.2, N / u * 40), .5, ax, ay, s + 2)
        c = mix(flat(N, dark), lin(light), np.clip(.5 + .30 * g + .14 * h, 0, 1))
        return c * (1 + .05 * field(N, 1, 8, 1.6, 1, 1, s + 3))[..., None]
    return f


WOODS = {'#e6c48e': timber('#c99a5c', '#ecc98e'), '#dcb67c': timber('#bb8a4e', '#dcb274', True), '#a8743c': timber('#7e4e22', '#b07a40'), '#7a4322': timber('#4e2712', '#83492a', True), '#43210f': timber('#26100a', '#4e2616'),
         '#7c2a24': timber('#571a18', '#8c332c', True), '#d9a441': timber('#b98234', '#e2b256'), '#ffcc33': gilt, '#0f0b09': timber('#0d0807', '#1f1512')}


def floor():
    """nine woods laid into a star for every pair that dances, waxed until the candles stand in it twice"""
    c, gold, e = inlaid(f'{ART}/floor.png', 113, WOODS)
    N = len(c)
    n1, n2 = field(N, 1, 9, 1.6, 1, 1, 401), field(N, 8, 90, 1.0, 1, 1, 402)
    j = blur(e, .8)
    c = c * (1 - .55 * np.clip(j, 0, 1))[..., None] * (1 + .03 * n2)[..., None] * 1.18
    save('floor', np.clip(c, 0, 1), -j * .5, .5, np.clip(.16 + .03 * n1.clip(-1.4, 1.4) + .025 * n2 + .16 * j, .07, 1), 1 - .3 * j, half=1)


def stone():
    """smooth white stucco, waxed, a breath of warmth in it"""
    N = 512
    n1, n2, n3 = field(N, 1, 7, 1.7, 1, 1, 461), field(N, 8, 70, 1.0, 1, 1, 462), field(N, 90, 250, .2, 1, 1, 463)
    c = mix(flat(N, '#f4f1ea'), lin('#ebe5d9'), np.clip(.4 + .2 * n1 + .12 * n2, 0, 1)) * (1 + .014 * n3)[..., None]
    save('stone', np.clip(c, 0, 1), n2 * .12 + n3 * .10, .6, .38 + .04 * n2.clip(-1, 1), 1 + 0 * n1, half=1)


def mala():
    """malachite by itself, for columns, urns and the hearth"""
    N = 1024
    c = malachite(N, 205, 470, .95)
    n1 = field(N, 1, 9, 1.6, 1, 1, 471)
    save('mala', np.clip(c, 0, 1), None, 1, np.clip(.12 + .015 * n1, .06, 1), 1 + 0 * n1)


def frost():
    """flowers of ice as light on black, for the panes add it: on the left they grow from the pane's lower left corner, on the
    right low along its foot, higher at both ends"""
    from PIL import Image, ImageDraw
    N, r = 1536, np.random.default_rng(17)
    out = []

    def fern(d, x, y, a, long, bend):
        """a curved stem, close barbs on both sides like a feather's, finer ones on them"""
        n, step = max(6, int(long / 11)), 11
        w0 = long * r.uniform(.20, .30)
        for i in range(n):
            s = i / n
            a += bend / n * (.4 + 1.2 * s)
            u, v = x + math.cos(a) * step, y - math.sin(a) * step
            d.line((x, y, u, v), fill=int(255 - 90 * s), width=max(1, round(5 * (1 - s))))
            w = w0 * (1 - s) ** .75 * min(1, .35 + s * 5) * r.uniform(.8, 1.15)
            for q in (-1, 1):
                b, px, py, m = a + q * (1.0 - .25 * s), x, y, int(w / 10)
                for j in range(m):
                    b -= q * .030
                    k = 1 - j / m
                    nx, ny = px + math.cos(b) * 10, py - math.sin(b) * 10
                    d.line((px, py, nx, ny), fill=int(70 + 130 * k), width=2)
                    for e in (-1, 1):
                        c, l = b + e * .95, 3 + 15 * k * min(1, w / 90)
                        d.line((px, py, px + math.cos(c) * l, py - math.sin(c) * l), fill=int(50 + 70 * k), width=1)
                    px, py = nx, ny
            x, y = u, v
    for kind in (0, 1):
        im = Image.new('L', (N, N))
        d = ImageDraw.Draw(im)
        if kind == 0:
            for t in np.linspace(0, 1, 17) ** 1.3:
                fern(d, t * N * .92, N, math.pi / 2 - .25 + r.uniform(-.25, .25), N * (.46 * (1 - t) ** 1.2 + .10) * r.uniform(.8, 1.15), r.uniform(-1.1, .5))
                fern(d, 0, N - t * N * .96, .25 + r.uniform(-.25, .25), N * (.42 * (1 - t) ** 1.2 + .08) * r.uniform(.8, 1.15), r.uniform(-.4, 1.1))
        else:
            for t in np.linspace(.01, .99, 23):
                e = abs(2 * t - 1)
                fern(d, t * N, N, math.pi / 2 + r.uniform(-.35, .35) - .3 * (t - .5), N * (.10 + .30 * e ** 2.2) * r.uniform(.75, 1.2), r.uniform(-1.2, 1.2))
        a = np.asarray(im.resize((512, 512), Image.LANCZOS)).astype(f32) / 255
        y, x = np.mgrid[0:512, 0:512] / 511
        edge = np.maximum(np.exp(-x / .10), np.exp(-(1 - y) / .10)) if kind == 0 else np.exp(-(1 - y) / .07)
        out.append(np.clip(a * 1.1 + .42 * edge * (1 + .25 * field(512, 2, 40, 1.2, 1, 1, 90 + kind)), 0, 1))
    a = np.concatenate(out, 1)[..., None] * np.array((.80, .90, 1.0))
    Image.fromarray((np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055) * 255 + .5).astype(np.uint8)).save(f'{OUT}/frost-c.png')


def drift():
    """snow: soft heaps, a glitter of single crystals"""
    N = 512
    n1, n2, n3 = field(N, 1, 6, 1.7, 1, 1, 481), field(N, 10, 60, 1.0, 1, 1, 482), field(N, 100, 250, .1, 1, 1, 483)
    c = mix(flat(N, '#e6edf6'), lin('#c9d6e8'), np.clip(.35 + .3 * n1 + .1 * n2, 0, 1)) * (1 + .05 * ss(1.6, 2.4, n3))[..., None]
    save('drift', np.clip(c, 0, 1), n1 * 1.6 + n2 * .7 + n3 * .35, 1.0, .72 - .4 * ss(1.8, 2.5, n3), 1 + 0 * n1, half=1)


def canvas():
    """the troika (painting.py), as large as the wall shows it"""
    Image.open(f'{HALL}/troika.png').convert('RGB').resize((1024, 640), Image.LANCZOS).save(f'{OUT}/canvas-c.png')


def lin_of(a):
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(f32)


def things():
    a, b = stuffs.n1, stuffs.n2
    metal = lambda c, h, rough: lambda: (np.array(c, f32) * (1 + .045 * a + .02 * b)[..., None], a * h, rough + .03 * b.clip(-1, 1), 1)
    glaze = lambda c, d, r=.12, k=.35: lambda: (mix(flat(256, c), lin(d), ss(-1.2, 1.8, a) * k) * (1 + .02 * b)[..., None], a * .05, r, 0)
    stuffs.S['marble'] = lambda: (mix(flat(256, '#ece5d8'), lin('#c8bcab'), np.exp(-np.abs(field(256, 1, 6, 1.8, 1, 1.6, 61) + .3 * a) * 7) * .30), b * .12, .30, 0)
    stuffs.S['malachite'] = lambda: (malachite(256, 80, 77, .9), a * .03, .13, 0)
    stuffs.S['gold'] = metal(GILT, .16, .24)
    stuffs.S['silver'] = metal([.90, .89, .86], .12, .18)
    stuffs.S['brass'] = metal([.88, .60, .24], .14, .20)
    stuffs.S['iron'] = metal([.28, .28, .29], .20, .40)
    stuffs.S['walnut'] = lambda: stuffs.grain('#2c170c', '#5e3820', 7, 43, .28)
    stuffs.S['ebony'] = glaze('#0c0a0b', '#1a1618', .10, .6)
    stuffs.S['cream'] = glaze('#f4ecda', '#e2d5b8', .20, .5)
    stuffs.S['crimson'] = lambda: stuffs.woven('#8e1024', 56)
    stuffs.S['snow'] = lambda: (mix(flat(256, '#e6edf6'), lin('#c9d6e8'), np.clip(.35 + .25 * a + .1 * b, 0, 1)), a * .6 + b * .4, .75, 0)
    stuffs.S['ivory'] = glaze('#f3ead8', '#e0d0b4', .30, .5)
    stuffs.S['ginger'] = lambda: (mix(flat(256, '#8a4a1c'), lin('#b8702e'), np.clip(.45 + .3 * a + .2 * b, 0, 1)), a * .5 + b * .6, .66, 0)
    stuffs.S['leaf'] = lambda: (mix(flat(256, '#12301e'), lin('#2f5c34'), np.clip(.4 + .3 * a + .2 * b, 0, 1)), b * .4, .5, 0)
    stuffs.S['paper'] = lambda: (lin('#f1e8d2') * (1 + .03 * a + .03 * b)[..., None], b * .15, .85, 0)
    stuffs.sheet(STUFFS)


if __name__ == '__main__':
    for n in sys.argv[4:] or ('art', 'velvet', 'table', 'floor', 'stone', 'mala', 'frost', 'drift', 'canvas', 'things'):
        globals()[n]()
