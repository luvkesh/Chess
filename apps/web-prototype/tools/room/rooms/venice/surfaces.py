"""What the palace on the Grand Canal is made of: python3 rooms/venice/surfaces.py OUT ART VEDUTE [names...]
ART holds what pictures.js drew, VEDUTE the views vedute.py took (only for `paintings`). Each function leaves OUT/<name>-c.png
(colour), -n.png (which way the surface faces) and -r.png (roughness, and metal or shade)."""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../..'))
import surfaces as S
import stuffs
from surfaces import field, lin, mix, ss, tiled_blur as blur, flat, albedo, save
from stones import giallo, verde, luna, veined, black, gilt, lapis, inlaid, shards

OUT, ART, VED = sys.argv[1:4]
S.OUT = OUT
f32 = np.float32
GILT = np.array([.91, .60, .235], f32)       # water-gilding over red bole
STUFFS = ['marble', 'rosso', 'gold', 'silver', 'brass', 'iron', 'walnut', 'ebony', 'cream', 'crimson', 'navy', 'teal', 'ivory', 'paper', 'leaf', 'soot']      # as in ../venice.js
PAINTINGS = {'bridge': (0, 0, 1024, 640), 'bank': (1024, 0, 1024, 640), 'lagoon': (0, 640, 614, 384), 'heaven': (614, 640, 820, 384), 'north': (1434, 640, 614, 384)}      # left, top, wide, high; ../venice.js reads them too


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
    """carved and gilt on white stucco; painted panels, cut glass, silks"""
    p, (sunk, proud, cut) = paint('art'), worked('art')
    N = len(p)
    y, x = np.mgrid[0:N, 0:N]
    n1, n2 = field(N, 1, 10, 1.6, 1, 1, 331), field(N, 10, 120, 1.0, 1, 1, 332)
    at = lambda x0, y0, w, h: (x >= x0) & (x < x0 + w) & (y >= y0) & (y < y0 + h)
    paper, coat, glass, cloth = at(0, 1680, 512, 368), at(512, 1776, 384, 272), at(1024, 1552, 384, 496), at(0, 912, 896, 640) & ~at(512, 1392, 384, 384)
    keys = at(0, 1552, 512, 128)
    hi, lo, line = np.maximum(like(p, '#f4d98c', .10), like(p, '#e3b34a', .08)), like(p, '#c98a2a', .06), like(p, '#7a4a12', .035)
    leaf = np.clip(hi + lo, 0, 1) * ~(paper | coat | glass | keys)
    c = p * (1 + .035 * n1 + .03 * n2)[..., None]
    q = blur(proud, 1.4) * .55 + blur(proud, 4.0) * .45                                  # soft backs, sharp edges
    h = q * 7.0 - blur(cut, .8) * 2.0 - blur(sunk, 1.0) * 1.6
    h = np.where(paper | coat, 0, np.where(cloth, blur(leaf, .9) * 1.2, np.where(glass, q * 1.6, h)))
    worn = ss(1.2, 2.4, n2 + .5 * n1) * ss(.0, .9, h - blur(h, 5)) * .55                 # the red bole shows where the gold is rubbed thin
    au = mix(GILT * (1 + .06 * n2 + .05 * n1)[..., None], lin('#8a3a1c'), worn * .6)
    c = mix(c, au, leaf * np.where(lo > hi, .85, 1))
    c = mix(c, GILT * .60, np.where(lo > hi, .45, 0) * leaf)
    low = np.clip((blur(h, 7) - h) * .085, 0, .5)
    c = c * (1 - low)[..., None]
    g = np.where(cloth, leaf * .4, np.clip(leaf * (1 - worn * .7) + line * .5 * ~(paper | coat | keys), 0, 1))
    r = np.where(paper, .85, np.where(coat | cloth, .72 - .30 * leaf, np.where(glass, .10 + .32 * proud, .46 + .05 * n2.clip(-1, 1) - leaf * (.20 - .05 * n2.clip(-1, 1)) + .16 * line)))
    save('art', np.clip(c, 0, 1), h, 1.0, np.clip(r, .06, 1), g, half=1)


def damask():
    """the walls' silk: satin on taffeta, sea green"""
    N = 512
    p = paint('art', (0, 912, 512, 1552), (N, N))
    y, x = np.mgrid[0:N, 0:N]
    n1, n2 = field(N, 1, 6, 1.6, 1, 1, 341), field(N, 20, 200, .8, 1, 9, 342)
    k = ss(.10, .26, blur(p[..., 1], .6))
    twill = np.sin((x + y * 2) * 1.6)
    c = p * (1 + .05 * n1 + .07 * n2 + .05 * twill * k)[..., None]
    save('damask', albedo(c, [.0085, .112, .130]), blur(k, 1.2) * 1.5 + n2 * .35 + twill * .12, .7, .66 - .26 * k + .03 * n2, 1 - .25 * np.clip((blur(k, 5) - k), 0, 1))


