"""Stones that floors, table tops and columns are cut from, and drawings laid out in them.
Each stone is a function (N, u, s) -> an N x N picture that repeats: u dots to a unit of the room, s the seed.
    inlaid('floor.png', 116, {'#5a1a22': porphyry, ...})     a drawing's flat colours, each the stone it stands for"""
import numpy as np
from PIL import Image
from surfaces import field, lin, mix, ss, flat

f32 = np.float32


def shards(N, size, seed, warp=.30):
    """a stone broken and grown together again: which piece each dot belongs to (0 to 1), and how near its edge it is"""
    r = np.random.default_rng(seed)
    n = max(3, int(N / size))
    px, py = (np.arange(n)[None] + r.random((n, n))) * N / n, (np.arange(n)[:, None] + r.random((n, n))) * N / n
    y, x = np.mgrid[0:N, 0:N].astype(f32) + .5
    x, y = x + size * warp * field(N, N / size * .6, N / size * 4, 1.2, 1, 1, seed + 1), y + size * warp * field(N, N / size * .6, N / size * 4, 1.2, 1, 1, seed + 2)
    gi, gj = np.floor(x * n / N).astype(int), np.floor(y * n / N).astype(int)
    d1, d2, who = np.full((N, N), 1e9, f32), np.full((N, N), 1e9, f32), np.zeros((N, N), int)
    for dj in (-1, 0, 1):
        for di in (-1, 0, 1):
            i, j = (gi + di) % n, (gj + dj) % n
            q = np.hypot(x - px[j, i] - np.floor((gi + di) / n) * N, y - py[j, i] - np.floor((gj + dj) / n) * N).astype(f32)
            near = q < d1
            d2, who, d1 = np.where(near, d1, np.minimum(d2, q)), np.where(near, j * n + i, who), np.minimum(d1, q)
    return r.random(n * n).astype(f32)[who], (d2 - d1) / size


# ---- the quarries of Rome ----
def porphyry(N, u, s=0):
    n1, n2 = field(N, 1, 12, 1.4, 1, 1, s + 1), field(N, N / u * 3, N / u * 12, .6, 1, 1, s + 2)
    fine = field(N, min(N / 5, N / u * 14), min(N / 2.2, N / u * 40), .1, 1, 1, s + 3)
    big = field(N, N / u * 7, min(N / 2.2, N / u * 18), .1, 1, 1, s + 4)
    c = flat(N, '#4d1219') * (1 + .10 * n1 + .10 * n2)[..., None]
    c = mix(c, lin('#1e080b'), ss(1.3, 1.9, -fine) * .5)
    return mix(mix(c, lin('#d3a39e'), ss(1.55, 2.0, big) * .72), lin('#c4918c'), ss(1.35, 1.9, fine) * .62)


def giallo(N, u, s=0):
    t, e = shards(N, u * 1.1, s + 1)
    n1, n2 = field(N, 1, 12, 1.5, 1, 1, s + 3), field(N, N / u * 2, N / u * 14, .8, 1, 1, s + 4)
    c = mix(flat(N, '#cf9a3e'), lin('#ecd092'), np.clip(t * .8 + .15 * n1, 0, 1))
    c = mix(c, lin('#a8562a'), ss(.88, .96, t) * .7)
    return mix(c, lin('#6f3517'), ss(.11, .02, e) * (.35 + .35 * ss(-.5, 1.2, n1))) * (1 + .035 * n2)[..., None]


def verde(N, u, s=0):
    t, e = shards(N, u * .42, s + 1)
    q, g = shards(N, u * 1.0, s + 9)
    n2 = field(N, N / u * 3, N / u * 16, .8, 1, 1, s + 4)
    c = mix(flat(N, '#17362a'), lin('#47725a'), t * t)
    c = mix(mix(c, lin('#e3e8da'), ss(.90, .93, t)), lin('#0a1310'), ss(.20, .13, t))
    c = mix(c, lin('#0f241c'), ss(.16, .04, e) * .7)
    return mix(c, lin('#1b3a2b'), ss(.5, .6, q) * .35) * (1 + .06 * n2)[..., None]


