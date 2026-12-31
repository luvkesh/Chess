"""A sheet of stuffs for all the small things that stand about in a room: a square picture cut into 4 x 4 fields,
each one stuff from the list below, soft enough to be laid over anything.
    from stuffs import sheet; sheet(['clay', 'gloss', 'bronze', ...])     leaves <name>-c, -n and -r (roughness, metal)
Fields go from left to right, then down. Each recipe gives colour, height in dots, roughness and metal."""
import numpy as np
from PIL import Image
from surfaces import field, lin, mix, ss, flat, save

M, f32, TAU = 256, np.float32, 6.2831853
y, x = np.mgrid[0:M, 0:M].astype(f32) / M
n1, n2, n3 = field(M, 2, 12, 1.4, 1, 1, 3), field(M, 12, 60, .8, 1, 1, 5), field(M, 50, 128, .3, 1, 1, 7)
GOLD = np.array([.93, .62, .24], f32)
S = {}


def stuff(f):
    S[f.__name__] = f
    return f


def grain(dark, light, k=7, seed=13, rough=.42):
    r = np.sin(TAU * (y * k + .16 * field(M, 1, 4, 1.6, 2.4, 1, seed))) * .5 + field(M, 10, 120, .4, 14, 1, seed + 2) * .28
    return mix(flat(M, dark), lin(light), ss(-.9, .9, r)), r * .7, rough, 0


def woven(col, k=64, fold=.05):
    warp = np.sin(TAU * x * k) * np.sin(TAU * y * k)
    slub = field(M, 6, 90, .6, 9, 1, 11)
    return lin(col) * (1 + fold * slub + .05 * warp + .03 * n1)[..., None], warp * .7 + slub * .5, .88, 0


@stuff
def clay():
    wheel = np.sin(TAU * (y * 30 + .3 * n1)) * .5 + np.sin(TAU * y * 71) * .3
    return lin('#c46a3c') * (1 + .08 * n1 + .05 * n2 + .04 * wheel - .16 * ss(1.4, 2.4, n1 + n2 * .4))[..., None], wheel * .5 + n2 * .35, .62, 0


@stuff
def gloss():          # the black gloss of Attic vases
    w = np.sin(TAU * (y * 30 + .3 * n1)) * .5
    return lin('#15110f') * (1 + .20 * n1 + .10 * n2)[..., None], w * .25 + n2 * .10, .20 + .04 * n1.clip(-1, 1), 0


@stuff
def bronze():
    p = ss(.6, 1.8, n1 + .35 * n2)
    return mix(np.array([.55, .31, .125], f32) * (1 + .10 * n2)[..., None], lin('#4d7a68'), p * .40), n1 * .6 + n2 * .14, .30 + .28 * p + .05 * n2.clip(-1, 1), 1 - .7 * p


@stuff
def gold():
    k = np.exp(-np.abs(field(M, 2, 9, 1.4, 1, 1, 17)) * 26)
    return GOLD * (1 + .05 * n1 - .14 * k)[..., None], n1 * .5 + n2 * .10 + k * .6, .25 + .05 * n2.clip(-1, 1) + .10 * k, 1


@stuff
def silver():
    k = ss(.8, 2.0, n1 + .3 * n2)
    return mix(np.array([.86, .83, .78], f32) * (1 + .04 * n2)[..., None], lin('#4c4640'), k * .5), n1 * .4 + n2 * .1, .24 + .2 * k, 1 - .4 * k


@stuff
def olivewood():
    return grain('#6b3f1e', '#c08a4c', 6, 33)


@stuff
def walnut():
    return grain('#3a1d10', '#7c4a29', 7, 43)


@stuff
def ebony():
    r = field(M, 10, 120, .4, 14, 1, 15)
    return lin('#1d1411') * (1 + .16 * r)[..., None], r * .3, .34, 0


@stuff
def linen():
    return woven('#efe6d2')


@stuff
def red():
    return woven('#9d2f22', 56)


@stuff
def blue():
    return woven('#24508c', 56)


@stuff
def leather():
    c = np.abs(field(M, 20, 70, .5, 1, 1, 51))
    return lin('#7a4424') * (1 + .10 * n1 - .20 * np.exp(-c * 6))[..., None], c * 1.4, .55, 0


@stuff
def ivory():
    r = np.sin(TAU * (x * 9 + .15 * n1)) * .5
    return lin('#f2e4c8') * (1 + .025 * r + .03 * n1)[..., None], n2 * .08, .30, 0


@stuff
def marble():
    v = np.exp(-np.abs(field(M, 1, 7, 1.8, 1, 1.6, 61) + .3 * n1) * 8)
    return mix(flat(M, '#f0e9dc'), lin('#c9bfae'), v * .35) * (1 + .03 * n2)[..., None], n2 * .20 + n3 * .10, .42, 0


@stuff
def porphyry():       # the emperors' stone: deep red, sown with small pale crystals
    c = ss(1.15, 1.75, field(M, 34, 110, .15, 1, 1, 91)) * .8 + ss(1.5, 2.1, field(M, 22, 60, .2, 1, 1, 92)) * .7
    return mix(flat(M, '#54151c') * (1 + .16 * n1 + .10 * n2)[..., None], lin('#cf9c98'), np.clip(c, 0, 1) * .75), n2 * .05, .17, 0


@stuff
def giallo():         # yellow marble from Numidia
    v = np.exp(-np.abs(field(M, 2, 9, 1.6, 1, 1, 93) + .3 * n2) * 7)
    return mix(mix(flat(M, '#d9a54c'), lin('#efd59a'), ss(-.6, 1.4, n1) * .6), lin('#8a4a22'), v * .5) * (1 + .03 * n2)[..., None], n2 * .06, .22, 0