def velvet():
    """crimson velvet cut on a satin ground, gold thread in the ribbons"""
    N = 512
    p = paint('art', (512, 912, 896, 1392), (N, N))
    n1, n2 = field(N, 1, 6, 1.6, 1, 1, 351), field(N, 40, 250, .3, 1, 1, 352)
    k, au = ss(.30, .42, blur(p[..., 0], .6)), like(p, '#e3b34a', .16)
    c = p * (1 + .07 * n1 + .08 * n2)[..., None]
    c = mix(c, GILT * .8, au * .8)
    save('velvet', np.clip(c, 0, 1), blur(k, 1.4) * 2.4 + n2 * .5 + au, .8, .82 - .20 * (1 - k) - .30 * au, 1 - .2 * np.clip(blur(k, 6) - k, 0, 1))


def levanto(N, u, s=0):
    """dark red marble of the Riviera, broken and healed with rose and white"""
    n1, n2 = field(N, 1, 10, 1.6, 1, 1, s + 1), field(N, N / u * .8, N / u * 9, 1.0, 1, 1, s + 2)
    a, b = field(N, 1, N / u * 1.3, 1.6, 1, 1.4, s + 3) + .22 * n2, field(N, 2, N / u * 3.4, 1.4, 1.3, 1, s + 4) + .2 * n2
    c = mix(flat(N, '#3a1018'), lin('#5c1c28'), np.clip(.45 + .30 * n1 + .22 * n2, 0, 1))
    c = mix(c, lin('#a8626a'), np.exp(-np.abs(b) * 20) * ss(-.6, 1.0, n1) * .60)
    return mix(c, lin('#e6d3c8'), np.exp(-np.abs(a) * 26) * ss(-.3, 1.2, -n1 + .5 * n2) * .55)


def rosso(N, u, s=0):
    """the red marble of Verona: nodules in every shade of flesh and brick, thin dark seams between them"""
    t, e = shards(N, u * .42, s + 1, .4)
    n1, n2 = field(N, 1, 9, 1.6, 1, 1, s + 3), field(N, N / u * 2, N / u * 20, .8, 1, 1, s + 4)
    c = mix(flat(N, '#a24c3c'), lin('#cf8a74'), np.clip(.15 + .62 * t + .12 * n1 + .08 * n2, 0, 1))
    return mix(c, lin('#6e2a24'), ss(.12, .02, e + .01 * n2) * .45)


def biancone(N, u, s=0):
    c = luna(N, u * 1.4, s)
    return c * np.array([1.0, .955, .875], f32)


STONES = {'#5a1a22': levanto, '#f3ead6': biancone, '#b9a9b4': veined, '#1f4a35': verde, '#d9a441': giallo, '#1f3f78': lapis, '#b5746a': rosso, '#ffcc33': gilt, '#0f0b09': black}


def table():
    """marbles and gilt bronze let into dark red marble, polished like glass: quite level, so it has no picture of slopes"""
    c, gold, e = inlaid(f'{ART}/table.png', 160, STONES)
    N = len(c)
    n1 = field(N, 1, 9, 1.6, 1, 1, 311)
    j = blur(e, .6)
    c = c * (1 - .42 * np.clip(j, 0, 1))[..., None]
    save('table', np.clip(c, 0, 1), None, 1, np.clip(.12 + .012 * n1 + .15 * gold + .12 * j, .06, 1), gold)


def floor():
    """red and white marble, walked on for two hundred years and waxed for tonight"""
    c, gold, e = inlaid(f'{ART}/floor.png', 113, STONES)
    N = len(c)
    n1, n2 = field(N, 1, 9, 1.6, 1, 1, 301), field(N, 8, 90, 1.0, 1, 1, 302)
    j = blur(e, .8)
    c = c * (1 - .5 * np.clip(j, 0, 1))[..., None] * (1 + .03 * n2)[..., None]
    c = mix(c, lin('#8a6a50'), ss(.4, 2.4, n1 + .4 * n2) * .12)
    save('floor', np.clip(c, 0, 1), -j * .8, .6, np.clip(.17 + .035 * n1.clip(-1.4, 1.4) + .03 * n2 + .2 * j, .08, 1), 1 - .3 * j, half=1)


