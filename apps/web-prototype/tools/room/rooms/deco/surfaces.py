"""What the roof garden over Times Square is made of: python3 rooms/deco/surfaces.py OUT ART [names...]
ART holds what pictures.js drew. Each function leaves OUT/<name>-c.png (colour), -n.png (which way the surface
faces) and -r.png (roughness, and metal or shade)."""
import os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '../..')]
import surfaces as S
import stuffs
from surfaces import field, lin, mix, ss, tiled_blur as blur, flat, save
from stones import inlaid, shards, verde

OUT, ART = sys.argv[1:3]
S.OUT = OUT
f32 = np.float32
GILT = np.array([.94, .66, .29], f32)       # polished brass, lightly gilt
CHROME = np.array([.62, .64, .67], f32)
STUFFS = ['noir', 'verde', 'gold', 'chrome', 'brass', 'iron', 'macassar', 'walnut', 'ivory', 'emerald', 'ruby', 'choco', 'cream', 'leaf', 'paper', 'soot']      # as in ../deco.js


def paint(name):
    a = np.asarray(Image.open(f'{ART}/{name}.png').convert('RGB'), f32) / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(f32)


def worked(name):
    m = np.asarray(Image.open(f'{ART}/{name}-m.png').convert('RGB'), f32) / 255
    return m[..., 0], m[..., 1], m[..., 2]


def like(c, h, tol=.03):
    return ss(tol * 1.6, tol * .6, np.abs(c - lin(h)).max(-1))


def pearl(N, u, s=0):
    """mother of pearl, laid in small pieces: silver that turns pink, green and gold as the light goes over it"""
    t, e = shards(N, u * .62, s + 3, .10)
    n1, n2 = field(N, N / u * .5, N / u * 5, 1.2, 1, 2.4, s + 1), field(N, N / u * .4, N / u * 3, 1.3, 1.8, 1, s + 2)
    a = n1 * 1.3 + (t * 91.7 % 1) * 6.3
    tint = np.stack([1 + .13 * np.sin(a), 1 + .08 * np.sin(a + 2.2), 1 + .13 * np.sin(a + 4.1)], -1)
    c = (np.array([.80, .77, .74], f32) * tint * (1 + .10 * n2)[..., None]).astype(f32)
    return mix(c, lin('#6d645c'), ss(.05, .015, e) * .55)


def macassar(N, u, s=0, tall=True):
    """black wood with brown flames"""
    ax, ay = (1, 16) if tall else (16, 1)
    f = field(N, 1, N / u * 3.2, 1.2, ax, ay, s + 1) * 1.0 + .35 * field(N, N / u * 3, N / u * 16, .8, ax, ay, s + 2)
    c = mix(flat(N, '#160a07'), lin('#6e3a1c'), ss(.05, 1.25, f) * .85)
    return mix(c, lin('#a8662f'), ss(1.0, 2.0, f) * .5)


def lacquer(dark, light):
    def f(N, u, s=0):
        n = field(N, 1, 8, 1.6, 1, 1, s + 1)
        return mix(flat(N, dark), lin(light), np.clip(.35 + .22 * n, 0, 1))
    return f


def chrome(N, u, s=0):
    return np.broadcast_to(CHROME, (N, N, 3)) * (1 + .03 * field(N, 2, 30, 1, 1, 1, s))[..., None]


def art():
    """gold, chrome, pearl, enamel and woods laid into black lacquer; paper and drum skins"""
    p, (sunk, proud, cut) = paint('art'), worked('art')
    N = len(p)
    y, x = np.mgrid[0:N, 0:N]
    n1, n2 = field(N, 1, 10, 1.6, 1, 1, 431), field(N, 10, 120, 1.0, 1, 1, 432)
    at = lambda x0, y0, w, h: (x >= x0) & (x < x0 + w) & (y >= y0) & (y < y0 + h)
    paper, skin = at(416, 1376, 320, 416), at(1440, 1088, 608, 320)
    au = np.clip(like(p, '#e3b34a', .07) + like(p, '#c98a2a', .06), 0, 1) * ~paper
    cr = np.clip(like(p, '#c9ced6', .06) + like(p, '#8f969f', .06), 0, 1) * ~(paper | skin)
    line = like(p, '#5a3a14', .03)
    pe, bl = like(p, '#e9e4e2', .035) * ~(paper | skin), like(p, '#120f10', .012)
    grain = field(N, 4, 420, .9, 1, 14, 433)
    c = p.copy()
    ebony = like(p, '#3a2016', .012)
    c = mix(c, macassar(N, 96, 434), ebony)
    for h, d in (('#7a4a26', .34), ('#d9b076', .16), ('#8c3f24', .30)):
        c = c * (1 + d * like(p, h, .03) * grain)[..., None]
    pearls = pearl(N, 60, 440)
    c = mix(c, pearls, pe)
    c = c * (1 + .03 * n1 + .025 * n2)[..., None]
    c = mix(c, GILT * (1 + .05 * n2 + .04 * n1)[..., None], au)
    c = mix(c, GILT * .62, like(p, '#c98a2a', .06) * ~paper * .6)
    c = mix(c, CHROME * np.where(like(p, '#8f969f', .06) > .5, .72, 1)[..., None], cr)
    h = (blur(proud, 1.2) * .6 + blur(proud, 3.2) * .4) * 5.0 - blur(cut, .8) * 1.8 - blur(sunk, 1.0) * 1.6 + grain * .10 * ebony
    h = np.where(paper | skin, 0, h)
    low = np.clip((blur(h, 6) - h) * .09, 0, .5)
    c = c * (1 - low)[..., None]
    g = np.clip(au * .98 + cr * .98 + line * .5 * ~(paper | skin), 0, 1)
    r = np.where(paper, .85, np.where(skin, .42, .20 + .02 * n1.clip(-1, 1)))
    r = r + (.085 - r) * bl * ~paper
    r = r + au * .02 + cr * (.13 - r) * .9 + pe * .02
    save('art', np.clip(c, 0, 1), h, 1.0, np.clip(r + .10 * line, .06, 1), g, half=1)


