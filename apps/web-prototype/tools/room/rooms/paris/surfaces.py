"""What the cafe's terrace below the Eiffel Tower is made of: python3 rooms/paris/surfaces.py OUT ART [names...]
ART holds what pictures.js drew. Each function leaves OUT/<name>-c.png (colour), -n.png (which way the surface faces) and
-r.png (roughness, and metal or shade)."""
import os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../..'))
import surfaces as S
import stuffs
from surfaces import field, lin, mix, ss, tiled_blur as blur, flat, save
from stones import giallo, verde, veined, black, gilt, inlaid

OUT, ART = sys.argv[1:3]
S.OUT = OUT
f32 = np.float32
GILT = np.array([.92, .62, .25], f32)
STUFFS = ['marble', 'porcelain', 'gold', 'brass', 'iron', 'green', 'cream', 'crimson', 'rattan', 'walnut', 'crust', 'choco', 'linen', 'leaf', 'bark', 'soot']      # as in ../paris.js


def paint(name):
    a = np.asarray(Image.open(f'{ART}/{name}.png').convert('RGB'), f32) / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(f32)


def like(c, h, tol=.03):
    return ss(tol * 1.6, tol * .6, np.abs(c - lin(h)).max(-1))


def art():
    """gilt ornament on painted iron and plaster; posters, porcelain and painted tiles among it"""
    p = paint('art')
    m = np.asarray(Image.open(f'{ART}/art-m.png').convert('RGB'), f32) / 255
    sunk, proud, cut = m[..., 0], m[..., 1], m[..., 2]
    N = len(p)
    y, x = np.mgrid[0:N, 0:N]
    n1, n2 = field(N, 1, 10, 1.6, 1, 1, 431), field(N, 10, 120, 1.0, 1, 1, 432)
    at = lambda x0, y0, w, h: (x >= x0) & (x < x0 + w) & (y >= y0) & (y < y0 + h)
    paper = at(1024, 1088, 384, 256) | at(0, 1344, 768, 576) | at(1344, 1792, 448, 256)
    glaze, slate = at(1344, 1344, 448, 448) | at(1792, 1344, 256, 704), at(1408, 1088, 320, 256)
    swag, green = at(0, 496, 2048, 192), at(0, 128, 2048, 192) | at(0, 992, 2048, 48) | at(0, 1088, 1024, 256) | at(768, 1344, 576, 704)
    hi, lo, line = np.maximum(like(p, '#f4d98c', .10), like(p, '#e3b34a', .08)), like(p, '#c98a2a', .06), like(p, '#7a4a12', .035)
    leaf = np.clip(hi + lo, 0, 1) * ~(paper | slate)
    c = p * (1 + .035 * n1 + .03 * n2)[..., None]
    q = blur(proud, 1.4) * .55 + blur(proud, 4.0) * .45                                  # soft backs, sharp edges
    h = np.where(paper | slate, 0, q * np.where(glaze, 1.0, np.where(swag, 4.5, 6.5)) - blur(cut, .8) * 1.8 - blur(sunk, 1.0) * 1.6)
    c = mix(c, GILT * (1 + .06 * n2 + .05 * n1)[..., None] * np.where(lo > hi, .72, 1)[..., None], leaf)
    low = np.clip((blur(h, 7) - h) * .085, 0, .5)
    c = c * (1 - low * ~glaze)[..., None]
    g = np.clip(leaf + line * .5 * ~(paper | slate | swag), 0, 1)
    r = np.where(paper, .72, np.where(slate, .85, np.where(glaze, .10 + .03 * n2.clip(-1, 1), np.where(green, .24 + .04 * n2.clip(-1, 1), .46 + .05 * n2.clip(-1, 1)))))
    save('art', np.clip(c, 0, 1), h, 1.0, np.clip(r + (.25 + .05 * n2.clip(-1, 1) - r) * leaf * .9, .06, 1), g, half=1)


