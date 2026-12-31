"""What the Tokyo Sky Garden is made of: python3 rooms/tokyo/surfaces.py OUT ART [names...]
ART holds what pictures.js drew. Each function leaves OUT/<name>-c.png (colour), -n.png (which way the surface
faces) and -r.png (roughness, and metal, shade or a cut-out)."""
import os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../..'))
import surfaces as S
import stuffs
from surfaces import field, lin, mix, ss, tiled_blur as blur, flat, save

OUT, ART = sys.argv[1:3]
S.OUT = OUT
f32 = np.float32
GILT = np.array([.93, .62, .25], f32)
STUFFS = ['granite', 'moss', 'bark', 'culm', 'cedar', 'verm', 'black', 'gold', 'paper', 'shell', 'steel', 'glaze', 'straw', 'indigo', 'copper', 'sweet']      # as in ../tokyo.js and parts.py


def paint(name):
    a = np.asarray(Image.open(f'{ART}/{name}.png').convert('RGB'), f32) / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(f32)


def worked(name):
    m = np.asarray(Image.open(f'{ART}/{name}-m.png').convert('RGB'), f32) / 255
    return m[..., 0], m[..., 1], m[..., 2]


def like(c, h, tol=.03):
    return ss(tol * 1.6, tol * .6, np.abs(c - lin(h)).max(-1))


def planed(N, seed, dark, light, along=16):
    """softwood under a sharp plane, its grain along x: colour and height"""
    g, f, h = field(N, 2, 14, 1.3, along, 1, seed), field(N, 14, 90, .9, along * 1.6, 1, seed + 1), field(N, 120, 500, .3, along * 2, 1, seed + 2)
    ring = np.sin((np.arange(N, dtype=f32)[:, None] / N * 46 + 1.5 * g) * 2 * np.pi / 2) * .5 + .5
    c = mix(flat(N, dark), lin(light), np.clip(.46 + .13 * g + .22 * (ring - .5) + .09 * f + .05 * h, 0, 1))
    return c, f * .5 + h * .5 + ring * .7


def wood():
    """cedar boards, planed and oiled: they run down the picture, four abreast"""
    N, W = 1024, 256
    x = np.mgrid[0:N, 0:N][1].astype(f32)
    r = np.random.default_rng(12)
    A, B = planed(N, 11, '#4a2e1d', '#9c6d46'), planed(N, 21, '#55361f', '#a97a50')
    C, H = np.zeros((N, N, 3), f32), np.zeros((N, N), f32)
    for i in range(4):
        s, d, e = np.s_[i * W:(i + 1) * W], int(r.integers(0, N)), int(r.integers(0, N))
        a, b = A if i % 2 else B
        C[:, s], H[:, s] = np.roll(np.roll(a, d, 1), e, 0)[:W].transpose(1, 0, 2) * r.uniform(.84, 1.16), np.roll(np.roll(b, d, 1), e, 0)[:W].T
    e = np.minimum(np.mod(x, W), W - np.mod(x, W))
    seam = ss(5.5, 2.5, e)
    C = C * (1 - .90 * seam)[..., None] * (1 - .08 * ss(-.5, 1.6, field(N, 1, 5, 1.5, 1, 1, 14)))[..., None]
    H = H - 10 * ss(8, 2, e)
    save('wood', np.clip(C, 0, 1), H, .6, np.clip(.46 + .05 * field(N, 8, 60, 1, 1, 1, 15) + .3 * seam, 0, 1), np.clip(1 - .7 * seam, 0, 1), half=1)


