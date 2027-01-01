"""What Mohenjo-daro is made of: python3 rooms/indus/surfaces.py OUT ART [names...]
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
GILT, COPPER = np.array([.93, .62, .25], f32), np.array([.80, .38, .19], f32)
STUFFS = ['brick', 'clay', 'slip', 'cream', 'copper', 'gold', 'shell', 'lapis', 'carnel', 'cedar', 'reed', 'rope', 'linen', 'bark', 'pitch', 'steat']      # as in ../indus.js and parts.py


def paint(name):
    a = np.asarray(Image.open(f'{ART}/{name}.png').convert('RGB'), f32) / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(f32)


def worked(name):
    m = np.asarray(Image.open(f'{ART}/{name}-m.png').convert('RGB'), f32) / 255
    return m[..., 0], m[..., 1], m[..., 2]


def like(c, h, tol=.03):
    return ss(tol * 1.6, tol * .6, np.abs(c - lin(h)).max(-1))


def courses(N, rows, seed, joint=2.2, wear=1.0):
    """bricks: rows [(height, length, start)], in dots, repeated down the picture. Gives how far each dot is from its brick's edge,
    a number of its own for every brick (three of them), and the brick's height with its worn edges"""
    y, x = np.mgrid[0:N, 0:N].astype(f32)
    n1, n2 = field(N, 8, 60, 1.0, 1, 1, seed), field(N, 60, 300, .6, 1, 1, seed + 1)
    X, Y = x + .9 * n1 * wear + .5 * n2 * wear, y + .8 * field(N, 6, 50, 1.0, 1, 1, seed + 2) * wear
    total = sum(r[0] for r in rows)
    v = np.mod(Y, total)
    top, D, I = 0, np.zeros((N, N), f32), np.zeros((N, N), np.int64)
    for k, (h, w, o) in enumerate(rows):
        on = (v >= top) & (v < top + h)
        u = np.mod(X + o, N)
        q = np.mod(u, w)
        d = np.minimum(np.minimum(q, w - q), np.minimum(v - top, top + h - v))
        D = np.where(on, d, D)
        I = np.where(on, (np.floor(np.mod(Y, N) / total).astype(np.int64) * len(rows) + k) * 64 + np.floor(u / w).astype(np.int64), I)
        top += h
    r = np.random.default_rng(seed + 9).random((int(I.max()) + 1, 4)).astype(f32)
    body = ss(joint, joint + 3.4 * wear, D + .5 * n2)
    return D, r[I], body, n1, n2


def bricks(name, rows, seed, tones, mortar, dusty=0.0):
    N = 1024
    D, r, body, n1, n2 = courses(N, rows, seed)
    n3, big = field(N, 200, 500, .3, 1, 1, seed + 3), field(N, 1, 6, 1.5, 1, 1, seed + 4)
    a, b, c_, d = (lin(t) for t in tones)                                                            # usual, pale, red, burnt
    c = mix(mix(np.broadcast_to(a, (N, N, 3)), b, ss(.55, .95, r[..., 0])), c_, ss(.42, .08, r[..., 0]) * .9)
    c = mix(c, d, (r[..., 1] > .93) * (.55 + .4 * r[..., 2]))
    c = c * (1 + .15 * (r[..., 2] - .5) + .07 * n1 + .05 * n2 + .05 * n3 + .05 * big)[..., None]
    c = mix(c, lin('#5a3626'), ss(1.6, 2.6, n2 + .4 * n3) * .5)                                     # pores and straw burnt out
    c = mix(c, lin(mortar) * 1.0, ss(.9, 2.2, big + .5 * n1) * .22 + dusty * ss(-.4, 1.4, big + .7 * n1))
    m = lin(mortar) * (1 + .10 * n1 + .10 * n3)[..., None]
    c = m * (1 - body)[..., None] + c * body[..., None]
    chip = ss(1.7, 2.3, n1) * ss(9, 3, D)
    tilt = (r[..., 3] - .5) * 3.0
    h = body * (4.2 + tilt + .55 * n2 + .5 * n3 - 2.4 * chip) + (1 - body) * .5 * n3
    save(name, np.clip(c, 0, 1), h, 1.0, np.clip(.90 + .04 * n2 - .10 * (r[..., 1] > .93), 0, 1), np.clip(1 - .52 * (1 - ss(1.0, 7.0, D + n2)), 0, 1), half=1)