@stuff
def verde():          # green breccia from Thessaly
    a, b = field(M, 4, 26, .7, 1, 1, 94), field(M, 6, 36, .6, 1, 1, 95)
    c = mix(flat(M, '#1c3b2b') * (1 + .25 * n1)[..., None], lin('#5e8465'), ss(.7, 1.0, a) * .8)
    return mix(mix(c, lin('#dfe6d6'), ss(1.55, 1.75, b) * .8), lin('#0c1410'), ss(1.3, 1.6, -a) * .8), n2 * .05, .20, 0


@stuff
def iron():
    k = ss(.6, 1.9, n1 + .4 * n2)
    return mix(np.array([.42, .41, .40], f32) * (1 + .08 * n2)[..., None], lin('#4a3226'), k * .6), n2 * .35 + n3 * .10, .36 + .3 * k, 1 - .6 * k


@stuff
def purple():
    return woven('#5b1f63', 56)


@stuff
def fig():
    s = field(M, 5, 40, .8, 5, 1, 71)
    return mix(flat(M, '#3a1f33'), lin('#7d5a4c'), ss(.3, 1.9, s) * .8) * (1 + .10 * n2)[..., None], s * .5, .48, 0


@stuff
def olive():
    return mix(flat(M, '#4d5a1e'), lin('#8b8a3a'), ss(.0, 1.8, n1) * .6) * (1 + .06 * n2)[..., None], n2 * .15, .24, 0


@stuff
def grape():
    return mix(flat(M, '#2b1230'), lin('#7a6a86'), ss(.2, 1.9, n1 + .5 * n2) * .45), n2 * .10, .36, 0


@stuff
def basket():
    q = np.floor(y * 14)
    v = y * 14 - q
    w, st = np.sin(np.pi * v) ** .6, .5 + .5 * np.sin(TAU * (x * 22 + q * .5 + v * .7))
    return mix(flat(M, '#8a6232'), lin('#d9b06c'), st * w) * (.45 + .55 * w)[..., None], w * 4 + st * w * 1.6, .82, 0


@stuff
def bark():
    r = field(M, 3, 40, .9, 1, 5, 81)
    k = np.exp(-np.abs(r) * 5)
    return mix(flat(M, '#7d6a52'), lin('#2f241a'), k * .85) * (1 + .12 * n2)[..., None], r * 1.6 - k * 5, .92, 0


@stuff
def leaf():
    return lin('#55713a') * (1 + .12 * n1 + .08 * n2)[..., None], n2 * .5, .5, 0


@stuff
def bread():
    return mix(flat(M, '#a5622c'), lin('#d9a55c'), ss(-.8, 1.2, n1)) * (1 + .06 * n2)[..., None], n1 * 1.2 + n2 * .8, .75, 0


@stuff
def rope():
    v = np.sin(TAU * (x * 10 + y * 10))
    return mix(flat(M, '#7a5a34'), lin('#cda668'), v * .5 + .5), v * 3, .85, 0


@stuff
def soot():
    return lin('#1a1512') * (1 + .3 * n1 + .2 * n2)[..., None], n1 * 2 + n2 * 1.2, .9, 0


def cutouts(file, name, out, rough=.62):
    """leaves and flowers drawn on glass: the colour runs on past their edges, and <name>-r tells where they cover;
    <name>.cut says the same to the light baker"""
    a = np.asarray(Image.open(file), f32) / 255
    k = a[..., 3]
    c = np.where(a[..., :3] <= .04045, a[..., :3] / 12.92, ((a[..., :3] + .055) / 1.055) ** 2.4)
    lv = [(c * k[..., None], k)]
    while min(lv[-1][1].shape) > 4:
        lv.append(tuple((z[0::2, 0::2] + z[1::2, 0::2] + z[0::2, 1::2] + z[1::2, 1::2]) / 4 for z in lv[-1]))
    fill = lv[-1][0] / np.maximum(lv[-1][1], 1e-4)[..., None]
    for p, q in lv[-2::-1]:
        fill = fill.repeat(2, 0).repeat(2, 1)
        fill = mix(fill, p / np.maximum(q, 1e-4)[..., None], np.clip(q * 6, 0, 1))
    # threads thinner than a dot must not vanish in the smaller sizes
    save(name, np.clip(fill, 0, 1), None, 1, np.full_like(k, rough), np.clip(k * 1.15, 0, 1), half=0)
    with open(f'{out}/{name}.cut', 'wb') as f:
        f.write(np.array(k.shape[::-1], np.uint32).tobytes() + (k * 255).round().astype(np.uint8).tobytes())


def sheet(names, name='things'):
    N = 4 * M
    C, H, R, G = np.zeros((N, N, 3), f32), np.zeros((N, N), f32), np.full((N, N), .8, f32), np.zeros((N, N), f32)
    dx, dy = np.zeros((N, N), f32), np.zeros((N, N), f32)
    for i, n in enumerate(names):
        s = np.s_[i // 4 * M:(i // 4 + 1) * M, i % 4 * M:(i % 4 + 1) * M]
        c, h, r, g = S[n]()
        C[s], R[s], G[s] = np.clip(c, 0, 1), r, g
        h = np.broadcast_to(h, (M, M))                      # each field stands by itself: slopes are taken inside it
        dx[s], dy[s] = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .45, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .45
    k = 1 / np.sqrt(dx * dx + dy * dy + 1)
    save(name, C, None, 1, R, G, normal=(-dx * k, dy * k), half=1)