def art():
    p, (sunk, proud, cut) = paint('art'), worked('art')
    N = len(p)
    y, x = np.mgrid[0:N, 0:N]
    n1, n2, n3 = field(N, 1, 10, 1.6, 1, 1, 531), field(N, 10, 120, 1.0, 1, 1, 532), field(N, 80, 600, .5, 1, 1, 533)
    at = lambda x0, y0, w, h: (x >= x0) & (x < x0 + w) & (y >= y0) & (y < y0 + h)
    cloth = at(0, 352, 2048, 128) | at(1032, 1600, 512, 300)
    screen = at(0, 1600, 1024, 440)
    gold = np.clip(like(p, '#d9a441', .05) + (screen & (p[..., 0] > .42) & (p[..., 2] < .16) & (p[..., 0] > p[..., 1] * 1.25)), 0, 1)
    black = like(p, '#0d0a0c', .006)
    timber = np.maximum(like(p, '#5a3a24', .012), like(p, '#2e1c12', .008))
    g = planed(N, 541, '#3a2417', '#7a5236')[0]
    h = blur(proud, 1.5) * 5.0 - blur(cut, 1.0) * 2.0 - blur(sunk, 1.5) * 4.5 + timber * n2 * .4
    c = p * (1 + .02 * n1 + .02 * n2 + .015 * n3)[..., None]
    c = mix(c, g * np.where(like(p, '#2e1c12', .008) > .5, .55, 1.0)[..., None], timber)
    c = mix(c, GILT * (p.mean(-1) / lin('#d9a441').mean()).clip(.55, 1.2)[..., None] * (1 + .05 * n2)[..., None], gold)
    warp = np.sin(np.pi * x / 2.0) * np.where(y // 2 % 2 == 0, 1, -1)
    c = np.where(cloth[..., None], p * (1 + .10 * n1 + .08 * n3 + .10 * warp)[..., None], c)
    h = np.where(cloth, warp * .7, h)
    r = .62 + .03 * n2 - .34 * gold - .50 * black - .22 * like(p, '#c5341d', .04) - .10 * timber
    save('art', np.clip(c, 0, 1), h, 1.0, np.clip(np.where(cloth, .92, r), .08, 1), np.clip(gold * (1 - .3 * ss(1.2, 2.4, n2)), 0, 1), half=1)


def table():
    """black lacquer, forty coats, rubbed with charcoal and polished by hand; gold dust, mother of pearl"""
    p, (sunk, proud, cut) = paint('table'), worked('table')
    N = len(p)
    n1, n2, n3 = field(N, 1, 8, 1.6, 1, 1, 631), field(N, 8, 90, 1.0, 1, 1, 632), field(N, 60, 500, .5, 1, 1, 633)
    gold = np.maximum(like(p, '#d9a441', .09), like(p, '#a87424', .06))
    pearl = like(p, '#cfe4e2', .16)
    hue = field(N, 6, 40, 1.0, 1, 1, 634) * .8 + field(N, 30, 160, .8, 1.5, 1, 635) * .5
    wave = lambda k: .5 + .5 * np.sin(hue * 2.4 + k)
    shell = np.stack([.72 + .24 * wave(0), .70 + .22 * wave(2.0), .74 + .24 * wave(4.1)], -1) * (.92 + .06 * n3)[..., None]
    c = np.broadcast_to(lin('#0b080a') * 1.0, p.shape) * (1 + .10 * n1)[..., None]
    c = mix(c, GILT * (1 + .07 * n2 + .05 * n3)[..., None], gold)
    c = mix(c, shell.astype(f32), pearl)
    h = blur(proud, 1.6) * 2.6 + n1 * .05
    save('table', np.clip(c, 0, 1), h, 1.0, np.clip(.085 + .012 * n1 + .20 * gold + .10 * pearl + .02 * n3 * gold, .05, 1), np.clip(gold + .35 * pearl, 0, 1), half=1)


def moss():
    N = 512
    n1, n2, n3 = field(N, 1, 7, 1.5, 1, 1, 71), field(N, 7, 50, 1.0, 1, 1, 72), field(N, 50, 256, .5, 1, 1, 73)
    c = mix(flat(N, '#2c3f17'), lin('#7f9a3c'), np.clip(.40 + .16 * n1 + .14 * n2 + .12 * n3, 0, 1))
    c = mix(c, lin('#5a4a30'), ss(1.5, 2.4, n1 + .4 * n2) * .6)
    petal = ss(2.75, 2.95, field(N, 60, 120, .2, 1, 1, 74))                              # petals that have fallen on it
    c = mix(c, lin('#f4cdd8'), petal)
    save('moss', np.clip(c, 0, 1), n1 * 2.0 + n2 * 2.2 + n3 * 1.3, 1.0, np.full((N, N), .92, f32), np.clip(1 - .25 * ss(.2, -1.6, n2 + n3), 0, 1), half=1)


def gravel():
    """white gravel, raked: twelve furrows to a tile, along x"""
    N = 1024
    y = np.mgrid[0:N, 0:N][0].astype(f32) / N
    n1, n2, n3, n4 = field(N, 2, 12, 1.4, 1, 1, 81), field(N, 40, 110, .2, 1, 1, 82), field(N, 110, 260, .2, 1, 1, 83), field(N, 250, 500, .1, 1, 1, 84)
    rake = np.sin((y * 12 + .03 * n1) * 2 * np.pi)
    grain = np.maximum(n2, n3 * .9)
    c = mix(flat(N, '#9d968e'), lin('#e9e4da'), np.clip(.55 + .24 * n3 + .16 * n4 + .10 * n2, 0, 1)) * (1 + .10 * rake)[..., None]
    c = mix(c, lin('#5c5650'), ss(-1.0, -2.0, grain)[..., None][..., 0] * .7)
    petal = ss(3.05, 3.2, field(N, 70, 130, .2, 1, 1, 85))
    c = mix(c, lin('#f3c6d2'), petal)
    save('gravel', np.clip(c, 0, 1), rake * 6.5 + grain * 1.7 + n4 * .4, 1.0, np.full((N, N), .88, f32), np.clip(.84 + .16 * ss(-.8, .6, rake), 0, 1), half=1)


def roof():
    """grey tiles in the old way: eight flat columns and eight round ones to a tile, ten rows high"""
    N = 512
    y, x = np.mgrid[0:N, 0:N].astype(f32) / N
    u, v = np.mod(x * 8, 1), np.mod(y * 10, 1)
    n1, n2 = field(N, 2, 14, 1.4, 1, 1, 91), field(N, 14, 120, .9, 1, 1, 92)
    r = np.random.default_rng(4).uniform(-1, 1, (10, 8))[(y * 10).astype(int) % 10, (x * 8).astype(int) % 8]
    rib = np.abs(u - .5) < .20
    h = np.where(rib, np.sqrt(np.clip(1 - ((u - .5) / .20) ** 2, 0, 1)) * 11, 3.5 * (np.abs(u - np.round(u)) / .3) ** 2) + v * 4.5
    c = flat(N, '#4b5360') * (1 + .16 * r + .10 * n1 + .06 * n2)[..., None]
    c *= (1 - .55 * ss(.90, 1.0, v) - .35 * ss(.10, .0, np.abs(np.abs(u - .5) - .21)))[..., None]
    save('roof', np.clip(c, 0, 1), h, 1.0, np.clip(.36 + .05 * n2 + .05 * r, 0, 1), np.clip(1 - .5 * ss(.90, 1.0, v), 0, 1), half=1)


def ripple():
    """a pond that a breath of evening air touches"""
    N = 256
    h = field(N, 1, 5, .8, 1, 1.6, 391) * 1.1 + field(N, 4, 18, 1.0, 1, 1.3, 392) * .8 + field(N, 16, 70, 1.1, 1, 1, 393) * .35
    save('ripple', None, h, 1.0)


def leaf():
    stuffs.cutouts(f'{ART}/leaf.png', 'leaf', OUT, .74)


def things():
    n1, n2, n3, x, y, Q, T = stuffs.n1, stuffs.n2, stuffs.n3, stuffs.x, stuffs.y, stuffs.M, stuffs.S
    dull = lambda c, d, r=.7, k=.5: lambda: (mix(flat(Q, c), lin(d), ss(-1.2, 1.6, n1) * k) * (1 + .04 * n2 + .03 * n3)[..., None], n1 * .4 + n2 * .3 + n3 * .3, r, 0)

    coat = lambda c, d, r: lambda: (mix(flat(Q, c), lin(d), ss(-1.2, 1.6, n1) * .5) * (1 + .010 * n2)[..., None], n1 * .16 + n2 * .04, r, 0)

    def granite():
        c = mix(flat(Q, '#7f8086'), lin('#b4b2ae'), ss(-1.0, 1.6, n1 * .7 + n2 * .5)) * (1 + .05 * n3)[..., None]
        c = mix(c, lin('#4a4a50'), ss(1.3, 2.2, n3) * .45)
        c = mix(c, lin('#d2d3c4'), ss(1.15, 1.55, n1 * .5 + n2 * .75) * .5)          # rings of lichen
        return mix(c, lin('#5d6a3e'), ss(1.1, 2.1, -n1 + .35 * n2) * .5), n1 * .7 + n2 * .9 + n3 * .6, .80, 0

    def moss():
        return mix(flat(Q, '#2b3d16'), lin('#86a043'), np.clip(.42 + .18 * n2 + .20 * n3, 0, 1)), n2 * 1.6 + n3 * 1.6, .95, 0

    def bark():             # a cherry's: dark, with a shine, ringed by pale lips
        lip = ss(.80, .95, np.sin((y * 9 + .10 * n1) * 6.2832)) * ss(-.2, .7, np.sin((x * 3 + .3 * n1) * 6.2832 + np.floor(y * 9) * 2.1))
        c = mix(flat(Q, '#2c1d1a'), lin('#5b4038'), np.clip(.4 + .22 * n1 + .15 * n2, 0, 1))
        return mix(c, lin('#a07c66'), lip * .8), lip * 2.2 + n2 * 1.1, .62, 0

    def culm():
        f = np.sin((x * 40 + .2 * n1) * 6.2832) * .5 + .5
        return mix(flat(Q, '#58712a'), lin('#a9b455'), np.clip(.42 + .14 * f + .16 * n1, 0, 1)), f * .5, .38, 0

    def straw():
        a = np.sin((x * 18) * 6.2832) * np.where((y * 18).astype(int) % 2, 1, -1)
        return mix(flat(Q, '#8f6f35'), lin('#dcc27e'), np.clip(.5 + .28 * a + .10 * n3, 0, 1)), a * 1.4, .8, 0

    def glaze():
        crack = 1 - ss(.0, .055, np.abs(n1 + .30 * n2))                                 # the fine net in the glaze, rings of cobalt
        ring = sum(ss(w, w * .5, np.abs(y - at)) for at, w in ((.14, .030), (.205, .010), (.86, .018)))
        return mix(mix(flat(Q, '#edf3f0'), lin('#a9bccb'), crack * .45), lin('#27488f'), np.clip(ring, 0, 1) * .9) * (1 + .012 * n1)[..., None], n1 * .08, .09, 0

    def copper():
        return mix(flat(Q, '#4d7f70'), lin('#8a5a3a'), ss(.2, 1.6, n1 + .3 * n2)), n1 * .5 + n3 * .3, .55, .3
    T.update({'granite': granite, 'moss': moss, 'bark': bark, 'culm': culm, 'cedar': lambda: stuffs.grain('#3b2517', '#80573a', 7, 21, .48), 'verm': coat('#c5341a', '#d4452a', .22), 'black': coat('#0b090b', '#141013', .10), 'paper': dull('#f3e7cf', '#e2d0ac', .85), 'shell': coat('#f7f6f2', '#ebebea', .14),
              'steel': lambda: (flat(Q, '#8d9096') * (1 + .05 * n1 + .04 * n3)[..., None], n3 * .15, .32, 1), 'glaze': glaze, 'straw': straw, 'indigo': lambda: stuffs.woven('#22345f'), 'copper': copper, 'sweet': dull('#f0b3c2', '#f8d3da', .55)})
    stuffs.sheet(STUFFS)


if __name__ == '__main__':
    for n in sys.argv[3:] or ('wood', 'art', 'table', 'moss', 'gravel', 'roof', 'ripple', 'leaf', 'things'):
        a = globals()[n]()
        del a
        c = f'{OUT}/{n}-c.png'
        if os.path.exists(c):
            a = np.asarray(Image.open(c).convert('RGB'), f32) / 255
            print(n, 'gives back', np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).mean((0, 1)).round(3))