def luna(N, u, s=0):
    """white marble from the mountains by the sea: cool, soft grey veins"""
    n1, n2, n3 = field(N, 1, 10, 1.6, 1, 1, s + 1), field(N, N / u * .8, N / u * 8, 1.0, 1, 1, s + 2), field(N, N / u * 8, min(N / 2.2, N / u * 40), .3, 1, 1, s + 3)
    a, b = field(N, 1, N / u * 1.6, 1.5, 1, 1.7, s + 4) + .28 * n2, field(N, 2, N / u * 3, 1.4, 1.5, 1, s + 5) + .3 * n2
    v = np.exp(-np.abs(a) * 9) * ss(-.7, 1.0, n1) + .5 * np.exp(-np.abs(b) * 16) * ss(-.2, 1.4, -n1)
    c = mix(flat(N, '#efece6'), lin('#d9d5d0'), np.clip(.30 + .30 * n1, 0, 1))
    return mix(c, lin('#7d7f88'), np.clip(v, 0, 1) * .42) * (1 + .012 * n2 + .012 * n3)[..., None]


def veined(N, u, s=0):
    """white broken by veins of violet, from Phrygia"""
    t, e = shards(N, u * 2.3, s + 1, .15)
    n1, n2 = field(N, 1, 12, 1.5, 1, 1, s + 3), field(N, N / u * 1.5, N / u * 14, .8, 1, 1, s + 4)
    c = mix(flat(N, '#e9e1da'), lin('#cfc2c2'), np.clip(t * .7 + .2 * n1, 0, 1))
    w = ss(.17, .02, e + .012 * n2) * ss(-1.2, .6, field(N, 1, 14, 1.2, 1, 1, s + 8))
    c = mix(c, lin('#5a3346'), w * .72)
    return mix(c, lin('#8f6a74'), np.exp(-np.abs(field(N, 1, N / u * 1.2, 1.8, 1, 1, s + 7)) * 20) * .30) * (1 + .03 * n2)[..., None]


def black(N, u, s=0):
    v = np.exp(-np.abs(field(N, 1, N / u * .9, 1.9, 1, 1, s + 1)) * 26)
    return mix(flat(N, '#121013'), lin('#8f8678'), v * .45)


def gilt(N, u, s=0):
    n = field(N, N / u * 1.5, N / u * 18, .7, 1, 1, s + 1)
    return np.array([.90, .59, .23], f32) * (1 + .06 * n)[..., None]


# ---- the quarries and gem cutters of Agra ----
def makrana(N, u, s=0):
    """the white marble of the Taj Mahal: milky, faint clouds of grey, here and there a hair of rust"""
    n1, n2, n3 = field(N, 1, 8, 1.7, 1, 1, s + 1), field(N, N / u * .7, N / u * 7, 1.0, 1, 1, s + 2), field(N, N / u * 8, min(N / 2.2, N / u * 40), .3, 1, 1, s + 3)
    a = field(N, 1, N / u * 1.1, 1.6, 1, 2.2, s + 4) + .24 * n2
    v = np.exp(-np.abs(a) * 7) * ss(-.4, 1.4, n1)
    c = mix(flat(N, '#f1eee7'), lin('#dedbd6'), np.clip(.28 + .30 * n1, 0, 1))
    c = mix(c, lin('#8d8f97'), np.clip(v, 0, 1) * .30)
    return mix(c, lin('#c9a988'), np.exp(-np.abs(a - .9) * 16) * ss(.2, 1.6, -n1) * .20) * (1 + .010 * n2 + .014 * n3)[..., None]