def brick():
    """a wall in the masons' way: a course of long sides, a course of heads"""
    bricks('brick', [(32, 128, 0), (32, 64, 32)], 11, ('#b5683f', '#cf9468', '#a14d2c', '#5b3630'), '#c2a37e')


def pave():
    """the court's floor: bricks lying flat, their edges trodden round, dust between them"""
    bricks('pave', [(64, 128, 0), (64, 128, 64)], 31, ('#bd7a50', '#d3a077', '#ab5d3a', '#6d4438'), '#cbb08a', .16)


def plaster():
    N = 512
    n1, n2, n3 = field(N, 1, 8, 1.5, 1, 1, 51), field(N, 8, 60, 1.0, 1, 1, 52), field(N, 60, 256, .5, 1, 1, 53)
    trowel = np.sin((np.mgrid[0:N, 0:N][0] / N * 6 + .5 * n1) * 6.2832) * .5 + field(N, 10, 60, .8, 6, 1, 54)
    crack = np.exp(-np.abs(field(N, 2, 14, 1.3, 1, 1, 55)) * 46) * ss(.2, 1.4, field(N, 1, 5, 1.4, 1, 1, 56))
    c = mix(flat(N, '#d9ccb1'), lin('#efe6d3'), np.clip(.5 + .22 * n1 + .10 * trowel, 0, 1)) * (1 + .03 * n2 + .025 * n3)[..., None]
    c = mix(c, lin('#a98c66'), ss(1.1, 2.4, n1 + .4 * n2) * .5)
    c = mix(c, lin('#8f7350'), crack * .55)
    save('plaster', np.clip(c, 0, 1), trowel * .7 + n2 * .5 + n3 * .3 - crack * 2.4, 1.0, np.full((N, N), .88, f32), np.clip(1 - .3 * crack, 0, 1), half=1)


def planed(N, seed, dark, light, along=16, rings=46):
    """timber under an adze, its grain along x: colour and height"""
    g, f, h = field(N, 2, 14, 1.3, along, 1, seed), field(N, 14, 90, .9, along * 1.6, 1, seed + 1), field(N, 120, 500, .3, along * 2, 1, seed + 2)
    ring = np.sin((np.arange(N, dtype=f32)[:, None] / N * rings + 1.5 * g) * np.pi) * .5 + .5
    c = mix(flat(N, dark), lin(light), np.clip(.46 + .13 * g + .22 * (ring - .5) + .09 * f + .05 * h, 0, 1))
    return c, f * .5 + h * .5 + ring * .7


def wood():
    """beams of deodar brought down the rivers: four faces side by side, their grain down the picture, worked with the adze"""
    N, W = 1024, 256
    x = np.mgrid[0:N, 0:N][1].astype(f32)
    r = np.random.default_rng(12)
    A, B = planed(N, 111, '#3f2616', '#8a5a37'), planed(N, 121, '#4a2d1a', '#99683f')
    C, H = np.zeros((N, N, 3), f32), np.zeros((N, N), f32)
    for i in range(4):
        s, d, e = np.s_[i * W:(i + 1) * W], int(r.integers(0, N)), int(r.integers(0, N))
        a, b = A if i % 2 else B
        C[:, s], H[:, s] = np.roll(np.roll(a, d, 1), e, 0)[:W].transpose(1, 0, 2) * r.uniform(.86, 1.14), np.roll(np.roll(b, d, 1), e, 0)[:W].T
    cut = field(N, 6, 22, .8, 1, .55, 131)                                                            # where the adze bit
    split = np.exp(-np.abs(field(N, 3, 30, 1.1, 1, .05, 132)) * 40) * ss(.6, 1.6, field(N, 1, 6, 1.4, 1, .4, 133))
    e = np.minimum(np.mod(x, W), W - np.mod(x, W))
    seam = ss(5.5, 2.5, e)
    C = C * (1 - .80 * seam)[..., None] * (1 + .05 * cut - .45 * split)[..., None]
    H = H + cut * 1.6 - split * 5 - 8 * ss(8, 2, e)
    save('wood', np.clip(C, 0, 1), H, .7, np.clip(.62 + .05 * field(N, 8, 60, 1, 1, 1, 15) + .2 * seam, 0, 1), np.clip(1 - .6 * seam - .4 * split, 0, 1), half=1)