def verre():
    """coloured glass: streaks and seeds in it, brighter in the middle where the lamps hang behind"""
    p = paint('verre')
    N = len(p)
    n1, n2 = field(N, 2, 24, 1.3, 1, 2.4, 441), field(N, 40, 300, .5, 1, 1, 442)
    save('verre', np.clip(p * (1 + .16 * n1 + .05 * n2)[..., None], 0, 1))


def turquin(N, u, s=0):
    """the blue marble of the Pyrenees: slate blue, clouded, with fine white veins"""
    n1, n2 = field(N, 1, 10, 1.6, 1.3, 1, s + 1), field(N, N / u * .8, N / u * 9, 1.0, 1, 1, s + 2)
    a = field(N, 1, N / u * 1.6, 1.6, 1.8, 1, s + 3) + .20 * n2
    c = mix(flat(N, '#33404f'), lin('#66788c'), np.clip(.42 + .26 * n1 + .16 * n2, 0, 1))
    return mix(c, lin('#d5dbe0'), np.exp(-np.abs(a) * 24) * ss(-.5, 1.0, n1) * .55)


def carrara(N, u, s=0):
    """white marble with grey clouds that run one way"""
    n1, n2 = field(N, 1, 8, 1.7, 1.6, 1, s + 1), field(N, N / u * .7, N / u * 8, 1.1, 1, 1, s + 2)
    a = field(N, 1, N / u * 1.1, 1.7, 1, 1.9, s + 3) + .16 * n2
    c = mix(flat(N, '#e4e0d8'), lin('#c8c6c2'), np.clip(.30 + .24 * n1 + .10 * n2, 0, 1))
    return mix(c, lin('#8e949b'), np.exp(-np.abs(a) * 11) * ss(-.8, 1.2, n1) * .50)


def lias(N, u, s=0):
    """the pale hard limestone of Paris floors"""
    n1, n2, n3 = field(N, 1, 8, 1.6, 1, 1, s + 1), field(N, 10, 90, 1.0, 1, 1, s + 2), field(N, 100, 400, .2, 1, 1, s + 3)
    return mix(flat(N, '#d9ccac'), lin('#b9a682'), np.clip(.35 + .22 * n1 + .14 * n2, 0, 1)) * (1 + .03 * n3)[..., None]


lilac = lambda N, u, s=0: mix(veined(N, u, s), lin('#6b5a9c'), .72)
rosy = lambda N, u, s=0: mix(carrara(N, u, s), lin('#b8685c'), .72)
STONES = {'#f3efe6': carrara, '#5d6f84': turquin, '#ffcc33': gilt, '#1f4a35': verde, '#8a7fb0': lilac, '#d9a441': giallo, '#b5746a': rosy, '#e6dabd': lias, '#0f0b09': black}


def table():
    """marbles and brass let into white marble, polished: quite level, so it has no picture of slopes"""
    c, gold, e = inlaid(f'{ART}/table.png', 176, STONES)
    n1 = field(len(c), 1, 9, 1.6, 1, 1, 411)
    j = blur(e, .6)
    save('table', np.clip(c * (1 - .42 * np.clip(j, 0, 1))[..., None], 0, 1), None, 1, np.clip(.13 + .012 * n1 + .13 * gold + .12 * j, .06, 1), gold)


def floor():
    """limestone and small blue stones, trodden, washed every morning"""
    c, gold, e = inlaid(f'{ART}/floor.png', 150, STONES)
    N = len(c)
    m = np.asarray(Image.open(f'{ART}/floor-m.png').convert('RGB'), f32)[..., 2] / 255
    n1, n2 = field(N, 1, 9, 1.6, 1, 1, 401), field(N, 8, 90, 1.0, 1, 1, 402)
    y, x = np.mgrid[0:N, 0:N] // (N // 2)
    slab = np.take(np.array([1.02, .95, .98, 1.05]), y * 2 + x)                          # no two slabs quite alike
    j = np.clip(blur(np.maximum(e, m), 1.2) * 1.6, 0, 1)
    c = c * (slab * (1 + .03 * n2) * (1 - .55 * j))[..., None]
    c = mix(c, lin('#7d6c52'), ss(.3, 2.2, n1 + .5 * n2) * .18)
    save('floor', np.clip(c, 0, 1), -j * 1.3 + n2 * .18, .7, np.clip(.34 + .05 * n1.clip(-1.4, 1.4) + .05 * n2 + .3 * j, .1, 1), 1 - .3 * j, half=1)