def sandstone(N, u, s=0, dark='#8f4230', light='#bd7456'):
    """the red stone of Sikri: even, fine-grained, paler in drifts and flecked with cream"""
    n1, n2, n3 = field(N, 1, 9, 1.6, 1, 2.4, s + 1), field(N, N / u * 1.5, N / u * 12, .9, 1, 1, s + 2), field(N, N / u * 10, min(N / 2.2, N / u * 44), .2, 1, 1, s + 3)
    c = mix(flat(N, dark), lin(light), np.clip(.34 + .26 * n1 + .10 * n2, 0, 1))
    return mix(c, lin('#ddb793'), ss(1.5, 2.3, field(N, N / u * 5, min(N / 2.2, N / u * 20), .2, 1, 1, s + 4)) * .55) * (1 + .05 * n3)[..., None]


def gem(dark, light, spot=None, share=.5, k=4.0, streak=1.0):
    """a precious stone in small pieces: two shades drifting into each other, spots of a third"""
    def f(N, u, s=0):
        n1, n2 = field(N, N / u * .5, N / u * k, 1.2, 1, streak, s + 1), field(N, N / u * k, min(N / 2.2, N / u * k * 6), .6, 1, 1, s + 2)
        c = mix(flat(N, dark), lin(light), np.clip(share + .42 * n1 + .12 * n2, 0, 1))
        return mix(c, lin(spot), ss(1.5, 2.1, n2 + .4 * n1) * .8) if spot else c
    return f


carnelian, agate, jasper = gem('#a33a20', '#cf6238', None, .4), gem('#c27428', '#eab565', '#f4dfb8', .45, 5, 3), gem('#c79a35', '#e6c46a', '#a3701f', .5)
jade, palejade, lapis = gem('#234f36', '#4f8a62', None, .4), gem('#7ea37c', '#b9d2ae', None, .5), gem('#16296f', '#2c4ea6', '#d9b45a', .4, 6)
turquoise, onyx, amethyst, rose = gem('#2d8891', '#74c3c6', '#3a4a3c', .5), gem('#110e0c', '#2a2320', None, .3), gem('#51295f', '#8a5a9c', None, .4), gem('#bd6d76', '#e4aaae', '#f2dcd8', .5)
AGRA = {'#f4f1ea': makrana, '#b5452c': carnelian, '#d98a3a': agate, '#d8b04a': jasper, '#2f6b47': jade, '#86b184': palejade, '#1f3f8a': lapis, '#3fa0a8': turquoise, '#17130f': onyx, '#6b3b78': amethyst, '#cf7f86': rose, '#9a4a33': sandstone, '#c98a62': lambda N, u, s=0: sandstone(N, u, s, '#b87a55', '#dcae86'), '#ffcc33': gilt, '#0f3a2c': gem('#0d3024', '#1d5640')}


def inlaid(file, u, stones, metal='#ffcc33', width=.10):
    """the drawing's flat colours, each the stone it stands for; how much of every dot is gilt; the joints between them"""
    a = np.asarray(Image.open(file).convert('RGB'), f32) / 255
    N = len(a)
    want = {h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], f32) / 255 for h in stones}
    D = np.stack([np.abs(a - c).sum(-1) for c in want.values()], -1)
    W = np.exp(-(D / width) ** 2) + 1e-6 * (D == D.min(-1, keepdims=True))
    W /= W.sum(-1, keepdims=True)
    c = np.zeros((N, N, 3), f32)
    for i, (h, fn) in enumerate(stones.items()):
        if W[..., i].max() < .02:
            continue
        c += W[..., i:i + 1] * (np.clip(fn(N, u, 100 + 20 * i), 0, 1) if fn else flat(N, '#7a1410'))
    first = D.argmin(-1)
    e = np.zeros((N, N), f32)
    for ax in (0, 1):
        k = (np.roll(first, -1, ax) != first).astype(f32)
        e = np.maximum(e, np.maximum(k, np.roll(k, 1, ax)))
    e[[0, -1]] = 0
    e[:, [0, -1]] = 0
    return c, W[..., list(stones).index(metal)], e
