"""What the terrace is made of: python3 rooms/nile/surfaces.py OUT ART [names...]
ART holds what pictures.js drew. Each function leaves OUT/<name>-c.png (colour), -n.png (which way the
surface faces) and -r.png (roughness, and metal, shade or a cut-out)."""
import os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../..'))
import surfaces as S
from surfaces import field, lin, mix, ss, tiled_blur as blur, flat, albedo, save

OUT, ART = sys.argv[1], sys.argv[2]
S.OUT = OUT
f32 = np.float32
GOLD = np.array([.93, .62, .24], f32)


def paint(name):
    a = np.asarray(Image.open(f'{ART}/{name}.png').convert('RGB'), f32) / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(f32)


def worked(name):
    m = np.asarray(Image.open(f'{ART}/{name}-m.png').convert('RGB'), f32) / 255
    return m[..., 0], m[..., 1], m[..., 2]


def limestone(H, W, seed=0):
    """shade about 1, and height: beds, soft clouds, grain and small pits. Rows and columns repeat"""
    ax = H / W
    n1 = field(H, 2, 16, 1.4, ax, 1, seed + 1, W)
    n2 = field(H, 14, 200, .9, ax, 1, seed + 2, W)
    n3 = field(H, 100, min(H, W) // 2, .3, ax, 1, seed + 3, W)
    pit = ss(1.7, 2.7, field(H, 40, 200, .6, ax, 1, seed + 4, W))
    return 1 + .07 * n1 + .055 * n2 + .04 * n3 - .30 * pit, n1 * .7 + n2 * .5 + n3 * .25 - pit * 2.2, n1, n2, n3


def art():
    """painted relief: colour let into the stone, worn thin and chipped, dust in the cuts"""
    c, (sunk, proud, cut) = paint('art'), worked('art')
    H, W = sunk.shape
    shade, bed, n1, n2, n3 = limestone(H, W, 40)
    stone = lin('#d9b27a') * shade[..., None]
    big = field(H, 1, 7, 1.5, 1, 1, 7, W)
    chips = ss(1.42, 1.95, n1 * .62 + n2 * .62 + big * .42)                          # paint lost altogether
    thin = np.clip(.12 + .12 * n2 + .09 * n1 + .05 * n3, 0, .5)                     # and rubbed thin
    drip = field(H, 3, 60, 1.0, 1, .10, 9, W).clip(0, 2.4)
    ground = np.abs(c - lin('#d3b27b')).max(-1) < .02
    c = np.where(ground[..., None], stone, c * (1 + .05 * n2 + .03 * n1)[..., None])
    c = mix(c, stone, np.where(ground, 0, thin))
    c = mix(c, stone * .96, np.where(ground, 0, chips * .90))
    c = c * (1 - .055 * drip)[..., None]
    # a gold patch and gilt strokes stay paint here; the gold of the room is its own material
    s, p, k = (blur(x, 1.1) for x in (sunk, proud, cut))
    wide = blur(sunk, 7)
    dip = np.clip((wide - s) * 1.6, 0, 1) * (1 - s)                                  # the rim a chisel leaves round a sunk shape
    h = -s * 3.6 + p * 3.2 - k * 2.0 + dip * .6 + blur(sunk, 5) * 1.6 + bed * .34 - chips * 1.0 * np.where(ground, 0, 1)
    low = np.clip((blur(h, 5) - h) * .16, 0, .55)                                    # dust and shade lie in the cuts
    c = c * (1 - low)[..., None]
    c = mix(c, lin('#c79a5e'), (low * .35).clip(0, .3))
    rough = .74 + .06 * n2.clip(-1, 1) + .08 * chips - .10 * np.where(ground, 0, 1 - thin)
    save('art', np.clip(c, 0, 1), h, 1.05, rough, 1 - low * .7, half=1)


def stone():
    """upper half: courses of dressed blocks, three to its height; lower half: plain blocks end to end"""
    H, W = 512, 1024
    y, x = np.mgrid[0:H, 0:W].astype(f32)
    out = []
    for rows, N, seed in ((3, 5, 3), (1, 3, 9)):
        r = np.random.default_rng(seed)
        j = np.floor(y / H * rows).astype(int)
        v = (y / H * rows - j) * H / rows
        cuts = np.cumsum(r.uniform(.78, 1.22, (rows, N)), 1)
        cuts = cuts / cuts[:, -1:] + r.random((rows, 1)) * .4
        d = np.full((H, W), 1e3, f32)
        which = np.zeros((H, W), int)
        for i in range(N):
            a = np.mod(x / W - cuts[j, i], 1)
            w = np.mod(cuts[j, (i + 1) % N] - cuts[j, i], 1)
            inside = a < w
            e = np.minimum(a, w - a) * W
            d = np.where(inside, e, d)
            which = np.where(inside, i, which)
        if rows > 1:
            d = np.minimum(d, np.minimum(v, H / rows - v))
        else:
            d = np.minimum(d, 60)
        shade, bed, n1, n2, n3 = limestone(H, W, seed * 10)
        d = d + 1.4 * n2 + 1.0 * n1
        t = r.random((rows, N))[j, which]
        worn = ss(1.5, 11, d)
        joint = 1 - ss(.8, 4.0, d)
        c = lin('#c79a62') * (1 - t[..., None]) + lin('#dcb883') * t[..., None]
        tool = np.sin((x * .55 + y * (.35 + .4 * t) + 5 * n1) * .8) * (.5 + .5 * np.sin(which * 2.1 + j))        # strokes of the chisel
        c = c * (shade * (.90 + .20 * t) * (1 - .62 * joint) * (.86 + .14 * worn))[..., None] * (1 + .018 * tool)[..., None]
        out.append((c, worn * 4.2 + bed * .75 + tool * .28 - joint * 2.4, .80 + .05 * n2.clip(-1, 1) + .1 * joint, 1 - .5 * joint))
    c, h, rough, open_ = (np.concatenate(q, 0) for q in zip(*out))
    save('stone', np.clip(c, 0, 1), h, .9, rough, open_, half=1)


def slab():
    """the floor: large worn flagstones, blown sand lying in the joints and hollows"""
    N = 1024
    y, x = np.mgrid[0:N, 0:N].astype(f32) / N
    r = np.random.default_rng(8)
    rows = [0, .24, .50, .74, 1.0]
    d, t = np.full((N, N), 9., f32), np.zeros((N, N), f32)
    wob = field(N, 3, 40, 1.4, 1, 1, 31) * .0016
    for i in range(4):
        cuts = np.sort((np.array([0, .36, .68]) + r.uniform(-.06, .06, 3) + r.random()) % 1.0)
        band = (y >= rows[i]) & (y < rows[i + 1])
        for j in range(3):
            w = (cuts[(j + 1) % 3] - cuts[j]) % 1.0
            a = (x - cuts[j]) % 1.0
            m = band & (a < w)
            d = np.where(m, np.minimum(np.minimum(a, w - a), np.minimum(y - rows[i], rows[i + 1] - y)) + wob, d)
            t = np.where(m, r.random(), t)
    n1, n2, n3 = field(N, 2, 16, 1.4, 1, 1, 3), field(N, 20, 200, .8, 1, 1, 5), field(N, 120, 512, .3, 1, 1, 6)
    pit = ss(2.0, 2.9, field(N, 40, 160, .7, 1, 1, 11))
    joint, worn = 1 - ss(.0022, .0060 + .002 * np.clip(n1, 0, 2), d), ss(.003, .022, d)
    crack = np.exp(-np.abs(field(N, 1, 7, 1.7, 1, 1, 17) + .10 * n2) * 60) * ss(.55, .75, t) * worn
    c = lin('#bd9058') * (1 - t[..., None]) + lin('#dab580') * t[..., None]
    c = c * ((.88 + .20 * t) * (1 + .06 * n1 + .05 * n2 + .04 * n3) * (1 - .34 * pit) * (1 - .5 * crack))[..., None]
    blown = np.clip(joint * .95 + ss(.55, 1.5, field(N, 1, 8, 1.5, 1, 1, 21) + .35 * n2) * .45 * (1.25 - worn), 0, 1)
    c = mix(c, lin('#d8b079') * (1 + .05 * n3)[..., None], blown)
    c = c * (1 - .42 * joint * (1 - blown * .7))[..., None]
    h = (worn * 4.4 + n1 * 1.0 + n2 * .26 - pit * 1.1 - crack * 2.4) * (1 - blown * .6) + blown * (1.6 + n3 * .22) + n3 * .07
    save('slab', np.clip(c, 0, 1), h, .7, .70 + .05 * n2.clip(-1, 1) + .14 * blown - .16 * worn * (1 - blown) * ss(-.5, 1.2, n1), 1 - .45 * joint, half=1)


def ring():
    """the pool painted round the table on fine plaster: trodden, cracked, sand in its corners"""
    c = paint('ring')
    H, W = c.shape[:2]
    H2 = 320                                                 # a height the noise can repeat in
    a = H2 / W
    n1, n2 = field(H2, 1, 8, 1.3, a, 1, 3, W)[:H], field(H2, 8, 60, .8, a, 1, 5, W)[:H]
    fine = field(H2, 40, 160, .3, a, 1, 6, W)[:H]
    big = field(H2, .4, 3, 1.4, a, 1, 8, W)[:H]
    crack = np.exp(-np.abs(field(H2, 1, 6, 1.5, a, 1, 17, W)[:H] + .10 * n2) * 42) * ss(-.2, 1.0, big)
    lost = ss(1.35, 2.0, n1 * .7 + n2 * .5 + big * .55)
    plaster = lin('#dcbf90') * (1 + .06 * n2 + .05 * n1)[..., None]
    c = mix(c * (1 + .06 * n2)[..., None], plaster, np.clip(.15 + .12 * n2 + .10 * n1 + .06 * fine, 0, .6))
    c = mix(c, plaster * .92, lost * .92) * (1 - .55 * crack)[..., None]
    c = mix(c, lin('#d2a870'), ss(.6, 1.9, big + .4 * n1) * .35)
    h = n1 * .5 + n2 * .4 + fine * .2 - crack * 2.2 - lost * 1.3
    save('ring', np.clip(c, 0, 1), h, .7, .72 + .06 * n2.clip(-1, 1) + .1 * lost, 1 - .4 * crack, half=1)


def table():
    """alabaster with gold cells of lapis, turquoise and carnelian glass"""
    c = paint('table')
    m = np.asarray(Image.open(f'{ART}/table-m.png').convert('RGB'), f32) / 255
    gold, glass = m[..., 0].copy(), m[..., 1] * (1 - m[..., 0])
    for a in (c, gold, glass):                         # the picture inside the border stands upright for the player who sits there
        a[125:388] = a[125:388][::-1].copy()
    H, W = gold.shape
    H2 = 512
    a = H2 / W
    vein = np.exp(-np.abs(field(H2, .5, 5, 1.7, a * 1.6, .8, 3, W)[:H] + .30 * field(H2, 4, 40, 1.4, a, 1, 5, W)[:H]) * 9)
    n2, fine = field(H2, 3, 40, 1.1, a, 1, 21, W)[:H], field(H2, 60, 256, .5, a, 1, 13, W)[:H]
    bare = np.clip(1 - gold - glass, 0, 1)
    c = mix(c, lin('#c69a63'), vein * .34 * bare * ss(-.6, .9, n2)) * (1 + .03 * n2 * bare + .02 * fine)[..., None]
    lapis = bare * 0 + glass * (c[..., 2] > c[..., 0] * 3)
    fleck = ss(2.5, 3.1, fine) * lapis
    c = c * (1 + .20 * n2 * glass)[..., None]
    c = mix(c, GOLD * .8, fleck * .8)
    c = mix(c, GOLD * (1 + .05 * n2)[..., None], gold)
    metal = np.clip(gold + fleck * .6, 0, 1)
    h = blur(gold, .9) * 1.5 - blur(glass, 1.2) * .5 + .06 * fine
    save('table', np.clip(c, 0, 1), h, .55, .20 * bare + .10 * glass + .26 * gold + .02 * fine.clip(-1, 1) + .03 * np.abs(n2) * bare, metal, half=0)
    for f, k in (('n', 1), ('r', 1)):
        im = Image.open(f'{OUT}/table-{f}.png')
        im.resize((im.width >> k, im.height >> k), Image.BOX).save(f'{OUT}/table-{f}.png')


def sand():
    """wind ripples, finer ones lying across them"""
    N = 512
    y, x = np.mgrid[0:N, 0:N].astype(f32) / N
    w = field(N, 1, 6, 1.7, 1, 1, 3) * .014 + field(N, 4, 18, 1.4, 1, 1, 4) * .0026
    p = 17 * (y + w) + 2 * x
    f = p - np.floor(p)
    crest = np.where(f < .68, f / .68, (1 - f) / .32)                              # a long rise and a short fall
    amp = .35 + .65 * ss(-.8, .9, field(N, 1, 5, 1.5, 1, 1, 7))
    n = field(N, 90, 256, .2, 1, 1, 5)
    save('sand', None, ss(0, 1, crest) * 5.2 * amp + n * .34 + field(N, 2, 9, 1.4, 1, 1, 9) * 1.4, .8)


def plants():
    """cut-outs: colour running on past its edges, and where it covers"""
    a = np.asarray(Image.open(f'{ART}/plants.png'), f32) / 255
    k = a[..., 3]
    c = np.where(a[..., :3] <= .04045, a[..., :3] / 12.92, ((a[..., :3] + .055) / 1.055) ** 2.4)
    lv = [(c * k[..., None], k)]
    while lv[-1][1].shape[1] > 4:
        p, q = lv[-1]
        lv.append(tuple((z[0::2, 0::2] + z[1::2, 0::2] + z[0::2, 1::2] + z[1::2, 1::2]) / 4 for z in (p, q)))
    fill = lv[-1][0] / np.maximum(lv[-1][1], 1e-4)[..., None]
    for p, q in lv[-2::-1]:
        fill = fill.repeat(2, 0).repeat(2, 1)
        fill = mix(fill, p / np.maximum(q, 1e-4)[..., None], np.clip(q * 6, 0, 1))
    # threads thinner than a dot must not vanish in the smaller sizes
    save('plants', np.clip(fill, 0, 1), None, 1, np.full_like(k, .62), np.clip(k * 1.15, 0, 1), half=0)
    with open(f'{OUT}/plants.cut', 'wb') as f:                       # the same for the light baker
        f.write(np.array(k.shape[::-1], np.uint32).tobytes() + (k * 255).round().astype(np.uint8).tobytes())


def things():
    """a sheet for all that stands about, sixteen fields: name -> THINGS in ../nile.js"""
    N, M = 1024, 256
    C, HH, R, G = np.zeros((N, N, 3), f32), np.zeros((N, N), f32), np.full((N, N), .8, f32), np.zeros((N, N), f32)
    y, x = np.mgrid[0:M, 0:M].astype(f32) / M
    n1, n2, n3 = field(M, 2, 12, 1.4, 1, 1, 3), field(M, 12, 60, .8, 1, 1, 5), field(M, 50, 128, .3, 1, 1, 7)
    tau = 6.2831853

    def put(i, j, c, h, rough, metal=0):
        s = np.s_[j * M:(j + 1) * M, i * M:(i + 1) * M]
        C[s] = np.broadcast_to(np.clip(c, 0, 1), (M, M, 3))
        HH[s], R[s], G[s] = h, rough, metal
    # palm bark: the stubs of old leaves, in crossing spirals
    q = np.floor(y * 6); v = y * 6 - q; u = (x * 5 + np.mod(q, 2) * .5) % 1
    tip = 1 - np.abs(u - .5) * 2; lip = ss(.05, .55, v + .45 * tip - .25)
    fibre = field(M, 20, 100, .5, 5, 1, 9)
    put(0, 0, mix(flat(M, '#4b3420'), lin('#a4824f'), lip * .75 + .10 * fibre.clip(-1, 1)) * (1 + .10 * n2)[..., None], lip * 6 + fibre * .5, .88)
    # basket: coils of grass, stitched
    q = np.floor(y * 14); v = y * 14 - q; w = np.sin(np.pi * v) ** .6; st = .5 + .5 * np.sin(tau * (x * 22 + q * .5 + v * .7))
    dye = np.where((np.mod(q, 7) == 3) & (np.mod(np.floor(x * 8), 2) == 0), 1, 0)
    put(1, 0, mix(mix(flat(M, '#8a6232'), lin('#d9b06c'), st * w), lin('#7e2f1c'), dye * .8) * (.45 + .55 * w)[..., None], w * 4 + st * w * 1.6, .82)
    # terracotta, turned: rings of the wheel
    wheel = np.sin(tau * (y * 30 + .3 * n1)) * .5 + np.sin(tau * y * 71) * .3
    put(2, 0, lin('#b5673a') * (1 + .10 * n1 + .06 * n2 + .05 * wheel - .22 * ss(1.4, 2.4, n1 + n2 * .4))[..., None], wheel * .6 + n2 * .4, .78)
    # linen
    warp = np.sin(tau * x * 64) * np.sin(tau * y * 64)
    slub = field(M, 6, 90, .6, 9, 1, 11)
    put(3, 0, lin('#efe2c6') * (1 + .05 * slub + .04 * warp + .03 * n1)[..., None], warp * .7 + slub * .5, .88)
    # cedar, and dark ebony
    ring_ = np.sin(tau * (y * 7 + .16 * field(M, 1, 4, 1.6, 2.4, 1, 13))) * .5 + field(M, 10, 120, .4, 14, 1, 15) * .28
    put(0, 1, mix(flat(M, '#5a2c14'), lin('#a4622f'), ss(-.9, .9, ring_)), ring_ * .7, .50)
    put(1, 1, lin('#1b120e') * (1 + .16 * ring_)[..., None], ring_ * .4, .34)
    # bronze gone dark and green, and gold leaf over wood
    pat = ss(.5, 1.7, n1 + .35 * n2)
    put(2, 1, mix(np.array([.46, .25, .105], f32) * (1 + .10 * n2)[..., None], lin('#4d7a68'), pat * .45), n1 * .6 + n2 * .14, .34 + .30 * pat + .05 * n2.clip(-1, 1), 1 - .75 * pat)
    crease = np.exp(-np.abs(field(M, 2, 9, 1.4, 1, 1, 17)) * 26)
    put(3, 1, GOLD * (1 + .05 * n1 - .16 * crease)[..., None], n1 * .6 + n2 * .10 + crease * .7, .27 + .05 * n2.clip(-1, 1) + .12 * crease, 1)
    # black stone, polished; red granite, speckled
    fl = field(M, 30, 128, .15, 1, 1, 19)
    put(0, 2, lin('#17161a') * (1 + .14 * n1 + .16 * fl)[..., None], n2 * .16, .22 + .03 * n1.clip(-1, 1))
    put(1, 2, mix(mix(flat(M, '#8c4a36'), lin('#c98a6a'), ss(.2, 1.1, fl)), lin('#2a1c1a'), ss(.9, 1.5, field(M, 30, 128, .15, 1, 1, 23))), n2 * .3, .40)
    # alabaster, banded; blue glass paste
    band = np.sin(tau * (y * 3 + .30 * n1 + .05 * n2))
    put(2, 2, mix(flat(M, '#f3e6cb'), lin('#d3a56c'), ss(.1, 1, band) * .55), n1 * .1, .26)
    put(3, 2, lin('#1f8d99') * (1 + .10 * n1 + .05 * n2)[..., None], n1 * .5, .20)
    # skins of pomegranates, dates; limestone; a leaf
    put(0, 3, mix(flat(M, '#a41f1c'), lin('#d0692e'), ss(.2, 1.8, n1) * .6) * (1 + .06 * n2)[..., None], n1 * .4 + n2 * .2, .34)
    put(1, 3, mix(flat(M, '#4a1c10'), lin('#96512a'), ss(-.6, 1.4, field(M, 4, 40, .8, 1, 4, 25))), field(M, 4, 40, .8, 1, 4, 25) * 1.2, .40)
    shade, bed, *_ = limestone(M, M, 60)
    put(2, 3, lin('#dcb883') * shade[..., None], bed * .7, .72)
    put(3, 3, lin('#4f7a34') * (1 + .12 * n1 + .08 * n2)[..., None], n2 * .5, .5)
    # each field stands by itself: slopes are taken inside it
    dx, dy = np.zeros_like(HH), np.zeros_like(HH)
    for j in range(4):
        for i in range(4):
            s = np.s_[j * M:(j + 1) * M, i * M:(i + 1) * M]
            h = HH[s]
            dx[s], dy[s] = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .45, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .45
    l = 1 / np.sqrt(dx * dx + dy * dy + 1)
    save('things', C, None, 1, R, G, normal=(-dx * l, dy * l), half=1)


if __name__ == '__main__':
    for n in sys.argv[3:] or ('art', 'stone', 'slab', 'ring', 'table', 'sand', 'plants', 'things'):
        globals()[n]()