def stone():
    """white stone from Istria, cut two hundred years ago: its faces washed clean, grey in what lies sheltered"""
    N = 512
    n1, n2, n3 = field(N, 1, 7, 1.7, 1, 1, 361), field(N, 8, 70, 1.0, 1, 1, 362), field(N, 90, 250, .2, 1, 1, 363)
    v = np.exp(-np.abs(field(N, 1, 5, 1.8, 1, 2.0, 364) + .25 * n2) * 8)
    c = mix(mix(flat(N, '#e6ddcb'), lin('#c4b69f'), v * .40), lin('#a89c88'), ss(.5, 2.2, n1 + .4 * n2) * .35) * (1 + .035 * n3)[..., None]
    save('stone', np.clip(c, 0, 1), n2 * .30 + n3 * .25, .8, .48 + .06 * n2.clip(-1, 1), 1 + 0 * n1, half=1)


def ripple():
    """the canal at dusk: a slow swell, small crossed waves on it"""
    N = 256
    h = field(N, 1, 5, .8, 1, 2.2, 391) * 1.6 + field(N, 4, 18, 1.0, 1, 1.6, 392) * .9 + field(N, 16, 70, 1.1, 1, 1, 393) * .35
    save('ripple', None, h, 1.0)


# ---- the paintings ------------------------------------------------------------------------------------------------------------
def film(a, gain):
    a = a * gain
    return np.clip((a * (2.51 * a + .03)) / (a * (2.43 * a + .59) + .14), 0, 1)


def brushed(a, r):
    """each dot takes the mean of that quarter round it that is calmest: flat strokes with firm edges, as a loaded brush leaves"""
    H, W, _ = a.shape
    p = np.pad(a, ((r + 1, r + 1), (r + 1, r + 1), (0, 0)), 'reflect').astype(np.float64)
    q = np.concatenate([p, p ** 2], 2)
    I = np.pad(q.cumsum(0).cumsum(1), ((1, 0), (1, 0), (0, 0)))
    best, out = np.full((H, W), 1e9), np.zeros_like(a)
    n = r + 1
    for dy in (0, r):
        for dx in (0, r):
            y0, x0 = 1 + dy, 1 + dx
            s = (I[y0 + n:y0 + n + H, x0 + n:x0 + n + W] - I[y0:y0 + H, x0 + n:x0 + n + W] - I[y0 + n:y0 + n + H, x0:x0 + W] + I[y0:y0 + H, x0:x0 + W]) / n ** 2
            v = (s[..., 3:] - s[..., :3] ** 2).sum(-1)
            k = v < best
            best = np.where(k, v, best)
            out[k] = s[..., :3][k]
    return out.astype(f32)