def stone():
    """the warm limestone Paris is built of"""
    N = 512
    n1, n2, n3 = field(N, 1, 7, 1.7, 1, 1, 461), field(N, 8, 70, 1.0, 1, 1, 462), field(N, 90, 250, .2, 1, 1, 463)
    shell = ss(1.5, 2.6, field(N, 30, 110, .7, 1.5, 1, 464))
    c = mix(mix(flat(N, '#e3d6b8'), lin('#c5b189'), np.clip(.30 + .25 * n1 + .15 * n2, 0, 1)), lin('#8f7f62'), ss(.6, 2.3, n1 + .5 * n2) * .30) * (1 + .04 * n3 - .16 * shell)[..., None]
    save('stone', np.clip(c, 0, 1), n2 * .35 + n3 * .30 - shell * 1.2, .8, .62 + .06 * n2.clip(-1, 1), 1 - .3 * shell, half=1)


def leaves():
    stuffs.cutouts(f'{ART}/leaves.png', 'leaves', OUT, .55)


def treil():
    stuffs.cutouts(f'{ART}/treil.png', 'treil', OUT, .48)


def ripple():
    N = 256
    save('ripple', None, field(N, 1, 5, .8, 1, 2.2, 491) * 1.6 + field(N, 4, 18, 1.0, 1, 1.6, 492) * .9 + field(N, 16, 70, 1.1, 1, 1, 493) * .35, 1.0)


def things():
    a, b, M = stuffs.n1, stuffs.n2, 256
    x = stuffs.x
    metal = lambda c, h, rough: lambda: (np.array(c, f32) * (1 + .045 * a + .02 * b)[..., None], a * h, rough + .03 * b.clip(-1, 1), 1)
    glaze = lambda c, d, r=.12, k=.35: lambda: (mix(flat(M, c), lin(d), ss(-1.2, 1.8, a) * k) * (1 + .02 * b)[..., None], a * .05, r, 0)

    def crust():                                                     # butter pastry: thin layers, darker where the oven caught them
        w = np.sin(6.2832 * (x * 9 + .35 * a)) * .5 + .5
        return mix(mix(flat(M, '#e0a04c'), lin('#a85a1e'), w * .75), lin('#5e2a0e'), ss(.6, 1.9, a + .5 * b + w) * .45), w * 2.4 + b * .5, .42, 0
    stuffs.S.update({
        'marble': lambda: (mix(flat(M, '#e4e0d8'), lin('#9aa0a8'), np.exp(-np.abs(field(M, 1, 6, 1.8, 1, 1.6, 61) + .3 * a) * 7) * .40), b * .15, .22, 0),
        'porcelain': glaze('#f6f2ea', '#e6e0d4', .10, .3), 'gold': metal(GILT, .12, .22), 'brass': metal([.82, .58, .26], .14, .26), 'iron': metal([.10, .10, .105], .25, .42), 'green': glaze('#1d4a37', '#13352a', .22, .5),
        'cream': glaze('#efe6d2', '#d8c9a8', .32, .5), 'crimson': lambda: stuffs.woven('#9c1c26', 48), 'walnut': lambda: stuffs.grain('#3a1a0c', '#7a4524', 7, 43, .26), 'rattan': stuffs.S['basket'], 'crust': crust,
        'choco': glaze('#2a120a', '#3e1d10', .26, .6), 'linen': lambda: stuffs.woven('#efe9dc', 60)})
    stuffs.sheet(STUFFS)


if __name__ == '__main__':
    for n in sys.argv[3:] or ('art', 'verre', 'table', 'floor', 'stone', 'leaves', 'treil', 'ripple', 'things'):
        globals()[n]()
