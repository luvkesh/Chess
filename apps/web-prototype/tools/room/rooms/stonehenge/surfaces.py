"""What Stonehenge is made of: python3 rooms/stonehenge/surfaces.py OUT ART [names...]
ART holds what pictures.js drew. Each function leaves OUT/<name>-c.png (colour), -n.png (which way the surface
faces) and -r.png (roughness, and shade, metal or a cut-out)."""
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
STUFFS = ['oak', 'bark', 'cut', 'rope', 'hide', 'fur', 'flint', 'antler', 'clay', 'chalk', 'berry', 'hazel', 'apple', 'soot', 'wool', 'straw']      # as in ../stonehenge.js


def paint(name):
    a = np.asarray(Image.open(f'{ART}/{name}.png').convert('RGB'), f32) / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(f32)


def worked(name):
    m = np.asarray(Image.open(f'{ART}/{name}-m.png').convert('RGB'), f32) / 255
    return m[..., 0], m[..., 1], m[..., 2]


def rock(H, W, seed, k=1.0):
    """sarsen: a sandstone hard as glass, pale grey with a little rose and rust in it, pecked all over with stone balls.
    Colour, height in dots, how deep a spot lies; all repeat. k: how many dots a unit, against 93"""
    a = H / W
    F = lambda lo, hi, b, s, ax=1, ay=1: field(H, max(1, lo / k), hi / k, b, a * ax, ay, seed + s, W)
    big, mid, fine, grit = F(1, 5, 1.7, 1), F(4, 30, 1.2, 2), F(24, 150, .7, 3), F(150, min(H, W) // 2 * k, .1, 4)
    peck = F(26, 70, .3, 5, 1, .55)                                                                  # rows of blows, lying across
    hollow = ss(1.2, 2.6, F(4, 16, 1.0, 6) + .25 * fine)
    pit = ss(1.6, 2.5, F(30, 110, .4, 7))
    crack = np.exp(-np.abs(F(2, 14, 1.5, 8) + .12 * fine) * 26) * ss(.2, 1.4, F(1, 4, 1.5, 9))
    h = big * 4.2 + mid * 2.6 + peck * .50 + fine * .55 + grit * .28 - hollow * 6.5 - pit * 3.0 - crack * 3.6
    deep = np.clip((blur(h, 9 / k) - h) * .16, -1, 1)
    c = mix(flat(H, '#9d968a', W), lin('#c3b9a8'), ss(-1.3, 1.5, big + .5 * mid))
    c = mix(c, lin('#b59a80'), ss(.3, 2.0, F(1, 6, 1.6, 10)) * .45)                                    # rust from the ground
    c = mix(c, lin('#877f73'), ss(.4, 2.0, mid) * .45)
    c = c * (1 + .05 * grit + .06 * fine)[..., None] * (1 - .42 * np.clip(deep, 0, 1) - .26 * pit - .40 * crack)[..., None]
    return c, h, deep, (big, mid, fine, grit)


def lichen(c, h, H, W, seed, much=1.0, k=1.0):
    """what grows on it: grey-green maps with a paler rim, white crusts, orange suns, dark algae where water runs"""
    a = H / W
    F = lambda lo, hi, b, s: field(H, max(1, lo / k), hi / k, b, a, 1, seed + s, W)
    rag = F(20, 140, .8, 1) * .16
    m = F(3, 15, 1.0, 2) + rag
    maps, rim = ss(1.02, 1.12, m) * much, np.exp(-((m - 1.16) / .09) ** 2) * much
    c = mix(c, lin('#8f9a7c') * (1 + .10 * F(30, 150, .5, 3))[..., None], maps * .72)
    c = mix(c, lin('#cdd2ba'), rim * .60)
    w = F(9, 34, .8, 4) + rag
    white = ss(1.75, 1.95, w) * much
    c = mix(c, lin('#d6d3c4') * (1 + .08 * F(40, 160, .4, 5))[..., None], white * .75)
    o = F(8, 40, .8, 6) + rag * 1.4
    orange = ss(2.30, 2.50, o) * much
    c = mix(c, lin('#c98a2c') * (1 + .16 * F(40, 160, .4, 7))[..., None], orange * .85)
    dark = ss(.9, 2.3, F(2, 12, 1.3, 8) + rag) * .5 * much
    c = mix(c, lin('#57544a'), dark * .55)
    crust = np.clip(maps * .5 + white + orange, 0, 1)
    return c, h + crust * (1.0 + .7 * F(40, 160, .4, 9)), crust


def sarsen():
    """a standing stone: eleven units to a picture"""
    N = 1024
    c, h, deep, _ = rock(N, N, 100)
    c, h, crust = lichen(c, h, N, N, 140)
    save('sarsen', albedo(c, [.375, .345, .285]), h, .62, .80 - .10 * crust, 1 - .45 * np.clip(deep, 0, 1), half=1)


def table():
    """the altar stone: ground smooth where the board stands, its signs picked out with a point and rubbed with ochre"""
    p, (sunk, proud, _) = paint('table'), worked('table')
    H, W = sunk.shape
    c, h, deep, (big, mid, fine, grit) = rock(H, W, 200, .96)
    c2, _, crust = lichen(c, h, H, W, 240, .55, .96)
    y, x = np.mgrid[0:H, 0:W].astype(f32)
    e = np.maximum(np.abs(x / W * 2 - 1), np.abs(y / H * 2 - 1)) + .02 * mid
    worn = 1 - ss(.70, .98, e)                                                                       # hands and knees have polished its middle
    c = mix(c2, c, worn)
    s = np.clip(blur(sunk, 1.6), 0, 1)
    ragged = np.clip(s * (1.15 + .30 * fine), 0, 1)
    ochre = np.where(sunk[..., None] > .2, p, lin('#8c3a22'))
    c = mix(c * 1.04, ochre * .60 + lin('#6a4a34') * .28, ragged * (.72 + .12 * mid.clip(-1, 1)))
    lip = np.clip(blur(sunk, 5) - s, 0, 1)
    c = c * (1 + .20 * lip)[..., None]
    h = h * (.30 + .5 * (1 - worn)) - s * 7.0 + lip * 1.2
    save('table', albedo(c, [.40, .345, .275]), h, .62, .66 - .16 * worn + .10 * s + .03 * fine.clip(-1, 1), 1 - .45 * s - .18 * np.clip(deep, 0, 1))


def art():
    """its rim, and the pots"""
    p, (sunk, proud, _) = paint('art'), worked('art')
    H, W = sunk.shape
    c, h, deep, (big, mid, fine, grit) = rock(H, W, 300, 1.0)
    c, h, crust = lichen(c, h, H, W, 340, .5)
    y = np.mgrid[0:H, 0:W][0]
    pot = (y >= 768) & (y < 1024)
    clay = lin('#a5633c') * (1 + .10 * big + .06 * fine + .05 * grit)[..., None] * (1 - .35 * ss(.6, 2.0, big + mid * .5))[..., None]
    c = np.where(pot[..., None], clay, c)
    s = np.clip(blur(sunk, 1.4), 0, 1)
    ink = np.where(sunk[..., None] > .2, p, c * .5)
    c = mix(c, ink * .72 + c * .10, np.clip(s * (1.1 + .3 * fine), 0, 1) * .78)
    h = np.where(pot, mid * .8 + grit * .3, h * .7) - s * 7.5
    save('art', albedo(np.clip(c, 0, 1), [.34, .275, .205]), h, .7, .74 + .08 * s, 1 - .5 * s)


def grass():
    """a chalk down in June, from above: short turf in tufts, dry stalks, clover. Fourteen units"""
    N = 1024
    r = np.random.default_rng(7)
    n1, n2, n3 = field(N, 2, 9, 1.4, 1, 1, 1), field(N, 9, 40, 1.0, 1, 1, 2), field(N, 60, 400, .2, 1, 1, 3)
    # blades lying every way: streaks of noise in eight directions, each where its own patch is
    lay, best = np.zeros((N, N), f32), np.full((N, N), -9., f32)
    y, x = np.mgrid[0:N, 0:N].astype(f32) / N * 6.2831853
    for i in range(8):
        a = np.pi * i / 8
        u, v = round(np.cos(a) * 7), round(np.sin(a) * 7)                                            # whole numbers, so that it repeats
        f = np.fft.rfft2(r.standard_normal((N, N)).astype(f32))
        ky, kx = np.fft.fftfreq(N)[:, None] * N, np.fft.rfftfreq(N)[None] * N
        l = max(np.hypot(u, v), 1)
        al, ac = (kx * u + ky * v) / l, (kx * -v + ky * u) / l
        q = np.fft.irfft2(f * np.exp(-(al / 34) ** 2 - ((np.abs(ac) - 120) / 60) ** 2), s=(N, N)).astype(f32)
        q /= q.std()
        w = field(N, 8, 46, .8, 1, 1, 20 + i) + .55 * q
        k = w > best
        lay[k], best[k] = q[k], w[k]
    h = best * 2.2 + lay * 1.5 + n2 * 1.4
    deep = np.clip((blur(h, 8) - h) * .12, -1, 1)
    c = mix(flat(N, '#41552a'), lin('#75863f'), ss(-1.2, 1.7, lay + .5 * n1))
    c = mix(c, lin('#a59c5e'), ss(1.0, 2.0, lay + .8 * n2) * .75)                                        # dry
    c = mix(c, lin('#3f6236'), ss(.5, 1.5, n1 - .3 * n2) * .45)                                         # clover
    c = c * (1 - .62 * np.clip(deep, 0, 1) + .05 * n3)[..., None]
    for col, thr, s in (('#efe9d6', 3.15, 30), ('#e8c22e', 3.25, 31), ('#c489b4', 3.3, 32)):
        f = field(N, 90, 170, .1, 1, 1, s) + .5 * n1
        c = mix(c, lin(col), ss(thr, thr + .35, f))
    save('grass', albedo(np.clip(c, 0, 1), [.135, .165, .060]), h, .55, .86 + .04 * n2.clip(-1, 1), 1 - .60 * np.clip(deep, 0, 1), half=1)


def mist():
    """what drifts between the stones: how dense it is; repeats sideways"""
    H, W = 256, 1024
    y = (np.arange(H, dtype=f32) / H)[:, None]                                                         # 0 at the top
    a, b = field(W, 2, 9, 1.6, 2.6, 1, 1)[:H], field(W, 5, 40, 1.4, 2.6, 1, 2)[:H]
    top = .30 + .09 * field(W, 2, 9, 1.5, 1, 1, 3)[:1]
    d = ss(0, 1, (y - top) / .42) * ss(0, .16, 1 - y) * np.clip(.62 + .20 * a + .10 * b, 0, 1)
    d = np.clip(d, 0, 1)
    ray = np.zeros_like(d)                                                                             # and a shaft of light, for the lower half of green
    save('mist', None, None, 1, d, ray)
    # a shaft of light through mist: brightest where it comes in, gone where it ends; streaks along it
    W2, H2 = 512, 128
    x, y = np.meshgrid((np.arange(W2) + .5) / W2, (np.arange(H2) + .5) / H2)
    s = field(W2, 4, 60, 1.0, 12, 1, 9)[:H2]
    d = np.clip((1 - x) ** 1.3 * ss(0, .10, x) * ss(0, .30, y) * ss(0, .22, 1 - y) * (.75 + .25 * s), 0, 1)
    save('shaft', None, None, 1, d.astype(f32), d.astype(f32) * 0)


def plants():
    stuffs.cutouts(f'{ART}/plants.png', 'plants', OUT, .78)


def things():
    n1, n2, n3, x, y, M, T = stuffs.n1, stuffs.n2, stuffs.n3, stuffs.x, stuffs.y, stuffs.M, stuffs.S
    dull = lambda c, d, r=.7, k=.5: lambda: (mix(flat(M, c), lin(d), ss(-1.2, 1.6, n1) * k) * (1 + .05 * n2 + .04 * n3)[..., None], n1 * .5 + n2 * .4 + n3 * .3, r, 0)
    T['oak'] = lambda: stuffs.grain('#5e4a35', '#a08660', 8, 21, .78)

    def cut():          # sawn, no: chopped through: rings, and the marks of a stone axe
        d = np.hypot(x - .5, y - .5) * 2 + .02 * n1
        ring = np.sin(6.2832 * d * 13)
        return mix(mix(flat(M, '#b48e5c'), lin('#dcbd86'), ring * .5 + .5), lin('#7a5a38'), ss(.86, 1.02, d)) * (1 + .05 * n2)[..., None], ring * .8 + n2 * 1.2, .8, 0
    T['cut'] = cut

    def hide():
        f = field(M, 12, 100, .5, 1, 6, 71)
        return mix(mix(flat(M, '#7c4a28'), lin('#b98554'), np.clip(.5 + .3 * f, 0, 1)), lin('#ece2cc'), ss(.75, .95, n1 + .06 * f) * .9) * (1 + .08 * f)[..., None], f * 1.2, .85, 0      # a brown cow with white patches
    T['hide'] = hide

    def fur():
        f = field(M, 16, 120, .4, 1, 5, 73)
        return mix(flat(M, '#4a3a2c'), lin('#a08a6c'), np.clip(.45 + .28 * f, 0, 1)) * (1 + .06 * n1)[..., None], f * 1.4, .9, 0
    T['fur'] = fur
    T['flint'] = lambda: (mix(mix(flat(M, '#2f3136'), lin('#6d6a66'), ss(-.4, 1.6, n1)), lin('#e6e0d0'), ss(1.3, 1.7, n1 + .3 * n2) * .9), n1 * 1.2, .26, 0)
    T['antler'] = dull('#cbb894', '#8f7452', .55, .8)
    T['clay'] = dull('#9c5f3b', '#5c3a28', .82, .8)
    T['chalk'] = dull('#ece7d8', '#cfc8b4', .9)
    T['berry'] = lambda: (mix(flat(M, '#8e1020'), lin('#3a0a18'), ss(-.2, 1.8, n1) * .7), n2 * .1, .22, 0)
    T['hazel'] = dull('#a86b34', '#d6a468', .42, .6)
    T['apple'] = lambda: (mix(mix(flat(M, '#b9b34a'), lin('#c4552c'), ss(-.3, 1.4, n1)), lin('#e4d98a'), ss(1.6, 2.4, n3) * .6), n2 * .1, .32, 0)
    T['wool'] = lambda: stuffs.woven('#d9cfb8', 40)
    T['straw'] = lambda: (mix(flat(M, '#8e6f38'), lin('#e0c078'), np.clip(.5 + .3 * field(M, 20, 120, .3, 9, 1, 75), 0, 1)), field(M, 20, 120, .3, 9, 1, 75) * 1.5, .85, 0)
    stuffs.sheet(STUFFS)


if __name__ == '__main__':
    for n in sys.argv[3:] or ('sarsen', 'table', 'art', 'grass', 'mist', 'plants', 'things'):
        globals()[n]()