INLAY = {'#0f0b09': lacquer('#050404', '#0e0b0a'), '#0e3329': lacquer('#042019', '#0c3f32'), '#efe6da': pearl, '#43210f': lambda N, u, s=0: macassar(N, u * 1.6, s), '#ffcc33': lambda N, u, s=0: np.broadcast_to(GILT, (N, N, 3)) * (1 + .05 * field(N, 2, 60, 1, 1, 1, s))[..., None], '#c0c8d2': chrome}


def table():
    """a skyline and a sunburst in gold, ebony and mother of pearl under black lacquer, polished till it is level: no picture of slopes"""
    c, gold, e = inlaid(f'{ART}/table.png', 165, INLAY)
    N = len(c)
    n1 = field(N, 1, 9, 1.6, 1, 1, 411)
    metal = np.clip(gold + like(paint('table'), '#c0c8d2', .05), 0, 1)
    j = blur(e, .6)
    c = c * (1 - .35 * np.clip(j, 0, 1))[..., None]
    save('table', np.clip(c, 0, 1), None, 1, np.clip(.085 + .010 * n1 + .11 * metal + .10 * j, .06, 1), metal)


def terrazzo(ground, chips, size=.052):
    """marble chips in tinted cement, ground flat and polished"""
    def f(N, u, s=0):
        c = flat(N, ground)
        for i, (k, share) in enumerate(((1.0, .75), (.55, .6))):
            t, e = shards(N, u * size * k * 2.2, s + 7 * i + 1, .30)
            q = (t * 137.1) % 1
            col = np.zeros((N, N, 3), f32)
            edge = 0
            for h, w in chips:
                col += ((q >= edge) & (q < edge + w))[..., None] * lin(h)
                edge += w
            c = mix(c, col, (q < edge) * ss(.10, .20, e) * share)
        return c * (1 + .04 * field(N, 1, 8, 1.6, 1, 1, s + 40))[..., None]
    return f


CHIPS = {'#120f10': terrazzo('#0b0b0d', (('#17171b', .34), ('#2c2c33', .20), ('#6a5a42', .07), ('#0e2a22', .14))), '#12483a': terrazzo('#0a2c23', (('#134a3a', .34), ('#1f6b55', .20), ('#8fae9c', .05), ('#071b16', .16))),
         '#d9ccb0': terrazzo('#b3a27f', (('#d9ccb0', .36), ('#efe6cf', .20), ('#8f7a54', .12), ('#5a4a34', .05))), '#ffcc33': lambda N, u, s=0: np.broadcast_to(GILT * .92, (N, N, 3))}


def floor():
    """terrazzo in black and green, every colour between strips of brass, ground until the signs stand in it"""
    c, gold, e = inlaid(f'{ART}/floor.png', 113, CHIPS)
    N = len(c)
    n1, n2 = field(N, 1, 9, 1.6, 1, 1, 401), field(N, 8, 90, 1.0, 1, 1, 402)
    j = blur(e, .7)
    c = c * (1 - .30 * np.clip(j, 0, 1))[..., None] * (1 + .03 * n2)[..., None]
    save('floor', np.clip(c, 0, 1), -j * .4 + gold * .25, .5, np.clip(.13 + .03 * n1.clip(-1.4, 1.4) + .02 * n2 + .08 * j + .06 * gold, .07, 1), gold, half=1)