def art():
    p, (sunk, proud, cut) = paint('art'), worked('art')
    N = len(p)
    y, x = np.mgrid[0:N, 0:N]
    n1, n2, n3 = field(N, 1, 10, 1.6, 1, 1, 531), field(N, 10, 120, 1.0, 1, 1, 532), field(N, 80, 600, .5, 1, 1, 533)
    at = lambda x0, y0, w, h: (x >= x0) & (x < x0 + w) & (y >= y0) & (y < y0 + h)
    cloth = at(0, 1384, 2048, 264) | at(392, 1848, 384, 200) | at(976, 1852, 380, 196)
    timber = at(0, 1248, 2048, 128) | (at(0, 1144, 2048, 96) & (like(p, '#2c190f', .01) > .5)) | (at(1360, 1852, 188, 188) & (like(p, '#2c190f', .01) > .5))
    pot = at(0, 144, 2048, 996)
    gold = like(p, '#d9a441', .05) * ~cloth
    copper = like(p, '#b8733a', .05) * ~cloth * ~at(0, 1656, 400, 400)
    shell, lapis, carnel = (like(p, h, .05) * at(0, 1144, 2048, 96) for h in ('#ece2cd', '#23469c', '#b2371b'))
    wheel = np.sin((y / 7.0 + .5 * n1) * 6.2832) * .5
    h = blur(proud, 1.4) * np.where(pot, 1.0, np.where(timber | at(0, 1248, 2048, 128), 7.0, 4.0)) - blur(cut, 1.0) * 2.0 - blur(sunk, 1.6) * 5.0 + np.where(pot, wheel * .5 + n2 * .35, 0)
    c = p * (1 + .05 * n1 + .04 * n2 + .02 * n3)[..., None]
    worn = pot * ss(1.5, 2.4, n1 * .5 + n2 * .9)                                                      # the paint is old in places
    c = mix(c, lin('#c07a50'), worn * .55)
    g = planed(N, 541, '#3a2214', '#7d5031')[0]
    c = mix(c, g * np.where(like(p, '#2c190f', .012) > .5, .42, 1.0)[..., None], timber)
    c = mix(c, GILT * (1 + .05 * n2)[..., None], gold)
    c = mix(c, COPPER * (1 + .08 * n2)[..., None], copper)
    c = mix(c, p * (1 + .10 * n1 + .16 * n3)[..., None], np.clip(lapis + carnel, 0, 1))
    warp = np.sin(np.pi * x / 2.0) * np.where(y // 2 % 2 == 0, 1, -1)
    c = np.where(cloth[..., None], p * (1 + .10 * n1 + .08 * n3 + .10 * warp)[..., None], c)
    h = np.where(cloth, warp * .7, h)
    paint_ = pot * like(p, '#1d1412', .012)
    r = np.where(pot, .50 + .03 * n2 - .10 * paint_, .74 + .03 * n2) - .42 * np.clip(gold + copper, 0, 1) * np.where(pot, 0, 1) - .40 * (lapis + carnel) - .30 * shell
    save('art', np.clip(c, 0, 1), h, 1.0, np.clip(np.where(cloth, .92, r), .12, 1), np.clip(gold + copper, 0, 1), half=1)


def table():
    """rosewood rubbed with oil; shell, lapis and carnelian let into it, copper wire between them"""
    p, (sunk, proud, cut) = paint('table'), worked('table')
    N = len(p)
    n1, n2, n3 = field(N, 1, 8, 1.6, 1, 1, 631), field(N, 8, 90, 1.0, 1, 1, 632), field(N, 60, 500, .5, 1, 1, 633)
    dark, copper = like(p, '#2c190f', .008), like(p, '#b8733a', .06)
    shell, lapis, carnel = like(p, '#ece2cd', .14), like(p, '#23469c', .06), like(p, '#b2371b', .07)
    a, ha = planed(N, 641, '#2c140c', '#74412a', 10, 38)
    streak = ss(.5, 1.5, field(N, 2, 26, 1.1, 12, 1, 645))
    a = mix(a, lin('#1a0c08'), streak * .62)
    c = a * np.where(dark > .5, .42, 1.0)[..., None]
    c = mix(c, lin('#efe6d4') * (1 + .035 * n1 + .05 * field(N, 6, 60, 1.0, 5, 1, 646) + .02 * n3)[..., None], shell)
    c = mix(c, mix(np.broadcast_to(lin('#1f4297'), p.shape), lin('#5c7fc4'), np.clip(.22 + .24 * n2 + .12 * n3, 0, 1)), lapis)
    c = mix(c, GILT, lapis * ss(2.3, 2.7, n3) * .9)
    c = mix(c, mix(np.broadcast_to(lin('#a42c14'), p.shape), lin('#de6a34'), np.clip(.35 + .30 * n1 + .16 * n2, 0, 1)), carnel)
    c = mix(c, COPPER * (1 + .07 * n2 + .05 * n3)[..., None], copper)
    set_ = np.clip(shell + lapis + carnel + copper, 0, 1)
    h = ha * .22 * (1 - set_) + blur(np.clip(set_, 0, 1), 1.2) * 1.1 + n1 * .05
    save('table', np.clip(c, 0, 1), h, 1.0, np.clip(.30 + .04 * n1 + .03 * n2 - .10 * shell - .14 * (lapis + carnel) + .02 * copper, .08, 1), np.clip(copper, 0, 1), half=1)


def cloth():
    """cotton: spun by hand, so no thread is as thick as the next, and dyed in the hank"""
    p = paint('cloth')
    H, W = p.shape[:2]
    y, x = np.mgrid[0:H, 0:W]
    n1 = np.concatenate([field(H, 1, 8, 1.5, 1, 1, 71), field(H, 1, 8, 1.5, 1, 1, 72)], 1)
    thread = np.concatenate([field(H, 30, 400, .5, 1, .04, 73), field(H, 30, 400, .5, 1, .04, 74)], 1) + np.concatenate([field(H, 30, 400, .5, .04, 1, 75), field(H, 30, 400, .5, .04, 1, 76)], 1)
    warp = np.sin(np.pi * x / 2.0) * np.where(y // 2 % 2 == 0, 1, -1)
    c = p * (1 + .10 * n1 + .055 * thread + .05 * warp)[..., None]
    c = mix(c, c.mean(-1, keepdims=True).repeat(3, -1) * [1.2, 1.05, .8], ss(.6, 2.0, n1) * .14)
    save('cloth', np.clip(c, 0, 1))


def ripple():
    """a pool that the morning's first air touches"""
    N = 256
    h = field(N, 1, 5, .8, 1, 1.6, 391) * 1.1 + field(N, 4, 18, 1.0, 1, 1.3, 392) * .8 + field(N, 16, 70, 1.1, 1, 1, 393) * .35
    save('ripple', None, h, 1.0)


def caustic():
    """the net of light that waves throw on the ground: two of them, for red and green; it repeats"""
    N = 512
    y, x = np.mgrid[0:N, 0:N].astype(f32) / N
    out = []
    for seed, n in ((5, 34), (6, 58)):
        r = np.random.default_rng(seed)
        P = r.random((n, 2)).astype(f32)
        for _ in range(3):                                                                            # pushed apart a little, so that no mesh is too small
            d = P[:, None] - P[None]
            d -= np.round(d)
            q = (d ** 2).sum(-1) + np.eye(n)
            P = np.mod(P + (d / q[..., None] * np.exp(-q * n * 1.5)[..., None]).sum(1) * .10 / n, 1)
        X, Y = x + .018 * field(N, 1, 5, 1.2, 1, 1, seed + 20), y + .018 * field(N, 1, 5, 1.2, 1, 1, seed + 21)
        f = np.full((3, N, N), 9, f32)
        for px, py in P:
            dx, dy = X - px, Y - py
            d = np.sqrt((dx - np.round(dx)) ** 2 + (dy - np.round(dy)) ** 2) * np.sqrt(n)
            f = np.sort(np.concatenate([f, d[None]]), 0)[:3]
        a, b = f[1] - f[0], f[2] - f[1]
        c = np.exp(-a * 9.0) * .85 + np.exp(-(a + b) * 7.0) * .9 + .10 * np.exp(-a * 2.5)
        out.append(np.clip(blur(c.astype(f32), 1.3), 0, 1))
    print('caustic mean', [round(float(o.mean()), 3) for o in out])
    Image.fromarray((np.stack([out[0], out[1], out[0] * 0], -1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/caustic-r.png')


def leaf():
    stuffs.cutouts(f'{ART}/leaf.png', 'leaf', OUT, .70)


def things():
    n1, n2, n3, x, y, Q, T = stuffs.n1, stuffs.n2, stuffs.n3, stuffs.x, stuffs.y, stuffs.M, stuffs.S
    dull = lambda c, d, r=.7, k=.5: lambda: (mix(flat(Q, c), lin(d), ss(-1.2, 1.6, n1) * k) * (1 + .04 * n2 + .03 * n3)[..., None], n1 * .4 + n2 * .3 + n3 * .3, r, 0)

    def clay():
        wheel = np.sin((y * 26 + .3 * n1) * 6.2832) * .5
        return mix(flat(Q, '#c07a50'), lin('#d79c70'), np.clip(.45 + .2 * n1 + .10 * wheel, 0, 1)) * (1 + .03 * n3)[..., None], wheel * .5 + n2 * .35, .72, 0

    def slip():
        return mix(flat(Q, '#a8431f'), lin('#c25c31'), np.clip(.45 + .22 * n1 + .06 * n2, 0, 1)), n1 * .3 + n2 * .12, .42, 0

    def copper():
        p = ss(.7, 1.9, n1 + .35 * n2)
        return mix(COPPER * (1 + .09 * n2)[..., None], lin('#3f7a66'), p * .45), n1 * .6 + n2 * .16, .32 + .28 * p, 1 - .7 * p

    def shell():
        g = np.sin((y * 9 + .5 * n1) * 6.2832) * .5 + .5
        return mix(flat(Q, '#e6dac2'), lin('#fbf5e8'), np.clip(.5 + .24 * g + .12 * n1, 0, 1)), g * .3, .34, 0

    def lapis():
        c = mix(flat(Q, '#1d3f94'), lin('#6385c8'), np.clip(.2 + .22 * n2 + .14 * n1, 0, 1))
        return mix(c, np.array([.93, .62, .24], f32), ss(2.2, 2.6, n3) * .9), n1 * .1, .22, 0

    def carnel():
        b = np.sin((y * 4 + .7 * n1) * 6.2832) * .5 + .5
        return mix(flat(Q, '#9c2812'), lin('#ea8a50'), np.clip(.12 + .5 * b + .12 * n1, 0, 1)), n1 * .1, .16, 0

    def reed():
        f = np.sin((x * 22 + .1 * n1) * 6.2832) * .5 + .5
        return mix(flat(Q, '#8f7238'), lin('#dcc284'), np.clip(.30 + .45 * f + .12 * n3, 0, 1)), f * 2.0, .8, 0

    def bark():
        f = np.abs(np.sin((x * 7 + .5 * n1) * 6.2832))
        return mix(flat(Q, '#6b5a49'), lin('#a5937c'), np.clip(.35 + .30 * f + .16 * n2 + .1 * n1, 0, 1)), f * 1.8 + n2 * 1.1, .88, 0
    T.update({'brick': dull('#b5683f', '#c98658', .9), 'clay': clay, 'slip': slip, 'cream': dull('#e4d3b0', '#f0e3c8', .62), 'copper': copper, 'shell': shell, 'lapis': lapis, 'carnel': carnel, 'cedar': lambda: stuffs.grain('#3f2616', '#8a5a37', 7, 21, .6),
              'reed': reed, 'linen': lambda: stuffs.woven('#e2d5ba'), 'bark': bark, 'pitch': dull('#17110f', '#2a201b', .34), 'steat': dull('#d9ceb8', '#efe8d8', .44)})
    stuffs.sheet(STUFFS)


if __name__ == '__main__':
    for n in sys.argv[3:] or ('brick', 'pave', 'plaster', 'wood', 'art', 'table', 'cloth', 'ripple', 'caustic', 'leaf', 'things'):
        a = globals()[n]()
        del a
        c = f'{OUT}/{n}-c.png'
        if os.path.exists(c):
            a = np.asarray(Image.open(c).convert('RGB'), f32) / 255
            print(n, 'gives back', np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).mean((0, 1)).round(3))