def paintings():
    """what Canaletto and Tiepolo left on these walls"""
    A = np.zeros((1024, 2048, 3), f32)
    r = np.random.default_rng(1740)
    for n, (x0, y0, w, h) in PAINTINGS.items():
        if n in ('heaven', 'north'):
            s = np.load(f'{VED}/../vday/sky.npy').astype(f32)                       # clouds from below, with doves
            up = np.radians(64)
            Y, X = np.mgrid[0:h, 0:w].astype(f32)
            X, Y = (X + .5 - w / 2) / (w / 2) * np.tan(up / 2) * 1.35, (Y + .5 - h / 2) / (h / 2) * np.tan(up / 2) * 1.35 * h / w
            off = .55 if n == 'heaven' else -.75
            d = np.stack([X * np.cos(off) - np.sin(off), np.full_like(X, .62 if n == 'heaven' else .50), Y], -1)
            d /= np.linalg.norm(d, axis=-1, keepdims=True)
            v, u = np.arccos(d[..., 1]) / np.pi * len(s), (np.arctan2(d[..., 0], -d[..., 2]) / 6.2831853 + .5) * s.shape[1]
            i, j = np.clip(v, 0, len(s) - 2).astype(int), u.astype(int) % s.shape[1]
            fv, fu = (np.clip(v, 0, len(s) - 2) - i)[..., None], (u - np.floor(u))[..., None]
            j1 = (j + 1) % s.shape[1]
            a = (s[i, j] * (1 - fu) + s[i, j1] * fu) * (1 - fv) + (s[i + 1, j] * (1 - fu) + s[i + 1, j1] * fu) * fv
            a = film(a, .19)
            lum = a.mean(-1)
            a = mix(a * np.array([1.0, 1.0, 1.04], f32), np.array([1.0, .74, .56], f32) * lum[..., None] * 1.25, ss(.30, .62, a[..., 0]) * .75)      # clouds in the light of a rosy morning
            im = Image.fromarray((S.srgb(np.clip(a, 0, 1)) * 255).astype(np.uint8)).resize((w * 2, h * 2), Image.LANCZOS)
            g = ImageDraw.Draw(im)
            for _ in range(9):                                                           # doves
                cx, cy, k, t = r.uniform(.12, .88) * w * 2, r.uniform(.15, .85) * h * 2, r.uniform(16, 38), r.uniform(-.6, .6)
                P = lambda q: [(cx + k * (px * np.cos(t) - py * np.sin(t)), cy + k * (px * np.sin(t) + py * np.cos(t))) for px, py in q]
                f = r.uniform(.4, 1.0)
                g.polygon(P([(-.1, 0), (-.7, -1.2 * f), (-1.5, -1.5 * f), (-.9, -.5 * f), (.2, .25)]), fill=(214, 204, 196))
                g.polygon(P([(.9, .05), (.5, -.16), (-.3, -.12), (-1.0, .15), (-1.5, .10), (-1.4, .34), (-.6, .3), (.3, .22)]), fill=(248, 242, 232))
                g.polygon(P([(.25, 0), (.0, -1.3 * f), (-.5, -1.9 * f), (-.35, -.8 * f), (-.35, .15)]), fill=(255, 250, 240))
            a = lin_of(np.asarray(im.resize((w, h), Image.LANCZOS), f32) / 255)
        else:
            a = film(np.load(f'{VED}/{n}.npz')['a'].astype(f32), .245)
            a = np.clip(a + (a - a.mean(-1, keepdims=True)) * .22, 0, 1)
            a = np.asarray(Image.fromarray((S.srgb(a) * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS), f32) / 255
            a = lin_of(a)
        a = mix(brushed(a, 3), brushed(a, 1), .45)
        n1, n2 = field(1024, 1, 6, 1.6, 1, 1, 371)[:h, :w], field(1024, 60, 400, .4, 1, 1, 372)[:h, :w]
        y, x = np.mgrid[0:h, 0:w]
        weave = np.sin(x * 2.2) * np.sin(y * 2.2)
        edge = np.minimum(np.minimum(x, w - 1 - x) / w, np.minimum(y, h - 1 - y) / h)
        a = a * np.array([1.03, .95, .78], f32) * (1 + .03 * n1 + .05 * n2 + .025 * weave)[..., None] * (.62 + .38 * ss(0, .13, edge))[..., None]      # old varnish
        A[y0:y0 + h, x0:x0 + w] = np.clip(a, 0, 1)
    save('canvas', A)


def lin_of(a):
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(f32)


def things():
    a, b = stuffs.n1, stuffs.n2
    metal = lambda c, h, rough: lambda: (np.array(c, f32) * (1 + .045 * a + .02 * b)[..., None], a * h, rough + .03 * b.clip(-1, 1), 1)
    glaze = lambda c, d, r=.12, k=.35: lambda: (mix(flat(256, c), lin(d), ss(-1.2, 1.8, a) * k) * (1 + .02 * b)[..., None], a * .05, r, 0)
    stuffs.S['marble'] = lambda: (mix(flat(256, '#e8e0d2'), lin('#b9aa98'), np.exp(-np.abs(field(256, 1, 6, 1.8, 1, 1.6, 61) + .3 * a) * 7) * .35), b * .15, .32, 0)
    stuffs.S['rosso'] = lambda: (levanto(256, 90, 77), a * .04, .14, 0)
    stuffs.S['gold'] = metal(GILT, .20, .26)
    stuffs.S['silver'] = metal([.90, .87, .82], .12, .20)
    stuffs.S['brass'] = metal([.80, .55, .24], .16, .28)
    stuffs.S['iron'] = metal([.30, .30, .31], .20, .40)
    stuffs.S['walnut'] = lambda: stuffs.grain('#2c170c', '#5e3820', 7, 43, .28)
    stuffs.S['ebony'] = glaze('#0c0a0b', '#1a1618', .10, .6)
    stuffs.S['cream'] = glaze('#efe4cc', '#d9c8a4', .34, .5)
    stuffs.S['crimson'] = lambda: stuffs.woven('#8e1420', 56)
    stuffs.S['navy'] = lambda: stuffs.woven('#15234e', 56)
    stuffs.S['teal'] = lambda: stuffs.woven('#0f5a60', 56)
    stuffs.S['ivory'] = glaze('#f0e6d4', '#dccbb0', .26, .5)
    stuffs.S['paper'] = lambda: (lin('#ecdcb8') * (1 + .03 * a + .03 * b)[..., None], b * .15, .85, 0)
    stuffs.sheet(STUFFS)


if __name__ == '__main__':
    for n in sys.argv[4:] or ('art', 'damask', 'velvet', 'table', 'floor', 'stone', 'ripple', 'paintings', 'things'):
        globals()[n]()