def noir():
    """black marble shot with gold: long veins that run side by side, part and meet again, a few thin white ones across"""
    N = 1024
    y, x = np.mgrid[0:N, 0:N] / N
    n1, n2, n3 = field(N, 1, 5, 1.8, 1, 1, 501), field(N, 4, 40, 1.3, 1, 1, 502), field(N, 1, 4, 1.8, 1, 1, 503)
    c = mix(flat(N, '#0a090b'), lin('#1a181b'), np.clip(.4 + .3 * n1, 0, 1))

    def vein(turns, slant, swing, fine, seed, width, col, strength, gate):
        """lines of one phase: `turns` of them over the picture, leaning by `slant` turns, pushed about by slow and fine noise"""
        p = turns * y + slant * x + swing * field(N, 1, 4, 1.9, 1, 1, seed) + fine * n2
        d = np.abs((p + .5) % 1 - .5) / np.maximum(np.hypot(np.gradient(p, axis=0), np.gradient(p, axis=1)), 1e-6)      # how many dots away
        k = np.clip(ss(-gate, 1.2, field(N, 1, 7, 1.6, 1, 1, seed + 1)), 0, 1)
        return np.exp(-(d / (width * (.35 + k))) ** 2) * k * strength
    for a in ((3, 1, .42, .035, 511, 3.4, '#c89244', .95, .5), (5, 2, .55, .05, 521, 1.7, '#a87430', .85, .1), (9, 3, .80, .07, 531, .9, '#8a6232', .7, .1), (2, -4, .5, .05, 541, 1.1, '#d8d0c2', .75, -.3)):
        c = mix(c, lin(a[6]), vein(*a))
    cloud = np.exp(-(((3 * y + x + .42 * field(N, 1, 4, 1.9, 1, 1, 511) + .035 * n2 + .5) % 1 - .5) / .055) ** 2) * ss(-.2, 1.3, n3)
    c = mix(c, lin('#6b4a24'), cloud * .30)
    save('noir', np.clip(c, 0, 1), None, 1, np.clip(.10 + .015 * n1, .06, 1), 1 + 0 * n1, half=1)


def stone():
    """pale limestone, rubbed smooth"""
    N = 512
    n1, n2, n3 = field(N, 1, 6, 1.8, 1, 1, 461), field(N, 6, 50, 1.2, 1, 1, 462), field(N, 90, 250, .2, 1, 1, 463)
    c = mix(flat(N, '#efe4cb'), lin('#e2d3b2'), np.clip(.4 + .22 * n1 + .10 * n2, 0, 1)) * (1 + .022 * n3)[..., None]
    save('stone', np.clip(c, 0, 1), n2 * .10 + n3 * .10, .6, .46 + .04 * n2.clip(-1, 1), 1 + 0 * n1, half=1)


def glass():
    Image.open(f'{ART}/glass.png').convert('RGB').save(f'{OUT}/glass-c.png')


def things():
    a, b = stuffs.n1, stuffs.n2
    metal = lambda c, h, rough: lambda: (np.array(c, f32) * (1 + .035 * a + .02 * b)[..., None], a * h, rough + .03 * b.clip(-1, 1), 1)
    glaze = lambda c, d, r=.12, k=.35: lambda: (mix(flat(256, c), lin(d), ss(-1.2, 1.8, a) * k) * (1 + .02 * b)[..., None], a * .05, r, 0)
    stuffs.S['noir'] = glaze('#080708', '#121013', .08, .6)
    stuffs.S['verde'] = lambda: (verde(256, 90, 77), a * .03, .12, 0)
    stuffs.S['gold'] = metal(GILT, .10, .17)
    stuffs.S['chrome'] = metal([.66, .68, .71], .06, .09)
    stuffs.S['brass'] = metal([.86, .60, .27], .14, .24)
    stuffs.S['iron'] = metal([.24, .24, .26], .20, .38)
    stuffs.S['macassar'] = lambda: (macassar(256, 60, 88), b * .06, .14, 0)
    stuffs.S['walnut'] = lambda: stuffs.grain('#3a1d0e', '#8a5228', 7, 43, .22)
    stuffs.S['ivory'] = glaze('#f3ead8', '#e2d2b2', .22, .5)
    stuffs.S['emerald'] = lambda: stuffs.woven('#0c5a40', 72)
    stuffs.S['ruby'] = lambda: (mix(flat(256, '#8c0f1c'), lin('#b51e2c'), np.clip(.4 + .3 * a, 0, 1)), a * .35 + b * .3, .34, 0)
    stuffs.S['choco'] = glaze('#2a120a', '#46210f', .22, .7)
    stuffs.S['cream'] = lambda: (mix(flat(256, '#f7ead0'), lin('#ecd6ac'), np.clip(.4 + .25 * a + .2 * b, 0, 1)), a * .35 + b * .35, .5, 0)
    stuffs.S['leaf'] = lambda: (mix(flat(256, '#143a20'), lin('#3f7a3a'), np.clip(.4 + .3 * a + .2 * b, 0, 1)), b * .3, .42, 0)
    stuffs.S['paper'] = lambda: (lin('#f1e8d2') * (1 + .03 * a + .03 * b)[..., None], b * .15, .85, 0)
    stuffs.sheet(STUFFS)


if __name__ == '__main__':
    for n in sys.argv[3:] or ('art', 'table', 'floor', 'noir', 'stone', 'glass', 'things'):
        globals()[n]()
